"""Encargos: registrar, entregar, cancelar y consultar pendientes.

Casos de uso: CU-07, CU-08, CU-09, CU-15. Dueño: Martin (solo el dueño modifica este archivo).
Roles con acceso: cajero y administrador; el panadero solo ve los pendientes.

Rutas:
  POST /api/encargos/autorizar        revisa la autorización del administrador, sin guardar
  POST /api/encargos                  cobra y registra el encargo con su comprobante (CU-07)
  GET  /api/encargos/pendientes       pendientes por fecha de entrega; ?buscar=folio o nombre (CU-15)
  GET  /api/encargos/<id>             comprobante para reimprimir (sin recibido ni cambio)
  POST /api/encargos/<id>/entregar    marca entregado con el empleado de la sesión (CU-08)
  POST /api/encargos/<id>/cancelar    cancela con autorización de administrador (CU-09)

Reglas que viven en Oracle (db/01_esquema.sql) y aquí no se repiten:
  RN-02 sin turno abierto no hay venta              -> TRG_VENTA_INSERTAR
  RN-17 venta completada del turno abierto y
        autoriza un administrador                   -> TRG_ENCARGO
  RN-18 solo cambian los pendientes; cancela admin  -> TRG_ENCARGO y CANCELAR_ENCARGO
  RN-20 con turno abierto se cancela también la venta,
        con turno cerrado la venta no cambia         -> CANCELAR_ENCARGO
Este archivo valida los datos del cliente (RN-19), revisa la autorización en la
misma petición y guarda la venta y el encargo en UNA transacción: si algo falla,
no queda ninguno de los dos.
"""
import re
import unicodedata
from datetime import datetime

import oracledb
from flask import Blueprint, request

from auth import empleado_actual, leer_autorizacion, rol_requerido
from db import consultar, consultar_uno, transaccion
from errores import traducir_error_oracle
from validaciones import dinero, entero, leer_json, leer_monto

from .ventas import ErrorVenta, formatear_lineas, guardar_venta, leer_productos, nombre_empleado

bp = Blueprint("encargos", __name__, url_prefix="/api/encargos")

ROLES = ("cajero", "administrador")
ROLES_PENDIENTES = ("cajero", "administrador", "panadero")

MAXIMO_NOMBRE = 80          # ENCARGO.nombre_cliente VARCHAR2(80 CHAR)
FORMATOS_FECHA = ("%Y-%m-%dT%H:%M", "%Y-%m-%dT%H:%M:%S")

# Errores de los triggers y de CANCELAR_ENCARGO con un código HTTP más preciso
CODIGO_HTTP_ORACLE = {
    20003: 409,  # no hay turno abierto (RN-02)
    20005: 403,  # solo un administrador autoriza o cancela (RN-17, RN-18)
    20008: 409,  # el encargo necesita una venta completada del turno abierto (RN-17)
    20009: 409,  # el encargo ya no está pendiente (RN-18)
    20010: 404,  # el encargo no existe
}

# Para buscar sin acentos: la misma conversión en Python y en Oracle
CON_ACENTO = "áéíóúüàèìòùñ"
SIN_ACENTO = "aeiouuaeioun"


# ---------------------------------------------------------------------
# Validaciones del encargo (RN-19)
# ---------------------------------------------------------------------

def leer_cliente(datos):
    """Nombre obligatorio, sin espacios de sobra y de máximo 80 letras."""
    nombre = datos.get("nombre_cliente")
    if not isinstance(nombre, str) or not nombre.strip():
        return None, "Escribe el nombre del cliente."
    nombre = " ".join(nombre.split())  # quita espacios al inicio, al final y repetidos
    if len(nombre) > MAXIMO_NOMBRE:
        return None, f"El nombre del cliente puede tener máximo {MAXIMO_NOMBRE} letras."
    return nombre, None


def leer_telefono(datos):
    """Teléfono como texto de exactamente 10 dígitos (RN-19)."""
    telefono = datos.get("telefono")
    if telefono is None or (isinstance(telefono, str) and not telefono.strip()):
        return None, "Escribe el teléfono del cliente."
    if not isinstance(telefono, str):
        # Como número se perdería un 0 inicial: se pide como texto
        return None, "El teléfono debe tener exactamente 10 dígitos."
    telefono = telefono.strip()
    # [0-9] y no \\d: \\d también acepta dígitos de otros alfabetos
    if not re.fullmatch(r"[0-9]{10}", telefono):
        return None, "El teléfono debe tener exactamente 10 dígitos."
    return telefono, None


