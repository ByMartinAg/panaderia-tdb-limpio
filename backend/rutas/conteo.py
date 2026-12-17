"""Conteo de cierre por producto.

Casos de uso: CU-14. Dueño: Fernando (solo el dueño modifica este archivo).
Roles con acceso: panadero, administrador.

Rutas:
  GET  /api/conteo     conteo de hoy: todos los productos con su sobrante (0 si aún
                       no se hace); ?fecha=AAAA-MM-DD da el de ese día
  POST /api/conteo     guarda el conteo de hoy, un registro por producto (CU-14)

Reglas que viven en Oracle (db/01_esquema.sql) y aquí no se repiten:
  RN-16 un solo conteo por producto y día -> UQ_CONTEO_FECHA_PRODUCTO (ORA-00001 -> 409)
  fecha sin hora (DEFAULT TRUNC(SYSDATE)) -> CK_CONTEO_FECHA
  sobrante de 0 en adelante               -> CK_CONTEO_SOBRANTE (aquí se revisa antes)
Este archivo valida que venga exactamente un sobrante por cada producto del catálogo
(RN-16) y guarda todos en una sola transacción: todo o nada.
El sobrante contado lo usa la vista V_COTEJO_PAN (db/03_reportes.sql).
"""
from datetime import date

import oracledb
from flask import Blueprint, request

from auth import empleado_actual, rol_requerido
from db import consultar, consultar_uno, transaccion
from errores import traducir_error_oracle
from validaciones import entero, leer_entero, leer_json

bp = Blueprint("conteo", __name__, url_prefix="/api/conteo")

ROLES = ("panadero", "administrador")


class ErrorConteo(Exception):
    """Error de negocio al guardar: se lanza dentro de la transacción para deshacerla."""

    def __init__(self, mensaje, codigo=400):
        super().__init__(mensaje)
        self.mensaje = mensaje
        self.codigo = codigo


# ---------------------------------------------------------------------
# Ayudantes
# ---------------------------------------------------------------------

def hoy_oracle():
    """Hoy según Oracle, el mismo reloj que pone la fecha al guardar (DEFAULT TRUNC(SYSDATE))."""
    return consultar_uno("SELECT TRUNC(SYSDATE) AS hoy FROM dual")["hoy"].date()


def conteo_del_dia(dia):
    """Todos los productos con el sobrante contado ese día.

    RN-16: si todavía no hay conteo, cada producto va con 0 (la pantalla los
    muestra todos con 0).
    """
    filas = consultar(
        """SELECT p.id_producto, p.nombre, c.nombre AS categoria,
                  cc.sobrante,
                  e.nombre || ' ' || e.ap_paterno
                    || NVL2(e.ap_materno, ' ' || e.ap_materno, '') AS empleado
             FROM PRODUCTO p
             JOIN CATEGORIA c ON c.id_categoria = p.id_categoria
             LEFT JOIN CONTEO_CIERRE cc ON cc.id_producto = p.id_producto
                                       AND cc.fecha = :dia
             LEFT JOIN EMPLEADO e ON e.id_empleado = cc.id_empleado
            ORDER BY c.nombre, p.nombre""",
        {"dia": dia},
    )

    # Todos se guardan juntos con el mismo empleado: basta el primero que tenga conteo
    contados = [f for f in filas if f["sobrante"] is not None]
    return {
        "fecha": dia.isoformat(),
        "hecho": bool(contados),
        "empleado": contados[0]["empleado"] if contados else None,
        "productos": [{
            "id_producto": entero(f["id_producto"]),
            "nombre": f["nombre"],
            "categoria": f["categoria"],
            "sobrante": entero(f["sobrante"]) if f["sobrante"] is not None else 0,
        } for f in filas],
    }


