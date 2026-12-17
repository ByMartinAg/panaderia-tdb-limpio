"""Venta de mostrador con ticket y cancelación autorizada por un administrador.

Casos de uso: CU-05, CU-06. Dueño: Martin (solo el dueño modifica este archivo).
Roles con acceso: cajero, administrador.

Rutas:
  GET  /api/ventas/productos       productos con precio, por categoría (botones de cobro)
  POST /api/ventas                 cobra una venta y devuelve el ticket (CU-05)
  GET  /api/ventas/turno-actual    ventas del turno abierto
  GET  /api/ventas/<id>            ticket para reimprimir (sin recibido ni cambio)
  POST /api/ventas/<id>/cancelar   cancela con autorización de administrador (CU-06)

Reglas que viven en Oracle (db/01_esquema.sql) y aquí no se repiten:
  RN-02 sin turno abierto no hay venta        -> TRG_VENTA_INSERTAR
  RN-08 cancela un admin con turno abierto,
        no si paga un encargo                 -> TRG_VENTA_ACTUALIZAR
  RN-09 ninguna venta se borra                -> llaves foráneas
Este archivo valida los datos, toma el precio de PRODUCTO (RN-07), calcula el
total y el cambio (RN-06) y bloquea la fila del turno mientras vende o cancela.

guardar_venta() recibe el cursor de una transacción abierta para que encargos
(M3) guarde la venta y el encargo juntos.
"""
from decimal import Decimal

import oracledb
from flask import Blueprint

from auth import empleado_actual, leer_autorizacion, rol_requerido
from db import consultar, consultar_uno, transaccion
from errores import traducir_error_oracle
from validaciones import MAXIMO_DINERO, dinero, entero, leer_entero, leer_json, leer_monto

bp = Blueprint("ventas", __name__, url_prefix="/api/ventas")

ROLES = ("cajero", "administrador")

MENSAJE_SIN_TURNO = "No hay un turno de caja abierto. Abre un turno antes de cobrar."

# Errores de TRG_VENTA_ACTUALIZAR que son un conflicto con el estado de la venta
CODIGO_HTTP_ORACLE = {
    20003: 409,  # no hay turno abierto (RN-02)
    20004: 409,  # la venta ya no está completada (ya cancelada)
    20006: 409,  # la venta es de un turno cerrado (RN-08)
    20007: 409,  # la venta paga un encargo: se cancela el encargo (RN-08, RN-20)
}


class ErrorVenta(Exception):
    """Error de negocio al guardar: se lanza dentro de la transacción para deshacerla."""

    def __init__(self, mensaje, codigo=400):
        super().__init__(mensaje)
        self.mensaje = mensaje
        self.codigo = codigo


# ---------------------------------------------------------------------
# Ayudantes
# ---------------------------------------------------------------------

def nombre_empleado(fila, prefijo):
    """Nombre completo ('Rosa Hernández López') de las columnas <prefijo>_nombre,
    <prefijo>_paterno y <prefijo>_materno; None si no hay empleado (venta sin cancelar)."""
    partes = [fila.get(f"{prefijo}_{campo}") for campo in ("nombre", "paterno", "materno")]
    return " ".join(p for p in partes if p) or None


def filas_del_cursor(cursor):
    """Filas del último SELECT de un cursor como diccionarios con nombres en minúsculas."""
    columnas = [c[0].lower() for c in cursor.description]
    return [dict(zip(columnas, fila)) for fila in cursor.fetchall()]


def error_de_oracle(error):
    """Traduce el error con errores.py y ajusta el código HTTP de los triggers de VENTA."""
    mensaje, codigo = traducir_error_oracle(error)
    detalle = error.args[0] if error.args else None
    numero = getattr(detalle, "code", 0) or 0
    return {"error": mensaje}, CODIGO_HTTP_ORACLE.get(numero, codigo)