def leer_fecha_entrega(datos):
    """Fecha y hora de entrega ("2026-12-17T10:00") válida y que no haya pasado (RN-19)."""
    texto = datos.get("fecha_encargo")
    if not isinstance(texto, str) or not texto.strip():
        return None, "Escribe la fecha y hora de entrega."
    for formato in FORMATOS_FECHA:
        try:
            fecha = datetime.strptime(texto.strip(), formato)
            break
        except ValueError:
            continue
    else:
        return None, "La fecha de entrega no es válida. Usa el formato AAAA-MM-DDTHH:MM."
    # Se compara por minuto: el minuto actual todavía cuenta
    if fecha < datetime.now().replace(second=0, microsecond=0):
        return None, "La fecha de entrega no puede haber pasado."
    return fecha, None


# ---------------------------------------------------------------------
# Consultas y formato
# ---------------------------------------------------------------------

def error_de_oracle(error):
    """Traduce el error con errores.py y ajusta el código HTTP de los triggers de ENCARGO."""
    mensaje, codigo = traducir_error_oracle(error)
    detalle = error.args[0] if error.args else None
    numero = getattr(detalle, "code", 0) or 0
    return {"error": mensaje}, CODIGO_HTTP_ORACLE.get(numero, codigo)


def comprobante_guardado(id_encargo):
    """Comprobante de un encargo en cualquier estado, o None si no existe.
    No lleva recibido ni cambio: no se guardan (RN-06)."""
    encargo = consultar_uno(
        """SELECT e.id_encargo, e.id_venta, e.nombre_cliente, e.telefono, e.fecha_encargo,
                  e.estado, v.fecha_venta, v.total, v.estado AS estado_venta, v.id_turno,
                  CASE WHEN t.fecha_cierre IS NULL THEN 1 ELSE 0 END AS turno_abierto,
                  a.nombre AS autoriza_nombre, a.ap_paterno AS autoriza_paterno,
                  a.ap_materno AS autoriza_materno,
                  c.nombre AS cobra_nombre, c.ap_paterno AS cobra_paterno,
                  c.ap_materno AS cobra_materno,
                  r.nombre AS entrega_nombre, r.ap_paterno AS entrega_paterno,
                  r.ap_materno AS entrega_materno,
                  x.nombre AS cancela_nombre, x.ap_paterno AS cancela_paterno,
                  x.ap_materno AS cancela_materno
             FROM ENCARGO e
             JOIN VENTA v      ON v.id_venta = e.id_venta
             JOIN TURNO_CAJA t ON t.id_turno = v.id_turno
             JOIN EMPLEADO a   ON a.id_empleado = e.id_empleado_autoriza
             JOIN EMPLEADO c   ON c.id_empleado = v.id_empleado_cobra
             LEFT JOIN EMPLEADO r ON r.id_empleado = e.id_empleado_entrega
             LEFT JOIN EMPLEADO x ON x.id_empleado = e.id_empleado_cancela
            WHERE e.id_encargo = :id_encargo""",
        {"id_encargo": id_encargo},
    )
    if encargo is None:
        return None
    lineas = consultar(
        """SELECT d.id_producto, p.nombre, d.cantidad, d.precio_unitario,
                  d.cantidad * d.precio_unitario AS subtotal
             FROM DETALLE_VENTA d
             JOIN PRODUCTO p ON p.id_producto = d.id_producto
            WHERE d.id_venta = :id_venta
            ORDER BY p.nombre""",
        {"id_venta": encargo["id_venta"]},
    )
    return {
        "folio": entero(encargo["id_encargo"]),
        "id_venta": entero(encargo["id_venta"]),
        "id_turno": entero(encargo["id_turno"]),
        "cliente": encargo["nombre_cliente"],
        "telefono": encargo["telefono"],
        "fecha_entrega": encargo["fecha_encargo"],
        "estado": encargo["estado"],
        "fecha_venta": encargo["fecha_venta"],
        "estado_venta": encargo["estado_venta"],
        "turno_abierto": encargo["turno_abierto"] == 1,
        "autorizo": nombre_empleado(encargo, "autoriza"),
        "cobro": nombre_empleado(encargo, "cobra"),
        "entrego": nombre_empleado(encargo, "entrega"),
        "cancelo": nombre_empleado(encargo, "cancela"),
        "productos": formatear_lineas(lineas),
        "total": dinero(encargo["total"]),
    }


def texto_sin_acentos(texto):
    """'  María ' -> 'maria' (minúsculas, sin acentos y sin espacios de sobra)."""
    texto = " ".join(texto.split()).lower()
    return texto.translate(str.maketrans(CON_ACENTO, SIN_ACENTO))


