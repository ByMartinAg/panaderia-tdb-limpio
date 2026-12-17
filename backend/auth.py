"""Inicio de sesión (CU-01) y control de acceso por rol (RNF-06).

* La sesión se guarda en la cookie firmada de Flask (SECRET_KEY de .env).
  En cada petición se vuelve a leer al empleado en Oracle (RNF-06): si le
  cambiaron el rol o lo eliminaron, la cookie vieja ya no manda.
* @rol_requerido("administrador", ...) protege cada ruta en el servidor:
  no basta con esconder el botón en la pantalla.
* verificar_administrador() sirve para las autorizaciones que piden usuario y
  contraseña de un administrador en la misma pantalla (encargos, cancelaciones).
"""
from functools import wraps

from flask import Blueprint, request, session
from werkzeug.security import check_password_hash

from db import consultar_uno

bp = Blueprint("auth", __name__, url_prefix="/api/auth")

ROLES = ("administrador", "cajero", "panadero")

MENSAJE_LOGIN_INCORRECTO = "Usuario o contraseña incorrectos."
MENSAJE_SESION_INVALIDA = "Tu sesión ya no es válida. Inicia sesión otra vez."


def datos_empleado(fila):
    """Lo que se guarda en la sesión y se devuelve a la pantalla: nunca la contraseña."""
    nombre_completo = " ".join(
        parte for parte in (fila["nombre"], fila["ap_paterno"], fila["ap_materno"]) if parte
    )
    return {
        "id_empleado": int(fila["id_empleado"]),
        "nombre": nombre_completo,
        "rol": fila["rol"],
        "usuario": fila["usuario"],
    }


def buscar_empleado(usuario, contrasena):
    """Devuelve los datos del empleado si el usuario y la contraseña son correctos.

    Nunca devuelve el hash de la contraseña. Si algo no coincide devuelve None,
    sin decir qué dato falló.
    """
    usuario = (usuario or "").strip().lower()
    if not usuario or not contrasena:
        return None

    fila = consultar_uno(
        """SELECT id_empleado, nombre, ap_paterno, ap_materno, rol, usuario, contrasena
             FROM EMPLEADO
            WHERE usuario = :usuario""",
        {"usuario": usuario},
    )
    if fila is None or not check_password_hash(fila["contrasena"], contrasena):
        return None

    return datos_empleado(fila)


def verificar_administrador(usuario, contrasena):
    """Devuelve al empleado si las credenciales son de un administrador; si no, None."""
    empleado = buscar_empleado(usuario, contrasena)
    if empleado and empleado["rol"] == "administrador":
        return empleado
    return None


MENSAJE_FALTA_AUTORIZACION = "Escribe el usuario y la contraseña del administrador."
MENSAJE_AUTORIZACION_INCORRECTA = "Usuario o contraseña de administrador incorrectos."


def leer_autorizacion(datos):
    """Lee datos["autorizacion"] = {usuario, contrasena} y revisa que sean de un administrador.

    La usan ventas y encargos (cancelar, registrar encargo). Se revisa en la
    misma petición aunque la sesión ya sea de administrador.

    Uso:
        administrador, error = leer_autorizacion(datos)
        if error:
            return error            # ({"error": ...}, 400 o 403)

    Devuelve (empleado, None) si son correctas; si no, (None, (cuerpo, codigo)):
      * faltan datos -> 400
      * no son de un administrador o la contraseña es mala -> 403, sin decir qué
        dato falló. Nunca 401: la pantalla lo tomaría como sesión vencida.
    """
    autorizacion = datos.get("autorizacion")
    if not isinstance(autorizacion, dict):
        autorizacion = {}
    usuario = autorizacion.get("usuario")
    contrasena = autorizacion.get("contrasena")
    if not isinstance(usuario, str) or not usuario.strip() \
            or not isinstance(contrasena, str) or not contrasena:
        return None, ({"error": MENSAJE_FALTA_AUTORIZACION}, 400)

    administrador = verificar_administrador(usuario, contrasena)
    if administrador is None:
        return None, ({"error": MENSAJE_AUTORIZACION_INCORRECTA}, 403)
    return administrador, None


def empleado_actual():
    """Empleado de la sesión. Es quien queda registrado en cada operación;
    la pantalla nunca manda el id del empleado."""
    return session.get("empleado")


def empleado_al_dia():
    """Empleado de la sesión con sus datos actuales de Oracle (RNF-06).

    Devuelve None si no hay sesión o si el empleado ya no existe; en ese caso
    limpia la sesión. Si cambió su rol, nombre o usuario, actualiza la sesión.
    La usan rol_requerido y GET /api/auth/sesion.
    """
    empleado = session.get("empleado")
    if empleado is None:
        return None
    fila = consultar_uno(
        """SELECT id_empleado, nombre, ap_paterno, ap_materno, rol, usuario
             FROM EMPLEADO
            WHERE id_empleado = :id_empleado""",
        {"id_empleado": empleado["id_empleado"]},
    )
    if fila is None:
        session.clear()
        return None
    actual = datos_empleado(fila)
    if actual != empleado:
        session["empleado"] = actual
    return actual


def rol_requerido(*roles):
    """Decorador: exige sesión iniciada y, si se indican roles, uno de ellos.

    Uso:
        @bp.get("/algo")
        @rol_requerido("administrador")
        def algo(): ...

    Sin roles (@rol_requerido()) basta con haber iniciado sesión.
    """
    def decorador(funcion):
        @wraps(funcion)
        def envoltura(*args, **kwargs):
            if empleado_actual() is None:
                return {"error": "Inicia sesión para continuar."}, 401
            empleado = empleado_al_dia()
            if empleado is None:
                return {"error": MENSAJE_SESION_INVALIDA}, 401
            if roles and empleado["rol"] not in roles:
                return {"error": "No tienes permiso para usar esta función."}, 403
            return funcion(*args, **kwargs)
        return envoltura
    return decorador


@bp.post("/login")
def login():
    datos = request.get_json(silent=True) or {}
    usuario = datos.get("usuario", "")
    contrasena = datos.get("contrasena", "")

    if not str(usuario).strip() or not contrasena:
        return {"error": "Escribe tu usuario y tu contraseña."}, 400

    empleado = buscar_empleado(str(usuario), str(contrasena))
    if empleado is None:
        return {"error": MENSAJE_LOGIN_INCORRECTO}, 401

    session.clear()
    session["empleado"] = empleado
    return {"empleado": empleado}


@bp.post("/logout")
def logout():
    session.clear()
    return {"mensaje": "Sesión cerrada."}


@bp.get("/sesion")
def sesion():
    """Empleado con sesión iniciada, o null si nadie ha entrado."""
    return {"empleado": empleado_al_dia()}
