"""Empleados: lista, alta, edición (con cambio de contraseña) y eliminación.

Casos de uso: CU-02. Dueño: Fernando (solo el dueño modifica este archivo).
Roles con acceso: administrador.

Rutas:
  GET    /api/empleados          lista ordenada por nombre
  GET    /api/empleados/<id>     un empleado
  POST   /api/empleados          alta (CU-02)
  PUT    /api/empleados/<id>     edición; contraseña vacía = se conserva la anterior
  DELETE /api/empleados/<id>     elimina solo si no tiene operaciones (RN-21)

El administrador de la sesión no puede eliminarse a sí mismo ni cambiarse su
propio rol (409): así el sistema no se queda sin quien lo administre.

Reglas que viven en Oracle (db/01_esquema.sql) y aquí no se repiten con consultas:
  usuario sin repetir             -> UQ_EMPLEADO_USUARIO (ORA-00001 -> 409)
  RN-21 no borrar con operaciones -> llaves foráneas (ORA-02292 -> 409)
Este archivo valida los datos antes de guardar (aunque la pantalla también valide).

La contraseña se guarda como hash (generate_password_hash, el mismo formato que
revisa auth.py con check_password_hash). Nunca sale en una respuesta.
"""
import re

import oracledb
from flask import Blueprint
from werkzeug.security import generate_password_hash

from auth import empleado_actual, rol_requerido
from db import consultar, consultar_uno, transaccion
from errores import traducir_error_oracle
from validaciones import entero, leer_json

bp = Blueprint("empleados", __name__, url_prefix="/api/empleados")

ROLES = ("administrador",)

ROLES_EMPLEADO = ("administrador", "cajero", "panadero")   # CK_EMPLEADO_ROL

# Columnas que se pueden mostrar: nunca la contraseña ni su hash
CONSULTA_EMPLEADO = """
    SELECT id_empleado, nombre, ap_paterno, ap_materno, rol, telefono, usuario
      FROM EMPLEADO
"""


# ---------------------------------------------------------------------
# Ayudantes
# ---------------------------------------------------------------------

def formatear_empleado(fila):
    """Convierte una fila de EMPLEADO en el JSON de respuesta (sin contraseña)."""
    return {
        "id_empleado": entero(fila["id_empleado"]),
        "nombre": fila["nombre"],
        "ap_paterno": fila["ap_paterno"],
        "ap_materno": fila["ap_materno"],
        "rol": fila["rol"],
        "telefono": fila["telefono"],
        "usuario": fila["usuario"],
    }


def buscar_empleado_por_id(id_empleado):
    """Empleado con ese id, o None si no existe."""
    fila = consultar_uno(CONSULTA_EMPLEADO + " WHERE id_empleado = :id", {"id": id_empleado})
    return formatear_empleado(fila) if fila else None


def no_existe(id_empleado):
    return {"error": f"El empleado {id_empleado} no existe."}, 404


def leer_texto(datos, campo, nombre, maximo, obligatorio=True):
    """Lee un texto con strip(). Vacío -> None (o error si es obligatorio).

    Devuelve (texto, None) o (None, "mensaje claro").
    """
    valor = datos.get(campo)
    if valor is not None and not isinstance(valor, str):
        return None, f"{nombre[0].upper() + nombre[1:]} debe ser texto."
    texto = (valor or "").strip()
    if not texto:
        if obligatorio:
            return None, f"Escribe {nombre}."
        return None, None                    # opcional vacío: se guarda NULL
    if len(texto) > maximo:
        return None, f"{nombre[0].upper() + nombre[1:]} puede tener máximo {maximo} caracteres."
    return texto, None


def leer_datos_empleado(datos):
    """Valida los datos comunes de alta y edición (CU-02).

    Devuelve (diccionario listo para Oracle, None) o (None, "mensaje claro").
    """
    limpios = {}
    campos = (
        # campo, nombre para el mensaje, máximo, obligatorio
        ("nombre", "el nombre", 40, True),
        ("ap_paterno", "el apellido paterno", 40, True),
        ("ap_materno", "el apellido materno", 40, False),
        ("usuario", "el usuario", 30, True),
        ("telefono", "el teléfono", 15, False),   # los 10 dígitos se revisan abajo
    )
    for campo, nombre, maximo, obligatorio in campos:
        texto, error = leer_texto(datos, campo, nombre, maximo, obligatorio)
        if error:
            return None, error
        limpios[campo] = texto

    # El usuario se guarda en minúsculas, igual que lo busca auth.py en el login
    limpios["usuario"] = limpios["usuario"].lower()

    # Teléfono opcional: si viene, exactamente 10 dígitos
    telefono = limpios["telefono"]
    if telefono is not None and not re.fullmatch(r"[0-9]{10}", telefono):
        return None, "El teléfono debe tener exactamente 10 dígitos, solo números."

    rol, error = leer_texto(datos, "rol", "el rol", 20)
    if error:
        return None, error
    if rol not in ROLES_EMPLEADO:
        return None, "El rol debe ser administrador, cajero o panadero."
    limpios["rol"] = rol

    return limpios, None