def leer_productos(datos):
    """Valida la lista de productos del carrito.

    Devuelve ([{"id_producto": 1, "cantidad": 26}, ...], None) o (None, mensaje).
    Solo se leen id_producto y cantidad: si la pantalla manda precio o total, se ignoran.
    """
    productos = datos.get("productos")
    if productos is None or productos == []:
        return None, "Agrega al menos un producto."
    if not isinstance(productos, list):
        return None, "Los productos deben enviarse como una lista."

    limpios = []
    vistos = set()
    for elemento in productos:
        if not isinstance(elemento, dict):
            return None, "Cada producto debe tener id_producto y cantidad."
        id_producto, error = leer_entero(elemento, "id_producto", "el producto", minimo=1)
        if error:
            return None, error
        cantidad, error = leer_entero(elemento, "cantidad", "la cantidad", minimo=1)
        if error:
            return None, error
        if id_producto in vistos:
            return None, (f"El producto {id_producto} está repetido. "
                          "Cambia su cantidad en lugar de agregarlo otra vez.")
        vistos.add(id_producto)
        limpios.append({"id_producto": id_producto, "cantidad": cantidad})
    return limpios, None


def guardar_venta(cursor, id_empleado, productos):
    """Guarda VENTA y DETALLE_VENTA con el cursor de una transacción abierta (RNF-08).

    - Usa el turno abierto y bloquea su fila para que no se cierre a media venta.
    - Lee el precio de PRODUCTO y lo copia al detalle (RN-07).
    - Calcula el total como suma de cantidad x precio.
    Lanza ErrorVenta si no hay turno, si falta un producto o si el total no es válido;
    quien llama deja que la transacción se deshaga.

    Devuelve {"id_venta", "id_turno", "fecha_venta", "total", "lineas": [...]}.
    """
    # RN-02: turno abierto, bloqueado hasta terminar la transacción
    cursor.execute("SELECT id_turno FROM TURNO_CAJA WHERE fecha_cierre IS NULL FOR UPDATE")
    turno = cursor.fetchone()
    if turno is None:
        raise ErrorVenta(MENSAJE_SIN_TURNO, 409)
    id_turno = turno[0]

    # RN-07: precios vigentes, leídos de PRODUCTO (consulta con un parámetro por id)
    ids = [p["id_producto"] for p in productos]
    marcas = ", ".join(f":p{i}" for i in range(len(ids)))
    cursor.execute(
        f"SELECT id_producto, nombre, precio FROM PRODUCTO WHERE id_producto IN ({marcas})",
        {f"p{i}": valor for i, valor in enumerate(ids)},
    )
    catalogo = {int(f["id_producto"]): f for f in filas_del_cursor(cursor)}
    for id_producto in ids:
        if id_producto not in catalogo:
            raise ErrorVenta(f"El producto {id_producto} no existe.")

    lineas = []
    total = Decimal("0")
    for p in productos:
        producto = catalogo[p["id_producto"]]
        precio = Decimal(producto["precio"])
        subtotal = precio * p["cantidad"]
        total += subtotal
        lineas.append({
            "id_producto": p["id_producto"],
            "nombre": producto["nombre"],
            "cantidad": p["cantidad"],
            "precio_unitario": precio,
            "subtotal": subtotal,
        })

    if total <= 0:
        raise ErrorVenta("El total de la venta debe ser mayor que 0.")
    if total > MAXIMO_DINERO:
        raise ErrorVenta(f"El total de la venta no puede ser mayor que {MAXIMO_DINERO:,}.")

    id_venta = cursor.var(int)
    fecha_venta = cursor.var(oracledb.DATETIME)
    cursor.execute(
        """INSERT INTO VENTA (id_turno, id_empleado_cobra, total)
           VALUES (:id_turno, :id_empleado, :total)
           RETURNING id_venta, fecha_venta INTO :id_venta, :fecha_venta""",
        {"id_turno": id_turno, "id_empleado": id_empleado, "total": total,
         "id_venta": id_venta, "fecha_venta": fecha_venta},
    )
    folio = id_venta.getvalue()[0]

    cursor.executemany(
        """INSERT INTO DETALLE_VENTA (id_venta, id_producto, cantidad, precio_unitario)
           VALUES (:id_venta, :id_producto, :cantidad, :precio_unitario)""",
        [{"id_venta": folio, "id_producto": l["id_producto"], "cantidad": l["cantidad"],
          "precio_unitario": l["precio_unitario"]} for l in lineas],
    )

    return {
        "id_venta": folio,
        "id_turno": int(id_turno),
        "fecha_venta": fecha_venta.getvalue()[0],
        "total": total,
        "lineas": lineas,
    }


def formatear_lineas(lineas):
    """Productos del ticket con dinero como texto."""
    return [
        {
            "id_producto": entero(l["id_producto"]),
            "nombre": l["nombre"],
            "cantidad": entero(l["cantidad"]),
            "precio_unitario": dinero(l["precio_unitario"]),
            "subtotal": dinero(l["subtotal"]),
        }
        for l in lineas
    ]


