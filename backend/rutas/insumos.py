"""Insumos y sus movimientos (compras y ajustes).

Casos de uso: CU-11, CU-12. Dueño: Fernando (solo el dueño modifica este archivo).
Roles con acceso: administrador.

Rutas:
  GET    /api/insumos                      lista por nombre con su existencia
  GET    /api/insumos/<id>                 un insumo
  POST   /api/insumos                      alta con nombre y unidad (CU-11)
  PUT    /api/insumos/<id>                 edita nombre y unidad (CU-11); la unidad no
                                           cambia si ya tiene movimientos o producción
  DELETE /api/insumos/<id>                 elimina solo si no tiene movimientos (RN-21)
  GET    /api/insumos/<id>/movimientos     historial, del más reciente al más antiguo
  POST   /api/insumos/<id>/movimientos     compra o ajuste (CU-12)

La existencia nunca se recibe ni se edita aquí: nace en 0 (DEFAULT de INSUMO) y solo
la cambian los triggers TRG_MOVIMIENTO_EXISTENCIA (compras y ajustes) y
TRG_PRODUCCION_INSUMO_EXISTENCIA (producción). Python no hace UPDATE a la existencia.

Reglas que viven en Oracle (db/01_esquema.sql) y aquí no se repiten con consultas:
  nombre sin repetir                  -> UQ_INSUMO_NOMBRE (ORA-00001 -> 409)
  RN-12 ajuste mayor que la existencia -> TRG_MOVIMIENTO_EXISTENCIA (ORA-20011 -> 409)
  RN-21 no borrar con movimientos     -> llaves foráneas (ORA-02292 -> 409)
Este archivo valida los datos antes de guardar (aunque la pantalla también valide).
"""
import oracledb
from flask import Blueprint

from auth import empleado_actual, rol_requerido
from db import consultar, consultar_uno, transaccion
from errores import traducir_error_oracle
from validaciones import cantidad, entero, leer_cantidad, leer_json

bp = Blueprint("insumos", __name__, url_prefix="/api/insumos")

ROLES = ("administrador",)

# Máximos de VARCHAR2 en el diccionario de datos
MAXIMO_NOMBRE = 60
MAXIMO_MOTIVO = 200

# Valores permitidos (CK_INSUMO_UNIDAD y CK_MOVIMIENTO_TIPO los respaldan en Oracle)
UNIDADES = ("kg", "g", "l", "ml", "pz")
TIPOS = ("compra", "ajuste")

# Errores de los triggers con un código HTTP más preciso que el 400 general
CODIGO_HTTP_ORACLE = {
    20011: 409,  # no alcanza la existencia del insumo (RN-12)
}

MENSAJE_UNIDAD_CON_MOVIMIENTOS = (
    "No se puede cambiar la unidad de un insumo con movimientos registrados.")

CONSULTA_INSUMO = """
    SELECT id_insumo, nombre, unidad, existencia
      FROM INSUMO
"""

CONSULTA_MOVIMIENTO = """
    SELECT m.id_movimiento, m.fecha, m.tipo, m.cantidad, m.motivo,
           e.nombre || ' ' || e.ap_paterno
             || NVL2(e.ap_materno, ' ' || e.ap_materno, '') AS empleado
      FROM MOVIMIENTO_INSUMO m
      JOIN EMPLEADO e ON e.id_empleado = m.id_empleado
"""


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


def formatear_movimiento(fila):
    return {
        "id_movimiento": entero(fila["id_movimiento"]),
        "fecha": fila["fecha"],
        "tipo": fila["tipo"],
        "cantidad": cantidad(fila["cantidad"]),
        "motivo": fila["motivo"],
        "empleado": fila["empleado"],
    }


def buscar_insumo_por_id(id_insumo):
    """Insumo con ese id, o None si no existe."""
    fila = consultar_uno(CONSULTA_INSUMO + " WHERE id_insumo = :id", {"id": id_insumo})
    return formatear_insumo(fila) if fila else None


def insumo_no_existe(id_insumo):
    return {"error": f"El insumo {id_insumo} no existe."}, 404


def leer_texto(datos, campo):
    """Texto con strip(); None o vacío quedan como "". Si no es texto, devuelve None."""
    valor = datos.get(campo)
    if valor is None:
        return ""
    if not isinstance(valor, str):
        return None
    return valor.strip()