def leer_contrasena(datos, obligatoria):
    """Contraseña en texto como la escribió el usuario (no se le quitan espacios).

    Devuelve (contrasena, None), (None, None) si es opcional y no viene,
    o (None, "mensaje claro").
    """
    contrasena = datos.get("contrasena")
    if contrasena is not None and not isinstance(contrasena, str):
        return None, "La contraseña debe ser texto."
    if not contrasena or not contrasena.strip():
        if obligatoria:
            return None, "Escribe la contraseña."
        return None, None                    # edición: se conserva la anterior
    return contrasena, None


def error_de_oracle(error):
    """Traduce el error con errores.py: usuario repetido o empleado con operaciones -> 409."""
    mensaje, codigo = traducir_error_oracle(error)
    return {"error": mensaje}, codigo


# ---------------------------------------------------------------------
# Rutas
# ---------------------------------------------------------------------

@bp.get("")
@rol_requerido(*ROLES)
def lista_empleados():
    """Todos los empleados ordenados por nombre, sin contraseña."""
    filas = consultar(CONSULTA_EMPLEADO + " ORDER BY nombre, ap_paterno, ap_materno")
    return {"empleados": [formatear_empleado(f) for f in filas]}


@bp.get("/<int:id_empleado>")
@rol_requerido(*ROLES)
def ver_empleado(id_empleado):
    empleado = buscar_empleado_por_id(id_empleado)
    if empleado is None:
        return no_existe(id_empleado)
    return {"empleado": empleado}


@bp.post("")
@rol_requerido(*ROLES)
def crear_empleado():
    """CU-02: alta con rol, usuario y contraseña (se guarda el hash)."""
    datos = leer_json()
    empleado, error = leer_datos_empleado(datos)
    if error:
        return {"error": error}, 400
    contrasena, error = leer_contrasena(datos, obligatoria=True)
    if error:
        return {"error": error}, 400

    empleado["contrasena"] = generate_password_hash(contrasena)
    try:
        with transaccion() as cursor:
            id_empleado = cursor.var(int)
            cursor.execute(
                """INSERT INTO EMPLEADO
                          (nombre, ap_paterno, ap_materno, rol, telefono, usuario, contrasena)
                   VALUES (:nombre, :ap_paterno, :ap_materno, :rol, :telefono, :usuario,
                           :contrasena)
                   RETURNING id_empleado INTO :id_empleado""",
                {**empleado, "id_empleado": id_empleado},
            )
    except oracledb.DatabaseError as e:
        # Usuario repetido: UQ_EMPLEADO_USUARIO -> 409
        return error_de_oracle(e)

    return {"empleado": buscar_empleado_por_id(id_empleado.getvalue()[0])}, 201


@bp.put("/<int:id_empleado>")
@rol_requerido(*ROLES)
def editar_empleado(id_empleado):
    """CU-02: edita todos los datos. Contraseña vacía o ausente = se conserva la anterior."""
    datos = leer_json()
    empleado, error = leer_datos_empleado(datos)
    if error:
        return {"error": error}, 400
    contrasena, error = leer_contrasena(datos, obligatoria=False)
    if error:
        return {"error": error}, 400

    # Su propia cuenta: puede cambiar sus datos y contraseña, pero no su rol
    yo = empleado_actual()
    if id_empleado == yo["id_empleado"] and empleado["rol"] != yo["rol"]:
        return {"error": "No puedes cambiar tu propio rol."}, 409

    sql = """UPDATE EMPLEADO
                SET nombre = :nombre, ap_paterno = :ap_paterno, ap_materno = :ap_materno,
                    rol = :rol, telefono = :telefono, usuario = :usuario"""
    parametros = {**empleado, "id_empleado": id_empleado}
    if contrasena is not None:
        sql += ", contrasena = :contrasena"
        parametros["contrasena"] = generate_password_hash(contrasena)
    sql += " WHERE id_empleado = :id_empleado"

    try:
        with transaccion() as cursor:
            cursor.execute(sql, parametros)
            cambiados = cursor.rowcount
    except oracledb.DatabaseError as e:
        # Usuario repetido: UQ_EMPLEADO_USUARIO -> 409
        return error_de_oracle(e)

    if cambiados == 0:
        return no_existe(id_empleado)
    return {"empleado": buscar_empleado_por_id(id_empleado)}


@bp.delete("/<int:id_empleado>")
@rol_requerido(*ROLES)
def eliminar_empleado(id_empleado):
    """CU-02: elimina solo si no tiene operaciones.

    RN-21: no se revisa aquí con consultas; si tiene turnos, ventas, encargos,
    producción, movimientos o conteos, las llaves foráneas lanzan ORA-02292 -> 409.
    """
    if id_empleado == empleado_actual()["id_empleado"]:
        return {"error": "No puedes eliminar tu propia cuenta."}, 409

    try:
        with transaccion() as cursor:
            cursor.execute("DELETE FROM EMPLEADO WHERE id_empleado = :id", {"id": id_empleado})
            borrados = cursor.rowcount
    except oracledb.DatabaseError as e:
        return error_de_oracle(e)

    if borrados == 0:
        return no_existe(id_empleado)
    return {"mensaje": f"Empleado {id_empleado} eliminado."}