def ticket_guardado(id_venta):
    """Ticket de una venta ya guardada, o None si no existe."""
    venta = consultar_uno(
        """SELECT v.id_venta, v.id_turno, v.fecha_venta, v.total, v.estado,
                  c.nombre AS cobra_nombre, c.ap_paterno AS cobra_paterno,
                  c.ap_materno AS cobra_materno,
                  x.nombre AS cancela_nombre, x.ap_paterno AS cancela_paterno,
                  x.ap_materno AS cancela_materno,
                  e.id_encargo
             FROM VENTA v
             JOIN EMPLEADO c      ON c.id_empleado = v.id_empleado_cobra
             LEFT JOIN EMPLEADO x ON x.id_empleado = v.id_empleado_cancela
             LEFT JOIN ENCARGO e  ON e.id_venta = v.id_venta
            WHERE v.id_venta = :id_venta""",
        {"id_venta": id_venta},
    )
    if venta is None:
        return None
    lineas = consultar(
        """SELECT d.id_producto, p.nombre, d.cantidad, d.precio_unitario,
                  d.cantidad * d.precio_unitario AS subtotal
             FROM DETALLE_VENTA d
             JOIN PRODUCTO p ON p.id_producto = d.id_producto
            WHERE d.id_venta = :id_venta
            ORDER BY p.nombre""",
        {"id_venta": id_venta},
    )
    return {
        "folio": entero(venta["id_venta"]),
        "id_turno": entero(venta["id_turno"]),
        "fecha": venta["fecha_venta"],
        "cobro": nombre_empleado(venta, "cobra"),
        "estado": venta["estado"],
        "cancelo": nombre_empleado(venta, "cancela"),
        "id_encargo": entero(venta["id_encargo"]),
        "productos": formatear_lineas(lineas),
        "total": dinero(venta["total"]),
    }


# ---------------------------------------------------------------------
# Rutas
# ---------------------------------------------------------------------

@bp.get("/productos")
@rol_requerido(*ROLES)
def productos_para_cobro():
    """RF-06: productos con precio, agrupados por categoría. Sin categorías vacías."""
    filas = consultar(
        """SELECT c.id_categoria, c.nombre AS categoria,
                  p.id_producto, p.nombre, p.precio
             FROM CATEGORIA c
             JOIN PRODUCTO p ON p.id_categoria = c.id_categoria
            ORDER BY c.nombre, p.nombre"""
    )
    categorias = []
    for f in filas:
        if not categorias or categorias[-1]["id_categoria"] != int(f["id_categoria"]):
            categorias.append({"id_categoria": int(f["id_categoria"]),
                               "nombre": f["categoria"], "productos": []})
        categorias[-1]["productos"].append({"id_producto": int(f["id_producto"]),
                                            "nombre": f["nombre"],
                                            "precio": dinero(f["precio"])})
    return {"categorias": categorias}


@bp.post("")
@rol_requerido(*ROLES)
def cobrar():
    """CU-05: guarda la venta con su detalle y devuelve el ticket.

    recibido y cambio solo se calculan y se devuelven; no se guardan (RN-06).
    Vender más piezas de las producidas no se bloquea (RN-22).
    """
    datos = leer_json()
    productos, error = leer_productos(datos)
    if error:
        return {"error": error}, 400
    recibido, error = leer_monto(datos, "recibido", "el dinero recibido")
    if error:
        return {"error": error}, 400

    empleado = empleado_actual()
    try:
        with transaccion() as cursor:
            venta = guardar_venta(cursor, empleado["id_empleado"], productos)
            if recibido < venta["total"]:
                # Se lanza dentro de la transacción para que no se guarde nada
                raise ErrorVenta(f"El dinero recibido no alcanza: el total es "
                                 f"${dinero(venta['total'])}.")
    except ErrorVenta as e:
        return {"error": e.mensaje}, e.codigo
    except oracledb.DatabaseError as e:
        return error_de_oracle(e)

    ticket = {
        "folio": venta["id_venta"],
        "id_turno": venta["id_turno"],
        "fecha": venta["fecha_venta"],
        "cobro": empleado["nombre"],
        "productos": formatear_lineas(venta["lineas"]),
        "total": dinero(venta["total"]),
        "recibido": dinero(recibido),
        "cambio": dinero(recibido - venta["total"]),
    }
    return {"ticket": ticket}, 201


