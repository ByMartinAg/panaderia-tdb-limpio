"""Turno de caja: abrir con fondo inicial, ver el turno abierto, cerrar y corte.

Casos de uso: CU-04, CU-10. Dueño: Martin (solo el dueño modifica este archivo).
Roles con acceso: cajero, administrador.

Rutas:
  GET  /api/turnos/actual          turno abierto, o null (RN-01)
  POST /api/turnos                 abre un turno con fondo_inicial (CU-04)
  POST /api/turnos/<id>/cerrar     cierra con fondo_final y devuelve el corte (CU-10)
  GET  /api/turnos/<id>/corte      corte del turno y sus ventas canceladas

Las reglas viven en Oracle (db/01_esquema.sql) y aquí no se repiten:
  RN-01 un solo turno abierto        -> índice UX_TURNO_ABIERTO
  RN-03 cierra el dueño o un admin   -> procedimiento CERRAR_TURNO
  RN-04 esperado y diferencia        -> vista V_CORTE_CAJA
  RN-05 un turno cerrado no cambia   -> CERRAR_TURNO y TRG_TURNO_ACTUALIZAR
Este archivo valida los montos, usa el empleado de la sesión y traduce los errores.

El dinero se maneja con Decimal y en el JSON va como texto con 2 decimales ("600.00").
Las validaciones y el formato vienen de validaciones.py (compartido).
"""
import oracledb
from flask import Blueprint

from auth import empleado_actual, rol_requerido
from db import consultar, consultar_uno, transaccion
from errores import traducir_error_oracle
from validaciones import dinero, entero, leer_json, leer_monto

bp = Blueprint("turnos", __name__, url_prefix="/api/turnos")

ROLES = ("cajero", "administrador")

# Errores de CERRAR_TURNO con un código HTTP más preciso que el 400 general
CODIGO_HTTP_ORACLE = {
    20001: 404,  # el turno no existe
    20002: 409,  # el turno ya está cerrado (RN-05)
    20012: 403,  # solo el dueño o un administrador lo cierra (RN-03)
}

CONSULTA_CORTE = """
    SELECT id_turno, id_empleado, cajero, estado, fecha_apertura, fecha_cierre,
           fondo_inicial, num_ventas, total_ventas, num_canceladas, total_canceladas,
           efectivo_esperado, fondo_final, diferencia
      FROM V_CORTE_CAJA
"""


# ---------------------------------------------------------------------
# Ayudantes
# ---------------------------------------------------------------------

def formatear_corte(fila):
    """Convierte una fila de V_CORTE_CAJA en el JSON de respuesta."""
    return {
        "id_turno": entero(fila["id_turno"]),
        "id_empleado": entero(fila["id_empleado"]),
        "cajero": fila["cajero"],
        "estado": fila["estado"],
        "fecha_apertura": fila["fecha_apertura"],
        "fecha_cierre": fila["fecha_cierre"],
        "fondo_inicial": dinero(fila["fondo_inicial"]),
        "num_ventas": entero(fila["num_ventas"]),
        "total_ventas": dinero(fila["total_ventas"]),
        "num_canceladas": entero(fila["num_canceladas"]),
        "total_canceladas": dinero(fila["total_canceladas"]),
        "efectivo_esperado": dinero(fila["efectivo_esperado"]),
        "fondo_final": dinero(fila["fondo_final"]),
        "diferencia": dinero(fila["diferencia"]),
    }


def ventas_canceladas(id_turno):
    """Ventas canceladas del turno y quién las canceló (RN-08)."""
    filas = consultar(
        """SELECT v.id_venta, v.fecha_venta, v.total,
                  e.nombre || ' ' || e.ap_paterno AS cancelo
             FROM VENTA v
             JOIN EMPLEADO e ON e.id_empleado = v.id_empleado_cancela
            WHERE v.id_turno = :id_turno
              AND v.estado = 'cancelada'
            ORDER BY v.fecha_venta""",
        {"id_turno": id_turno},
    )
    return [
        {
            "id_venta": entero(f["id_venta"]),
            "fecha_venta": f["fecha_venta"],
            "total": dinero(f["total"]),
            "cancelo": f["cancelo"],
        }
        for f in filas
    ]