def consultar_pendientes(buscar=None):
    """Encargos pendientes de V_ENCARGOS_PENDIENTES, por fecha de entrega.

    turno_abierto dice si sigue abierto el turno en que se cobró: si sí, al
    cancelar también se cancela la venta (RN-20).
    buscar (opcional): folio exacto o parte del nombre, sin distinguir
    mayúsculas ni acentos. % y _ se buscan como texto normal.
    Lo usan GET /pendientes y el reporte de encargos pendientes (reportes_caja.py).
    """
    condicion = ""
    parametros = {}
    if buscar:
        texto = texto_sin_acentos(buscar)
        # En LIKE, % y _ son comodines: se escapan con \ para buscarlos tal cual
        escapado = texto.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
        parametros["patron"] = f"%{escapado}%"
        parametros["con_acento"] = CON_ACENTO
        parametros["sin_acento"] = SIN_ACENTO
        condicion = ("TRANSLATE(LOWER(p.nombre_cliente), :con_acento, :sin_acento) "
                     "LIKE :patron ESCAPE '\\'")
        if texto.isdigit() and len(texto) <= 10:
            parametros["folio"] = int(texto)
            condicion += " OR p.id_encargo = :folio"
        condicion = f"WHERE ({condicion})"

    filas = consultar(
        f"""SELECT p.id_encargo, p.nombre_cliente, p.telefono, p.fecha_encargo,
                   p.id_venta, p.fecha_venta, p.total, p.productos, p.autorizo, p.cobro,
                   CASE WHEN t.fecha_cierre IS NULL THEN 1 ELSE 0 END AS turno_abierto
              FROM V_ENCARGOS_PENDIENTES p
              JOIN VENTA v      ON v.id_venta = p.id_venta
              JOIN TURNO_CAJA t ON t.id_turno = v.id_turno
             {condicion}
             ORDER BY p.fecha_encargo, p.id_encargo""",
        parametros,
    )
    return [
        {
            "folio": entero(f["id_encargo"]),
            "cliente": f["nombre_cliente"],
            "telefono": f["telefono"],
            "fecha_entrega": f["fecha_encargo"],
            "id_venta": entero(f["id_venta"]),
            "fecha_venta": f["fecha_venta"],
            "total": dinero(f["total"]),
            "productos": f["productos"],
            "autorizo": f["autorizo"],
            "cobro": f["cobro"],
            "turno_abierto": f["turno_abierto"] == 1,
        }
        for f in filas
    ]


# ---------------------------------------------------------------------
# Rutas
# ---------------------------------------------------------------------

@bp.post("/autorizar")
@rol_requerido(*ROLES)
def autorizar():
    """Revisa usuario y contraseña de un administrador. No guarda nada.
    Al registrar se vuelven a revisar (POST /api/encargos)."""
    administrador, error = leer_autorizacion(leer_json())
    if error:
        return error
    return {"administrador": administrador["nombre"]}


@bp.post("")
@rol_requerido(*ROLES)
def registrar():
    """CU-07: cobra el encargo como venta del turno y lo registra pendiente.

    Valida los datos, revisa otra vez la autorización y guarda en una sola
    transacción la venta, su detalle y el encargo (RN-17). recibido y cambio
    solo se devuelven en el comprobante; no se guardan.
    """
    datos = leer_json()
    nombre, error = leer_cliente(datos)
    if error:
        return {"error": error}, 400
    telefono, error = leer_telefono(datos)
    if error:
        return {"error": error}, 400
    fecha, error = leer_fecha_entrega(datos)
    if error:
        return {"error": error}, 400
    productos, error = leer_productos(datos)
    if error:
        return {"error": error}, 400
    recibido, error = leer_monto(datos, "recibido", "el dinero recibido")
    if error:
        return {"error": error}, 400

    # RN-17: la autorización se revisa en esta misma petición
    administrador, error = leer_autorizacion(datos)
    if error:
        return error

    empleado = empleado_actual()
    try:
        with transaccion() as cursor:
            venta = guardar_venta(cursor, empleado["id_empleado"], productos)
            if recibido < venta["total"]:
                # Dentro de la transacción: así tampoco queda la venta
                raise ErrorVenta(f"El dinero recibido no alcanza: el total es "
                                 f"${dinero(venta['total'])}.")
            id_encargo = cursor.var(int)
            cursor.execute(
                """INSERT INTO ENCARGO (id_venta, id_empleado_autoriza, nombre_cliente,
                                        telefono, fecha_encargo)
                   VALUES (:id_venta, :id_autoriza, :nombre, :telefono, :fecha)
                   RETURNING id_encargo INTO :id_encargo""",
                {"id_venta": venta["id_venta"], "id_autoriza": administrador["id_empleado"],
                 "nombre": nombre, "telefono": telefono, "fecha": fecha,
                 "id_encargo": id_encargo},
            )
            folio = id_encargo.getvalue()[0]
    except ErrorVenta as e:
        return {"error": e.mensaje}, e.codigo
    except oracledb.DatabaseError as e:
        return error_de_oracle(e)

    comprobante = {
        "folio": folio,
        "id_venta": venta["id_venta"],
        "id_turno": venta["id_turno"],
        "cliente": nombre,
        "telefono": telefono,
        "fecha_entrega": fecha,
        "estado": "pendiente",
        "fecha_venta": venta["fecha_venta"],
        "autorizo": administrador["nombre"],
        "cobro": empleado["nombre"],
        "productos": formatear_lineas(venta["lineas"]),
        "total": dinero(venta["total"]),
        "recibido": dinero(recibido),
        "cambio": dinero(recibido - venta["total"]),
    }
    return {"comprobante": comprobante}, 201