def leer_datos_insumo(datos):
    """CU-11: nombre y unidad. Si llega "existencia", se ignora (nunca se edita a mano).

    Devuelve (diccionario listo para Oracle, None) o (None, "mensaje claro").
    """
    nombre = leer_texto(datos, "nombre")
    if nombre is None:
        return None, "El nombre debe ser texto."
    if not nombre:
        return None, "Escribe el nombre."
    if len(nombre) > MAXIMO_NOMBRE:
        return None, f"El nombre puede tener máximo {MAXIMO_NOMBRE} caracteres."

    unidad = leer_texto(datos, "unidad")
    if unidad is None:
        return None, "La unidad debe ser texto."
    if not unidad:
        return None, "Elige la unidad."
    unidad = unidad.lower()
    if unidad not in UNIDADES:
        return None, "La unidad debe ser kg, g, l, ml o pz."
    return {"nombre": nombre, "unidad": unidad}, None


def leer_datos_movimiento(datos):
    """CU-12: tipo, cantidad y motivo.

    Devuelve (diccionario listo para Oracle, None) o (None, "mensaje claro").
    """
    tipo = leer_texto(datos, "tipo")
    if tipo is None:
        return None, "El tipo debe ser texto."
    if not tipo:
        return None, "Elige el tipo de movimiento: compra o ajuste."
    tipo = tipo.lower()
    if tipo not in TIPOS:
        return None, "El tipo de movimiento debe ser compra o ajuste."

    # Mayor que 0, máximo 3 decimales y cabe en NUMBER(10,3)
    valor, error = leer_cantidad(datos, "cantidad", "la cantidad")
    if error:
        return None, error

    motivo = leer_texto(datos, "motivo")
    if motivo is None:
        return None, "El motivo debe ser texto."
    # RN-14: el ajuste necesita motivo; en una compra es opcional
    if tipo == "ajuste" and not motivo:
        return None, "Escribe el motivo del ajuste."
    if len(motivo) > MAXIMO_MOTIVO:
        return None, f"El motivo puede tener máximo {MAXIMO_MOTIVO} caracteres."

    return {"tipo": tipo, "cantidad": valor, "motivo": motivo or None}, None


def error_de_oracle(error, id_insumo=None):
    """Traduce el error con errores.py y ajusta el código HTTP de los triggers.

    ORA-02291 en un movimiento solo pasa si borran el insumo justo antes de guardar.
    """
    mensaje, codigo = traducir_error_oracle(error)
    detalle = error.args[0] if error.args else None
    numero = getattr(detalle, "code", 0) or 0
    if id_insumo is not None and "ORA-02291" in str(error):
        return insumo_no_existe(id_insumo)
    return {"error": mensaje}, CODIGO_HTTP_ORACLE.get(numero, codigo)


# ---------------------------------------------------------------------
# Rutas de insumos (CU-11)
# ---------------------------------------------------------------------

@bp.get("")
@rol_requerido(*ROLES)
def lista_insumos():
    """Insumos ordenados por nombre, con su existencia en 3 decimales."""
    filas = consultar(CONSULTA_INSUMO + " ORDER BY nombre")
    return {"insumos": [formatear_insumo(f) for f in filas]}


@bp.get("/<int:id_insumo>")
@rol_requerido(*ROLES)
def ver_insumo(id_insumo):
    insumo = buscar_insumo_por_id(id_insumo)
    if insumo is None:
        return insumo_no_existe(id_insumo)
    return {"insumo": insumo}


@bp.post("")
@rol_requerido(*ROLES)
def crear_insumo():
    """CU-11: alta con nombre y unidad. La existencia empieza en 0 (DEFAULT de Oracle)."""
    insumo, error = leer_datos_insumo(leer_json())
    if error:
        return {"error": error}, 400

    try:
        with transaccion() as cursor:
            id_insumo = cursor.var(int)
            cursor.execute(
                """INSERT INTO INSUMO (nombre, unidad) VALUES (:nombre, :unidad)
                   RETURNING id_insumo INTO :id_insumo""",
                {**insumo, "id_insumo": id_insumo},
            )
    except oracledb.DatabaseError as e:
        return error_de_oracle(e)

    return {"insumo": buscar_insumo_por_id(id_insumo.getvalue()[0])}, 201