@bp.get("/turno-actual")
@rol_requerido(*ROLES)
def ventas_del_turno():
    """Ventas del turno abierto, de la más reciente a la más antigua."""
    turno = consultar_uno("SELECT id_turno FROM TURNO_CAJA WHERE fecha_cierre IS NULL")
    if turno is None:
        return {"id_turno": None, "ventas": []}

    filas = consultar(
        """SELECT v.id_venta, v.fecha_venta, v.total, v.estado,
                  c.nombre AS cobra_nombre, c.ap_paterno AS cobra_paterno,
                  c.ap_materno AS cobra_materno,
                  x.nombre AS cancela_nombre, x.ap_paterno AS cancela_paterno,
                  x.ap_materno AS cancela_materno,
                  e.id_encargo
             FROM VENTA v
             JOIN EMPLEADO c      ON c.id_empleado = v.id_empleado_cobra
             LEFT JOIN EMPLEADO x ON x.id_empleado = v.id_empleado_cancela
             LEFT JOIN ENCARGO e  ON e.id_venta = v.id_venta
            WHERE v.id_turno = :id_turno
            ORDER BY v.id_venta DESC""",
        {"id_turno": turno["id_turno"]},
    )
    ventas = [
        {
            "folio": entero(f["id_venta"]),
            "fecha": f["fecha_venta"],
            "total": dinero(f["total"]),
            "estado": f["estado"],
            "cobro": nombre_empleado(f, "cobra"),
            "cancelo": nombre_empleado(f, "cancela"),
            "paga_encargo": f["id_encargo"] is not None,
            "id_encargo": entero(f["id_encargo"]),
        }
        for f in filas
    ]
    return {"id_turno": entero(turno["id_turno"]), "ventas": ventas}


@bp.get("/<int:id_venta>")
@rol_requerido(*ROLES)
def ver_venta(id_venta):
    """Ticket de una venta para reimprimirlo. No incluye recibido ni cambio (RN-06)."""
    ticket = ticket_guardado(id_venta)
    if ticket is None:
        return {"error": f"La venta {id_venta} no existe."}, 404
    return {"ticket": ticket}


@bp.post("/<int:id_venta>/cancelar")
@rol_requerido(*ROLES)
def cancelar(id_venta):
    """CU-06: cancela una venta con usuario y contraseña de un administrador.

    Se piden las credenciales aunque la sesión ya sea de administrador.
    TRG_VENTA_ACTUALIZAR revisa que el turno siga abierto, que la venta esté
    completada y que no pague un encargo (RN-08).
    """
    # Faltan datos 400; no es administrador o contraseña mala 403 (auth.py)
    administrador, error = leer_autorizacion(leer_json())
    if error:
        return error

    try:
        with transaccion() as cursor:
            cursor.execute("SELECT id_turno FROM VENTA WHERE id_venta = :id_venta",
                           {"id_venta": id_venta})
            venta = cursor.fetchone()
            if venta is None:
                raise ErrorVenta(f"La venta {id_venta} no existe.", 404)

            # Misma fila que bloquea el cobro y CERRAR_TURNO: no se cierra a media cancelación
            cursor.execute("SELECT id_turno FROM TURNO_CAJA WHERE id_turno = :id_turno FOR UPDATE",
                           {"id_turno": venta[0]})

            # Se vuelve a leer el estado ya con el turno bloqueado, por si otra
            # caja la canceló mientras tanto; así el mensaje es claro.
            cursor.execute("SELECT estado FROM VENTA WHERE id_venta = :id_venta",
                           {"id_venta": id_venta})
            if cursor.fetchone()[0] == "cancelada":
                raise ErrorVenta(f"La venta {id_venta} ya está cancelada.", 409)

            cursor.execute(
                """UPDATE VENTA
                      SET estado = 'cancelada',
                          id_empleado_cancela = :id_admin
                    WHERE id_venta = :id_venta""",
                {"id_admin": administrador["id_empleado"], "id_venta": id_venta},
            )
    except ErrorVenta as e:
        return {"error": e.mensaje}, e.codigo
    except oracledb.DatabaseError as e:
        return error_de_oracle(e)

    return {"ticket": ticket_guardado(id_venta)}