@bp.get("/pendientes")
@rol_requerido(*ROLES_PENDIENTES)
def pendientes():
    """CU-15: encargos pendientes por fecha de entrega. También para el panadero."""
    buscar = (request.args.get("buscar") or "").strip()
    if len(buscar) > MAXIMO_NOMBRE:
        return {"error": f"La búsqueda puede tener máximo {MAXIMO_NOMBRE} letras."}, 400
    return {"encargos": consultar_pendientes(buscar or None)}


@bp.get("/<int:id_encargo>")
@rol_requerido(*ROLES)
def ver_encargo(id_encargo):
    """Comprobante para reimprimir, en cualquier estado."""
    comprobante = comprobante_guardado(id_encargo)
    if comprobante is None:
        return {"error": f"El encargo {id_encargo} no existe."}, 404
    return {"comprobante": comprobante}


@bp.post("/<int:id_encargo>/entregar")
@rol_requerido(*ROLES)
def entregar(id_encargo):
    """CU-08: marca el encargo como entregado y guarda quién lo entregó (RN-18).
    No hay cobro (ya se pagó) y no necesita turno abierto."""
    empleado = empleado_actual()
    try:
        with transaccion() as cursor:
            # Se bloquea la fila: dos cajas no lo entregan a la vez
            cursor.execute("SELECT estado FROM ENCARGO WHERE id_encargo = :id_encargo FOR UPDATE",
                           {"id_encargo": id_encargo})
            fila = cursor.fetchone()
            if fila is None:
                raise ErrorVenta(f"El encargo {id_encargo} no existe.", 404)
            if fila[0] != "pendiente":
                raise ErrorVenta(f"El encargo {id_encargo} ya está {fila[0]} y no se puede entregar.", 409)
            cursor.execute(
                """UPDATE ENCARGO
                      SET estado = 'entregado',
                          id_empleado_entrega = :id_empleado
                    WHERE id_encargo = :id_encargo""",
                {"id_empleado": empleado["id_empleado"], "id_encargo": id_encargo},
            )
    except ErrorVenta as e:
        return {"error": e.mensaje}, e.codigo
    except oracledb.DatabaseError as e:
        return error_de_oracle(e)
    return {"comprobante": comprobante_guardado(id_encargo)}


@bp.post("/<int:id_encargo>/cancelar")
@rol_requerido(*ROLES)
def cancelar(id_encargo):
    """CU-09: cancela con usuario y contraseña de un administrador (RN-18).

    CANCELAR_ENCARGO cancela primero el encargo y, si el turno en que se cobró
    sigue abierto, también su venta (RN-20). La fila del turno se bloquea antes,
    igual que en ventas, para que no se cierre a media cancelación.
    """
    administrador, error = leer_autorizacion(leer_json())
    if error:
        return error

    try:
        with transaccion() as cursor:
            cursor.execute(
                """SELECT v.id_turno
                     FROM ENCARGO e
                     JOIN VENTA v ON v.id_venta = e.id_venta
                    WHERE e.id_encargo = :id_encargo""",
                {"id_encargo": id_encargo},
            )
            fila = cursor.fetchone()
            if fila is None:
                raise ErrorVenta(f"El encargo {id_encargo} no existe.", 404)

            cursor.execute("SELECT id_turno FROM TURNO_CAJA WHERE id_turno = :id_turno FOR UPDATE",
                           {"id_turno": fila[0]})

            # Se vuelve a leer con el turno bloqueado, para dar un mensaje claro
            cursor.execute("SELECT estado FROM ENCARGO WHERE id_encargo = :id_encargo",
                           {"id_encargo": id_encargo})
            estado = cursor.fetchone()[0]
            if estado != "pendiente":
                raise ErrorVenta(f"El encargo {id_encargo} ya está {estado} y no se puede cancelar.", 409)

            cursor.callproc("CANCELAR_ENCARGO", [id_encargo, administrador["id_empleado"]])
    except ErrorVenta as e:
        return {"error": e.mensaje}, e.codigo
    except oracledb.DatabaseError as e:
        return error_de_oracle(e)

    comprobante = comprobante_guardado(id_encargo)
    return {"comprobante": comprobante, "venta_cancelada": comprobante["estado_venta"] == "cancelada"}