@bp.put("/<int:id_insumo>")
@rol_requerido(*ROLES)
def editar_insumo(id_insumo):
    """CU-11: edita nombre y unidad. La existencia no se toca aunque la manden.

    La unidad solo cambia si el insumo no tiene movimientos ni producción: si no,
    las cantidades ya guardadas (existencia, historial) cambiarían de sentido.
    El nombre sí se puede cambiar siempre.
    """
    insumo, error = leer_datos_insumo(leer_json())
    if error:
        return {"error": error}, 400

    try:
        with transaccion() as cursor:
            # FOR UPDATE: nadie registra un movimiento entre la revisión y el cambio
            cursor.execute(
                "SELECT unidad FROM INSUMO WHERE id_insumo = :id FOR UPDATE",
                {"id": id_insumo},
            )
            fila = cursor.fetchone()
            if fila is None:
                return insumo_no_existe(id_insumo)

            if fila[0] != insumo["unidad"]:
                cursor.execute(
                    """SELECT COUNT(*) FROM dual
                        WHERE EXISTS (SELECT 1 FROM MOVIMIENTO_INSUMO WHERE id_insumo = :id)
                           OR EXISTS (SELECT 1 FROM PRODUCCION_INSUMO WHERE id_insumo = :id)""",
                    {"id": id_insumo},
                )
                if cursor.fetchone()[0] > 0:
                    return {"error": MENSAJE_UNIDAD_CON_MOVIMIENTOS}, 409

            cursor.execute(
                "UPDATE INSUMO SET nombre = :nombre, unidad = :unidad WHERE id_insumo = :id",
                {**insumo, "id": id_insumo},
            )
    except oracledb.DatabaseError as e:
        return error_de_oracle(e)

    return {"insumo": buscar_insumo_por_id(id_insumo)}


@bp.delete("/<int:id_insumo>")
@rol_requerido(*ROLES)
def eliminar_insumo(id_insumo):
    """CU-11: elimina solo si no tiene movimientos ni producción.

    RN-21: no se revisa aquí con consultas; FK_MOVIMIENTO_INSUMO o
    FK_PROD_INSUMO_INSUMO lanzan ORA-02292 -> 409.
    """
    try:
        with transaccion() as cursor:
            cursor.execute("DELETE FROM INSUMO WHERE id_insumo = :id", {"id": id_insumo})
            borrados = cursor.rowcount
    except oracledb.DatabaseError as e:
        return error_de_oracle(e)

    if borrados == 0:
        return insumo_no_existe(id_insumo)
    return {"mensaje": f"Insumo {id_insumo} eliminado."}


# ---------------------------------------------------------------------
# Rutas de movimientos (CU-12)
# ---------------------------------------------------------------------

@bp.get("/<int:id_insumo>/movimientos")
@rol_requerido(*ROLES)
def historial(id_insumo):
    """CU-12: movimientos del insumo, del más reciente al más antiguo, con quién capturó."""
    insumo = buscar_insumo_por_id(id_insumo)
    if insumo is None:
        return insumo_no_existe(id_insumo)
    # id_movimiento desempata los movimientos capturados en el mismo segundo
    filas = consultar(
        CONSULTA_MOVIMIENTO
        + " WHERE m.id_insumo = :id ORDER BY m.fecha DESC, m.id_movimiento DESC",
        {"id": id_insumo},
    )
    return {"insumo": insumo, "movimientos": [formatear_movimiento(f) for f in filas]}


@bp.post("/<int:id_insumo>/movimientos")
@rol_requerido(*ROLES)
def registrar_movimiento(id_insumo):
    """CU-12: registra una compra (RN-13, suma) o un ajuste (RN-14, resta).

    El empleado es el de la sesión y la fecha la pone Oracle (DEFAULT SYSDATE).
    La existencia la actualiza TRG_MOVIMIENTO_EXISTENCIA; si un ajuste es mayor
    que la existencia, el trigger lo rechaza (RN-12) y no se guarda nada.
    """
    if buscar_insumo_por_id(id_insumo) is None:
        return insumo_no_existe(id_insumo)

    movimiento, error = leer_datos_movimiento(leer_json())
    if error:
        return {"error": error}, 400

    try:
        with transaccion() as cursor:
            id_movimiento = cursor.var(int)
            cursor.execute(
                """INSERT INTO MOVIMIENTO_INSUMO (id_insumo, id_empleado, tipo, cantidad, motivo)
                   VALUES (:id_insumo, :id_empleado, :tipo, :cantidad, :motivo)
                   RETURNING id_movimiento INTO :id_movimiento""",
                {
                    **movimiento,
                    "id_insumo": id_insumo,
                    "id_empleado": empleado_actual()["id_empleado"],
                    "id_movimiento": id_movimiento,
                },
            )
    except oracledb.DatabaseError as e:
        return error_de_oracle(e, id_insumo)

    fila = consultar_uno(CONSULTA_MOVIMIENTO + " WHERE m.id_movimiento = :id",
                         {"id": id_movimiento.getvalue()[0]})
    return {"movimiento": formatear_movimiento(fila),
            "insumo": buscar_insumo_por_id(id_insumo)}, 201
