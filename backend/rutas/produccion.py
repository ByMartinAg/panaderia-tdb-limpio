"""Producción con descuento de insumos.

Casos de uso: CU-13. Dueño: Fernando (solo el dueño modifica este archivo).
Roles con acceso: panadero, administrador.

Rutas:
  GET  /api/produccion/opciones   productos, insumos con existencia y encargos pendientes
                                  (el panadero no entra a /api/catalogo ni a /api/insumos)
  GET  /api/produccion            producciones de hoy, de la más reciente a la más antigua;
                                  ?fecha=AAAA-MM-DD da las de ese día
  POST /api/produccion            registra una producción con sus insumos (CU-13)

Reglas que viven en Oracle (db/01_esquema.sql) y aquí no se repiten con UPDATE:
  RN-11 descontar los insumos usados      -> TRG_PRODUCCION_INSUMO_EXISTENCIA
  RN-12 la existencia no queda negativa   -> el mismo trigger (ORA-20011 -> 409)
  insumo repetido en la producción        -> PK_PRODUCCION_INSUMO (aquí se revisa antes)
Este archivo valida los datos antes de guardar (aunque la pantalla también valide) y
guarda PRODUCCION y PRODUCCION_INSUMO en una sola transacción: todo o nada.
"""
from datetime import date

import oracledb
from flask import Blueprint, request

from auth import empleado_actual, rol_requerido
from db import consultar, consultar_uno, transaccion
from errores import traducir_error_oracle
from validaciones import cantidad, entero, leer_cantidad, leer_entero, leer_json

bp = Blueprint("produccion", __name__, url_prefix="/api/produccion")

ROLES = ("panadero", "administrador")

# Errores de los triggers con un código HTTP más preciso que el 400 general
CODIGO_HTTP_ORACLE = {
    20011: 409,  # no alcanza la existencia del insumo (RN-12)
}

# Producción con su producto y quién la horneó (RN-10)
CONSULTA_PRODUCCION = """
    SELECT p.id_produccion, p.fecha, p.id_producto, pr.nombre AS producto,
           p.piezas, p.id_encargo,
           e.nombre || ' ' || e.ap_paterno
             || NVL2(e.ap_materno, ' ' || e.ap_materno, '') AS empleado
      FROM PRODUCCION p
      JOIN PRODUCTO pr ON pr.id_producto = p.id_producto
      JOIN EMPLEADO e  ON e.id_empleado = p.id_empleado
"""

# Insumos usados en cada producción, con su unidad
CONSULTA_INSUMOS_USADOS = """
    SELECT pi.id_produccion, pi.id_insumo, i.nombre, i.unidad, pi.cantidad
      FROM PRODUCCION_INSUMO pi
      JOIN INSUMO i     ON i.id_insumo = pi.id_insumo
      JOIN PRODUCCION p ON p.id_produccion = pi.id_produccion
"""


class ErrorProduccion(Exception):
    """Error de negocio al guardar: se lanza dentro de la transacción para deshacerla."""

    def __init__(self, mensaje, codigo=400):
        super().__init__(mensaje)
        self.mensaje = mensaje
        self.codigo = codigo


# ---------------------------------------------------------------------
# Ayudantes
# ---------------------------------------------------------------------

def formatear_insumo(fila):
    return {
        "id_insumo": entero(fila["id_insumo"]),
        "nombre": fila["nombre"],
        "unidad": fila["unidad"],
        "existencia": cantidad(fila["existencia"]),
    }


def producciones_con_insumos(condicion, parametros):
    """Producciones que cumplen la condición, cada una con la lista de sus insumos.

    condicion es texto fijo de este archivo (nunca de la petición); los valores
    van en parametros.
    """
    filas = consultar(
        CONSULTA_PRODUCCION + f" WHERE {condicion}"
        " ORDER BY p.fecha DESC, p.id_produccion DESC",
        parametros,
    )
    usados = consultar(
        CONSULTA_INSUMOS_USADOS + f" WHERE {condicion} ORDER BY i.nombre",
        parametros,
    )

    insumos_por_produccion = {}
    for u in usados:
        insumos_por_produccion.setdefault(int(u["id_produccion"]), []).append({
            "id_insumo": entero(u["id_insumo"]),
            "nombre": u["nombre"],
            "unidad": u["unidad"],
            "cantidad": cantidad(u["cantidad"]),
        })

    return [{
        "id_produccion": entero(f["id_produccion"]),
        "fecha": f["fecha"],
        "id_producto": entero(f["id_producto"]),
        "producto": f["producto"],
        "piezas": entero(f["piezas"]),
        "empleado": f["empleado"],
        "id_encargo": entero(f["id_encargo"]),        # None = pan de mostrador
        "insumos": insumos_por_produccion.get(int(f["id_produccion"]), []),
    } for f in filas]


