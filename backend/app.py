"""Servidor Flask del punto de venta.

* La API JSON vive bajo /api. Solo este servidor se conecta a Oracle.
* Cuando el frontend está compilado (frontend/dist), Flask también lo
  entrega, así que todo abre en una sola dirección de la red local:
  http://IP-de-esta-computadora:5000

Arranque:  python app.py   (con el entorno virtual activado)
"""
import os
import socket
from datetime import date, datetime
from decimal import Decimal
from pathlib import Path

from dotenv import load_dotenv

CARPETA_BACKEND = Path(__file__).resolve().parent
load_dotenv(CARPETA_BACKEND / ".env")

import oracledb  # noqa: E402
from flask import Flask, jsonify, send_from_directory  # noqa: E402
from flask.json.provider import DefaultJSONProvider  # noqa: E402

from auth import bp as auth_bp  # noqa: E402
from db import probar_conexion  # noqa: E402
from errores import traducir_error_oracle  # noqa: E402
from rutas import BLUEPRINTS  # noqa: E402

CARPETA_DIST = CARPETA_BACKEND.parent / "frontend" / "dist"


class ProveedorJSON(DefaultJSONProvider):
    """Convierte los tipos que regresa Oracle a JSON legible."""

    ensure_ascii = False  # acentos y ñ tal cual en las respuestas

    def default(self, valor):
        if isinstance(valor, Decimal):
            return float(valor)
        if isinstance(valor, (datetime, date)):
            return valor.isoformat()
        return super().default(valor)


def crear_app():
    app = Flask(__name__, static_folder=None)
    app.json = ProveedorJSON(app)

    clave = os.getenv("SECRET_KEY")
    if not clave:
        raise RuntimeError("Falta SECRET_KEY en backend/.env (copia .env.example a .env).")
    app.config["SECRET_KEY"] = clave
    app.config["SESSION_COOKIE_HTTPONLY"] = True
    app.config["SESSION_COOKIE_SAMESITE"] = "Lax"

    # Inicio de sesión y un blueprint por módulo (backend/rutas/)
    app.register_blueprint(auth_bp)
    for blueprint in BLUEPRINTS:
        app.register_blueprint(blueprint)

    @app.get("/api/config")
    def configuracion():
        """Datos públicos que la pantalla necesita antes de iniciar sesión."""
        return {"nombre_panaderia": os.getenv("NOMBRE_PANADERIA", "Panadería")}

    @app.get("/api/salud")
    def salud():
        """Para revisar rápido si el servidor y Oracle responden."""
        conectada = probar_conexion()
        return {"servidor": "ok", "base_de_datos": "ok" if conectada else "sin conexión"}

    # ----- Errores: siempre JSON con {"error": "mensaje claro"} -----

    @app.errorhandler(oracledb.DatabaseError)
    def error_oracle(error):
        mensaje, codigo = traducir_error_oracle(error)
        return jsonify(error=mensaje), codigo

    @app.errorhandler(404)
    def no_encontrado(_error):
        return jsonify(error="La ruta no existe."), 404

    @app.errorhandler(405)
    def metodo_no_permitido(_error):
        return jsonify(error="Método no permitido en esta ruta."), 405

    @app.errorhandler(500)
    def error_interno(_error):
        return jsonify(error="Ocurrió un error en el servidor."), 500

    # Cualquier /api/... que ningún blueprint atiende (con cualquier método)
    # responde en JSON y no cae en la ruta del frontend.
    @app.route("/api/<path:_ruta>", methods=["GET", "POST", "PUT", "PATCH", "DELETE"])
    def api_no_encontrada(_ruta):
        return jsonify(error="La ruta no existe."), 404

    # ----- Frontend compilado (React) -----

    @app.get("/", defaults={"ruta": ""})
    @app.get("/<path:ruta>")
    def frontend(ruta):
        if not (CARPETA_DIST / "index.html").is_file():
            return ("<h1>Falta compilar el frontend</h1>"
                    "<p>Ejecuta <code>npm run build</code> en la carpeta frontend "
                    "o usa <code>npm run dev</code> durante el desarrollo.</p>"), 503
        archivo = CARPETA_DIST / ruta
        if ruta and archivo.is_file():
            return send_from_directory(CARPETA_DIST, ruta)
        # Cualquier otra ruta (/ventas, /turnos...) la resuelve React Router
        return send_from_directory(CARPETA_DIST, "index.html")

    return app


app = crear_app()


def ip_local():
    """IP de esta computadora en la red local, para abrir desde la tablet.

    Un socket UDP "conectado" a una dirección privada no envía nada, pero dice
    qué tarjeta de red usaría la computadora (la de la red Wi-Fi o cable, no la
    de una máquina virtual).
    """
    try:
        with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as prueba:
            prueba.connect(("10.255.255.255", 1))
            return prueba.getsockname()[0]
    except OSError:
        try:
            return socket.gethostbyname(socket.gethostname())
        except OSError:
            return "IP-de-esta-computadora"


if __name__ == "__main__":
    puerto = int(os.getenv("PUERTO", "5000"))
    print(f"Punto de venta en http://localhost:{puerto} y en la red local "
          f"http://{ip_local()}:{puerto}")
    # host 0.0.0.0 = escucha en la red local, no solo en esta computadora
    app.run(host="0.0.0.0", port=puerto, debug=os.getenv("FLASK_DEBUG") == "1")