def corte_del_turno(id_turno):
    """Corte completo del turno, o None si no existe."""
    fila = consultar_uno(CONSULTA_CORTE + " WHERE id_turno = :id_turno", {"id_turno": id_turno})
    if fila is None:
        return None
    corte = formatear_corte(fila)
    corte["ventas_canceladas"] = ventas_canceladas(id_turno)
    return corte


def error_de_oracle(error):
    """Traduce el error con errores.py y ajusta el código HTTP de CERRAR_TURNO."""
    mensaje, codigo = traducir_error_oracle(error)
    detalle = error.args[0] if error.args else None
    numero = getattr(detalle, "code", 0) or 0
    return {"error": mensaje}, CODIGO_HTTP_ORACLE.get(numero, codigo)


# ---------------------------------------------------------------------
# Rutas
# ---------------------------------------------------------------------

@bp.get("/actual")
@rol_requerido(*ROLES)
def turno_actual():
    """Turno abierto (solo puede haber uno, RN-01), o null si no hay."""
    fila = consultar_uno(CONSULTA_CORTE + " WHERE estado = 'abierto'")
    if fila is None:
        return {"turno": None}
    corte = formatear_corte(fila)
    turno = {
        "id_turno": corte["id_turno"],
        "id_empleado": corte["id_empleado"],
        "cajero": corte["cajero"],
        "fecha_apertura": corte["fecha_apertura"],
        "fondo_inicial": corte["fondo_inicial"],
        "num_ventas": corte["num_ventas"],
        "total_ventas": corte["total_ventas"],
    }
    return {"turno": turno}


@bp.post("")
@rol_requerido(*ROLES)
def abrir_turno():
    """CU-04: abre un turno con fondo inicial a nombre del empleado de la sesión."""
    datos = leer_json()
    fondo_inicial, error = leer_monto(datos, "fondo_inicial", "el fondo inicial")
    if error:
        return {"error": error}, 400

    empleado = empleado_actual()
    try:
        with transaccion() as cursor:
            id_turno = cursor.var(int)
            cursor.execute(
                """INSERT INTO TURNO_CAJA (id_empleado, fondo_inicial)
                   VALUES (:id_empleado, :fondo_inicial)
                   RETURNING id_turno INTO :id_turno""",
                {
                    "id_empleado": empleado["id_empleado"],
                    "fondo_inicial": fondo_inicial,
                    "id_turno": id_turno,
                },
            )
    except oracledb.DatabaseError as e:
        # RN-01: si ya hay uno abierto, UX_TURNO_ABIERTO responde ORA-00001 -> 409
        return error_de_oracle(e)

    return {"turno": corte_del_turno(id_turno.getvalue()[0])}, 201


@bp.post("/<int:id_turno>/cerrar")
@rol_requerido(*ROLES)
def cerrar_turno(id_turno):
    """CU-10: cierra con el fondo final y devuelve el corte.

    CERRAR_TURNO revisa que lo cierre su dueño o un administrador (RN-03) y que
    no esté cerrado (RN-05). La fecha la pone Oracle (SYSDATE).
    """
    datos = leer_json()
    fondo_final, error = leer_monto(datos, "fondo_final", "el fondo final")
    if error:
        return {"error": error}, 400

    empleado = empleado_actual()
    try:
        with transaccion() as cursor:
            cursor.callproc("CERRAR_TURNO", [id_turno, empleado["id_empleado"], fondo_final])
    except oracledb.DatabaseError as e:
        return error_de_oracle(e)

    return {"corte": corte_del_turno(id_turno)}


@bp.get("/<int:id_turno>/corte")
@rol_requerido(*ROLES)
def ver_corte(id_turno):
    """Corte del turno (RN-04). El cajero solo ve sus turnos; el administrador, todos."""
    corte = corte_del_turno(id_turno)
    if corte is None:
        return {"error": f"El turno {id_turno} no existe."}, 404

    empleado = empleado_actual()
    if empleado["rol"] != "administrador" and corte["id_empleado"] != empleado["id_empleado"]:
        return {"error": "Solo puedes ver el corte de tus propios turnos."}, 403

    return {"corte": corte}