def leer_insumos(datos):
    """Valida la lista de insumos usados.

    Devuelve ([{"id_insumo": 1, "cantidad": Decimal}, ...], None) o (None, mensaje).
    """
    insumos = datos.get("insumos")
    if insumos is None or insumos == []:
        return None, "Agrega al menos un insumo."
    if not isinstance(insumos, list):
        return None, "Los insumos deben enviarse como una lista."

    limpios = []
    vistos = set()
    for elemento in insumos:
        if not isinstance(elemento, dict):
            return None, "Cada insumo debe tener id_insumo y cantidad."
        id_insumo, error = leer_entero(elemento, "id_insumo", "el insumo", minimo=1)
        if error:
            return None, error
        # Mayor que 0, máximo 3 decimales y cabe en NUMBER(10,3)
        valor, error = leer_cantidad(elemento, "cantidad", "la cantidad")
        if error:
            return None, error
        # Oracle lo respalda con PK_PRODUCCION_INSUMO; aquí se avisa antes de guardar
        if id_insumo in vistos:
            return None, (f"El insumo {id_insumo} está repetido. "
                          "Suma su cantidad en lugar de agregarlo otra vez.")
        vistos.add(id_insumo)
        limpios.append({"id_insumo": id_insumo, "cantidad": valor})
    return limpios, None


def leer_datos_produccion(datos):
    """CU-13: producto, piezas, encargo opcional e insumos.

    Devuelve (diccionario, None) o (None, "mensaje claro").
    """
    if datos.get("id_producto") in (None, ""):
        return None, "Elige el producto."
    id_producto, error = leer_entero(datos, "id_producto", "el producto", minimo=1)
    if error:
        return None, error

    piezas, error = leer_entero(datos, "piezas", "las piezas", minimo=1)
    if error:
        return None, error

    # RN-15: el encargo es opcional; sin encargo es pan de mostrador
    id_encargo = None
    if datos.get("id_encargo") not in (None, ""):
        id_encargo, error = leer_entero(datos, "id_encargo", "el encargo", minimo=1)
        if error:
            return None, error

    insumos, error = leer_insumos(datos)
    if error:
        return None, error

    return {"id_producto": id_producto, "piezas": piezas,
            "id_encargo": id_encargo, "insumos": insumos}, None


def revisar_existencia_de_datos(cursor, produccion):
    """Que existan el producto, el encargo (pendiente) y los insumos.

    Se hace con el cursor de la transacción; lanza ErrorProduccion si algo falla.
    """
    cursor.execute("SELECT 1 FROM PRODUCTO WHERE id_producto = :id",
                   {"id": produccion["id_producto"]})
    if cursor.fetchone() is None:
        raise ErrorProduccion(f"El producto {produccion['id_producto']} no existe.")

    id_encargo = produccion["id_encargo"]
    if id_encargo is not None:
        # FOR UPDATE: nadie lo entrega ni lo cancela mientras se guarda la producción
        cursor.execute("SELECT estado FROM ENCARGO WHERE id_encargo = :id FOR UPDATE",
                       {"id": id_encargo})
        fila = cursor.fetchone()
        if fila is None:
            raise ErrorProduccion(f"El encargo {id_encargo} no existe.", 404)
        if fila[0] != "pendiente":
            raise ErrorProduccion(f"El encargo {id_encargo} ya está {fila[0]}.", 409)

    # Un parámetro por id (nunca texto pegado)
    ids = [i["id_insumo"] for i in produccion["insumos"]]
    marcas = ", ".join(f":i{n}" for n in range(len(ids)))
    cursor.execute(f"SELECT id_insumo FROM INSUMO WHERE id_insumo IN ({marcas})",
                   {f"i{n}": valor for n, valor in enumerate(ids)})
    existentes = {int(f[0]) for f in cursor.fetchall()}
    for id_insumo in ids:
        if id_insumo not in existentes:
            raise ErrorProduccion(f"El insumo {id_insumo} no existe.")


def error_de_oracle(error):
    """Traduce el error con errores.py y ajusta el código HTTP del trigger (RN-12)."""
    mensaje, codigo = traducir_error_oracle(error)
    detalle = error.args[0] if error.args else None
    numero = getattr(detalle, "code", 0) or 0
    return {"error": mensaje}, CODIGO_HTTP_ORACLE.get(numero, codigo)


# ---------------------------------------------------------------------
# Rutas
# ---------------------------------------------------------------------

