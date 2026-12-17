"""Acceso a Oracle con python-oracledb en modo thin (sin instalar Oracle Client).

Reglas para todo el proyecto:
  * Solo este archivo abre conexiones. Las rutas usan consultar(), consultar_uno(),
    ejecutar() o transaccion().
  * Las consultas SIEMPRE llevan parámetros (:nombre), nunca texto pegado (RNF-07).
  * Si una operación guarda en varias tablas, va dentro de transaccion():
    se guarda todo o no se guarda nada (RNF-08).

Ejemplos:
    productos = consultar("SELECT id_producto, nombre FROM PRODUCTO WHERE id_categoria = :cat",
                          {"cat": 1})

    with transaccion() as cursor:
        id_venta = cursor.var(int)
        cursor.execute("INSERT INTO VENTA (...) VALUES (...) RETURNING id_venta INTO :id",
                       {..., "id": id_venta})
        cursor.execute("INSERT INTO DETALLE_VENTA (...) VALUES (...)", {...})
"""
import os
from contextlib import contextmanager

import oracledb

# Los NUMBER de Oracle llegan como Decimal, para no perder centavos (RNF-09)
oracledb.defaults.fetch_decimals = True

_pool = None


def obtener_pool():
    """Crea el pool de conexiones la primera vez que se necesita.

    Así Flask puede arrancar aunque Oracle todavía no esté encendido.
    """
    global _pool
    if _pool is None:
        _pool = oracledb.create_pool(
            user=os.environ["DB_USUARIO"],
            password=os.environ["DB_CONTRASENA"],
            dsn=os.environ["DB_DSN"],
            min=1,
            max=5,
            increment=1,
        )
    return _pool


def _filas_como_diccionarios(cursor):
    """Hace que cada fila llegue como {"columna": valor}, con nombres en minúsculas."""
    columnas = [columna[0].lower() for columna in cursor.description]
    cursor.rowfactory = lambda *fila: dict(zip(columnas, fila))


def consultar(sql, parametros=None):
    """Ejecuta un SELECT y devuelve una lista de diccionarios."""
    with obtener_pool().acquire() as conexion:
        with conexion.cursor() as cursor:
            cursor.execute(sql, parametros or {})
            _filas_como_diccionarios(cursor)
            return cursor.fetchall()


def consultar_uno(sql, parametros=None):
    """Ejecuta un SELECT y devuelve la primera fila, o None si no hay."""
    filas = consultar(sql, parametros)
    return filas[0] if filas else None


def ejecutar(sql, parametros=None):
    """Ejecuta un INSERT, UPDATE, DELETE o llamada a procedimiento y confirma.

    Devuelve cuántas filas cambiaron.
    """
    with transaccion() as cursor:
        cursor.execute(sql, parametros or {})
        return cursor.rowcount


@contextmanager
def transaccion():
    """Abre una transacción: COMMIT si todo sale bien, ROLLBACK si algo falla."""
    with obtener_pool().acquire() as conexion:
        cursor = conexion.cursor()
        try:
            yield cursor
            conexion.commit()
        except Exception:
            conexion.rollback()
            raise
        finally:
            cursor.close()


def probar_conexion():
    """True si Oracle responde. Lo usa /api/salud."""
    try:
        consultar_uno("SELECT 1 AS uno FROM dual")
        return True
    except Exception:
        return False