def leer_productos(datos):
    """Valida la lista de sobrantes: [{"id_producto": 1, "sobrante": 12}, ...].

    Devuelve ([{"id_producto": 1, "sobrante": 12}, ...], None) o (None, mensaje).
    """
    productos = datos.get("productos")
    if productos is None or productos == []:
        return None, "Captura el sobrante de cada producto."
    if not isinstance(productos, list):
        return None, "Los productos deben enviarse como una lista."

    limpios = []
    vistos = set()
    for elemento in productos:
        if not isinstance(elemento, dict):
            return None, "Cada producto debe tener id_producto y sobrante."
        id_producto, error = leer_entero(elemento, "id_producto", "el producto", minimo=1)
        if error:
            return None, error
        # Entero de 0 en adelante (CK_CONTEO_SOBRANTE lo respalda en Oracle)
        sobrante, error = leer_entero(elemento, "sobrante", "el sobrante", minimo=0)
        if error:
            return None, error
        # RN-16: un solo sobrante por producto
        if id_producto in vistos:
            return None, f"El producto {id_producto} está repetido en el conteo."
        vistos.add(id_producto)
        limpios.append({"id_producto": id_producto, "sobrante": sobrante})
    return limpios, None


def revisar_catalogo_completo(cursor, productos):
    """RN-16: exactamente un registro por cada producto del catálogo.

    Se hace con el cursor de la transacción; lanza ErrorConteo si sobra o falta alguno.
    """
    cursor.execute("SELECT id_producto, nombre FROM PRODUCTO ORDER BY nombre")
    catalogo = {int(fila[0]): fila[1] for fila in cursor.fetchall()}

    for p in productos:
        if p["id_producto"] not in catalogo:
            raise ErrorConteo(f"El producto {p['id_producto']} no existe.")

    enviados = {p["id_producto"] for p in productos}
    faltantes = [nombre for id_producto, nombre in catalogo.items()
                 if id_producto not in enviados]
    if faltantes:
        raise ErrorConteo("Falta el sobrante de: " + ", ".join(faltantes)
                          + ". Captura todos los productos, aunque sea 0.")


def leer_fecha():
    """?fecha=AAAA-MM-DD de la dirección; si no viene, hoy según Oracle.

    Devuelve (date, None) o (None, mensaje).
    """
    texto = (request.args.get("fecha") or "").strip()
    if not texto:
        return hoy_oracle(), None
    try:
        # fromisoformat acepta otras formas (20261005); se exige AAAA-MM-DD
        if len(texto) != 10:
            raise ValueError
        return date.fromisoformat(texto), None
    except ValueError:
        return None, "La fecha no es válida. Usa el formato AAAA-MM-DD."


# ---------------------------------------------------------------------
# Rutas
# ---------------------------------------------------------------------

@bp.get("")
@rol_requerido(*ROLES)
def ver_conteo():
    """Conteo de un día (hoy si no viene ?fecha=AAAA-MM-DD), con todos los productos."""
    dia, error = leer_fecha()
    if error:
        return {"error": error}, 400
    return conteo_del_dia(dia)


@bp.post("")
@rol_requerido(*ROLES)
def registrar_conteo():
    """CU-14: guarda el sobrante de todos los productos en una sola transacción.

    La fecha la pone Oracle (DEFAULT TRUNC(SYSDATE)) y el empleado es el de la sesión.
    RN-16: si ya hay conteo hoy, UQ_CONTEO_FECHA_PRODUCTO rechaza el primer INSERT
    (409) y la transacción se deshace completa: no queda ningún registro nuevo.
    """
    productos, error = leer_productos(leer_json())
    if error:
        return {"error": error}, 400

    try:
        with transaccion() as cursor:
            revisar_catalogo_completo(cursor, productos)

            # Un INSERT por producto, incluidos los que quedaron en 0 (RN-16)
            id_empleado = empleado_actual()["id_empleado"]
            for p in productos:
                cursor.execute(
                    """INSERT INTO CONTEO_CIERRE (id_empleado, id_producto, sobrante)
                       VALUES (:id_empleado, :id_producto, :sobrante)""",
                    {"id_empleado": id_empleado, **p},
                )

            cursor.execute("SELECT TRUNC(SYSDATE) FROM dual")
            dia = cursor.fetchone()[0].date()
    except ErrorConteo as e:
        return {"error": e.mensaje}, e.codigo
    except oracledb.DatabaseError as e:
        mensaje, codigo = traducir_error_oracle(e)
        return {"error": mensaje}, codigo

    return conteo_del_dia(dia), 201