@bp.get("/opciones")
@rol_requerido(*ROLES)
def opciones():
    """Lo que la pantalla necesita para registrar en pocos toques (solo lectura)."""
    productos = consultar(
        """SELECT p.id_producto, p.nombre, c.nombre AS categoria
             FROM PRODUCTO p
             JOIN CATEGORIA c ON c.id_categoria = p.id_categoria
            ORDER BY p.nombre""")
    insumos = consultar(
        "SELECT id_insumo, nombre, unidad, existencia FROM INSUMO ORDER BY nombre")

    # RN-15: solo se puede ligar a un encargo pendiente; sus productos salen de su venta
    encargos = consultar(
        """SELECT id_encargo, nombre_cliente, fecha_encargo
             FROM ENCARGO
            WHERE estado = 'pendiente'
            ORDER BY fecha_encargo, id_encargo""")
    detalle = consultar(
        """SELECT e.id_encargo, d.id_producto, p.nombre, d.cantidad
             FROM ENCARGO e
             JOIN DETALLE_VENTA d ON d.id_venta = e.id_venta
             JOIN PRODUCTO p      ON p.id_producto = d.id_producto
            WHERE e.estado = 'pendiente'
            ORDER BY p.nombre""")
    productos_por_encargo = {}
    for d in detalle:
        productos_por_encargo.setdefault(int(d["id_encargo"]), []).append({
            "id_producto": entero(d["id_producto"]),
            "nombre": d["nombre"],
            "cantidad": entero(d["cantidad"]),
        })

    return {
        "productos": [{"id_producto": entero(p["id_producto"]), "nombre": p["nombre"],
                       "categoria": p["categoria"]} for p in productos],
        "insumos": [formatear_insumo(i) for i in insumos],
        "encargos": [{"id_encargo": entero(e["id_encargo"]),
                      "cliente": e["nombre_cliente"],
                      "fecha_entrega": e["fecha_encargo"],
                      "productos": productos_por_encargo.get(int(e["id_encargo"]), [])}
                     for e in encargos],
    }


@bp.get("")
@rol_requerido(*ROLES)
def lista_producciones():
    """Producciones de un día (hoy si no viene ?fecha=AAAA-MM-DD), con sus insumos."""
    texto = (request.args.get("fecha") or "").strip()
    if texto:
        try:
            # fromisoformat acepta otras formas (20261005); se exige AAAA-MM-DD
            if len(texto) != 10:
                raise ValueError
            dia = date.fromisoformat(texto)
        except ValueError:
            return {"error": "La fecha no es válida. Usa el formato AAAA-MM-DD."}, 400
        condicion = "p.fecha >= :dia AND p.fecha < :dia + 1"
        parametros = {"dia": dia}
    else:
        # Hoy según Oracle, el mismo reloj que pone la fecha al guardar (DEFAULT SYSDATE)
        condicion = "p.fecha >= TRUNC(SYSDATE) AND p.fecha < TRUNC(SYSDATE) + 1"
        parametros = {}
        dia = consultar_uno("SELECT TRUNC(SYSDATE) AS hoy FROM dual")["hoy"].date()

    return {"fecha": dia.isoformat(),
            "producciones": producciones_con_insumos(condicion, parametros)}


@bp.post("")
@rol_requerido(*ROLES)
def registrar_produccion():
    """CU-13: guarda la producción y sus insumos en una sola transacción.

    RN-10: producto, piezas, insumos con cantidad, el empleado de la sesión y la
    fecha que pone Oracle (DEFAULT SYSDATE).
    RN-11 y RN-12: TRG_PRODUCCION_INSUMO_EXISTENCIA descuenta cada insumo; si uno
    no alcanza lanza ORA-20011 y la transacción se deshace completa: no queda la
    producción ni se descuenta ningún insumo.
    """
    produccion, error = leer_datos_produccion(leer_json())
    if error:
        return {"error": error}, 400

    try:
        with transaccion() as cursor:
            revisar_existencia_de_datos(cursor, produccion)

            id_produccion = cursor.var(int)
            cursor.execute(
                """INSERT INTO PRODUCCION (id_producto, id_encargo, id_empleado, piezas)
                   VALUES (:id_producto, :id_encargo, :id_empleado, :piezas)
                   RETURNING id_produccion INTO :id_produccion""",
                {
                    "id_producto": produccion["id_producto"],
                    "id_encargo": produccion["id_encargo"],      # RN-15
                    "id_empleado": empleado_actual()["id_empleado"],
                    "piezas": produccion["piezas"],
                    "id_produccion": id_produccion,
                },
            )
            folio = id_produccion.getvalue()[0]

            # Un INSERT por insumo; el trigger descuenta la existencia (RN-11, RN-12)
            for insumo in produccion["insumos"]:
                cursor.execute(
                    """INSERT INTO PRODUCCION_INSUMO (id_produccion, id_insumo, cantidad)
                       VALUES (:id_produccion, :id_insumo, :cantidad)""",
                    {"id_produccion": folio, **insumo},
                )
    except ErrorProduccion as e:
        return {"error": e.mensaje}, e.codigo
    except oracledb.DatabaseError as e:
        return error_de_oracle(e)

    guardada = producciones_con_insumos("p.id_produccion = :id", {"id": folio})[0]

    # Existencia nueva de cada insumo usado
    ids = [i["id_insumo"] for i in produccion["insumos"]]
    marcas = ", ".join(f":i{n}" for n in range(len(ids)))
    insumos = consultar(
        f"""SELECT id_insumo, nombre, unidad, existencia FROM INSUMO
             WHERE id_insumo IN ({marcas}) ORDER BY nombre""",
        {f"i{n}": valor for n, valor in enumerate(ids)},
    )
    return {"produccion": guardada,
            "insumos": [formatear_insumo(i) for i in insumos]}, 201
