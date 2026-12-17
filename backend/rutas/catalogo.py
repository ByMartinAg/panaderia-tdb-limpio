"""Categorías y productos: lista, alta, edición y eliminación.

Casos de uso: CU-03. Dueño: Fernando (solo el dueño modifica este archivo).
Roles con acceso: administrador.

Rutas:
  GET    /api/catalogo/categorias            lista por nombre, con cuántos productos tiene
  POST   /api/catalogo/categorias            alta (CU-03)
  PUT    /api/catalogo/categorias/<id>       cambia el nombre
  DELETE /api/catalogo/categorias/<id>       elimina solo si no tiene productos (RN-21)
  GET    /api/catalogo/productos             lista por nombre; ?categoria=<id> filtra
  GET    /api/catalogo/productos/<id>        un producto
  POST   /api/catalogo/productos             alta (CU-03)
  PUT    /api/catalogo/productos/<id>        edita nombre, categoría y precio
  DELETE /api/catalogo/productos/<id>        elimina solo si no tiene movimientos (RN-21)

Reglas que viven en Oracle (db/01_esquema.sql) y aquí no se repiten con consultas:
  nombre sin repetir                -> UQ_CATEGORIA_NOMBRE, UQ_PRODUCTO_NOMBRE (ORA-00001 -> 409)
  precio de 0 en adelante           -> CK_PRODUCTO_PRECIO (aquí también se valida)
  RN-21 no borrar con movimientos   -> llaves foráneas (ORA-02292 -> 409)
Este archivo valida los datos antes de guardar (aunque la pantalla también valide).

RN-07: cambiar el precio aquí solo afecta las ventas nuevas; DETALLE_VENTA guarda
el precio unitario que tenía el producto al momento de cobrar (lo copia ventas.py).
"""
import oracledb
from flask import Blueprint, request

from auth import rol_requerido
from db import consultar, consultar_uno, transaccion
from errores import traducir_error_oracle
from validaciones import dinero, entero, leer_entero, leer_json, leer_monto

bp = Blueprint("catalogo", __name__, url_prefix="/api/catalogo")

ROLES = ("administrador",)

# Máximos de VARCHAR2 en el diccionario de datos
MAXIMO_NOMBRE_CATEGORIA = 40
MAXIMO_NOMBRE_PRODUCTO = 60

CONSULTA_CATEGORIA = """
    SELECT c.id_categoria, c.nombre,
           (SELECT COUNT(*) FROM PRODUCTO p WHERE p.id_categoria = c.id_categoria) AS productos
      FROM CATEGORIA c
"""

CONSULTA_PRODUCTO = """
    SELECT p.id_producto, p.nombre, p.precio, p.id_categoria, c.nombre AS categoria
      FROM PRODUCTO p
      JOIN CATEGORIA c ON c.id_categoria = p.id_categoria
"""


# ---------------------------------------------------------------------
# Ayudantes
# ---------------------------------------------------------------------

def formatear_categoria(fila):
    return {
        "id_categoria": entero(fila["id_categoria"]),
        "nombre": fila["nombre"],
        "productos": entero(fila["productos"]),
    }


def formatear_producto(fila):
    return {
        "id_producto": entero(fila["id_producto"]),
        "nombre": fila["nombre"],
        "precio": dinero(fila["precio"]),
        "id_categoria": entero(fila["id_categoria"]),
        "categoria": fila["categoria"],
    }


def buscar_categoria_por_id(id_categoria):
    """Categoría con ese id, o None si no existe."""
    fila = consultar_uno(CONSULTA_CATEGORIA + " WHERE c.id_categoria = :id", {"id": id_categoria})
    return formatear_categoria(fila) if fila else None


def buscar_producto_por_id(id_producto):
    """Producto con ese id, o None si no existe."""
    fila = consultar_uno(CONSULTA_PRODUCTO + " WHERE p.id_producto = :id", {"id": id_producto})
    return formatear_producto(fila) if fila else None


def categoria_no_existe(id_categoria):
    return {"error": f"La categoría {id_categoria} no existe."}, 404


def producto_no_existe(id_producto):
    return {"error": f"El producto {id_producto} no existe."}, 404


def leer_nombre(datos, maximo):
    """CU-03: nombre obligatorio (con strip) y de máximo `maximo` caracteres.

    Devuelve (nombre, None) o (None, "mensaje claro").
    """
    valor = datos.get("nombre")
    if valor is not None and not isinstance(valor, str):
        return None, "El nombre debe ser texto."
    nombre = (valor or "").strip()
    if not nombre:
        return None, "Escribe el nombre."
    if len(nombre) > maximo:
        return None, f"El nombre puede tener máximo {maximo} caracteres."
    return nombre, None


def leer_datos_producto(datos):
    """CU-03: nombre, categoría y precio del producto.

    La categoría debe existir: si no, 400 con mensaje claro (no 404, porque el
    que no existe es un dato del cuerpo, no la dirección de la petición).
    Devuelve (diccionario listo para Oracle, None) o (None, "mensaje claro").
    """
    nombre, error = leer_nombre(datos, MAXIMO_NOMBRE_PRODUCTO)
    if error:
        return None, error
    id_categoria, error = leer_entero(datos, "id_categoria", "la categoría", minimo=1)
    if error:
        return None, error
    # Precio: obligatorio, numérico, de 0 en adelante y máximo 2 decimales
    precio, error = leer_monto(datos, "precio", "el precio")
    if error:
        return None, error
    if buscar_categoria_por_id(id_categoria) is None:
        return None, f"La categoría {id_categoria} no existe."
    return {"nombre": nombre, "id_categoria": id_categoria, "precio": precio}, None


def error_de_oracle(error, id_categoria=None):
    """Traduce el error con errores.py: nombre repetido o registro con movimientos -> 409.

    ORA-02291 solo pasa si borran la categoría justo entre la revisión y el guardado.
    """
    mensaje, codigo = traducir_error_oracle(error)
    if id_categoria is not None and "ORA-02291" in str(error):
        mensaje = f"La categoría {id_categoria} no existe."
    return {"error": mensaje}, codigo


# ---------------------------------------------------------------------
# Rutas de categorías
# ---------------------------------------------------------------------

@bp.get("/categorias")
@rol_requerido(*ROLES)
def lista_categorias():
    """Categorías ordenadas por nombre, con cuántos productos tiene cada una."""
    filas = consultar(CONSULTA_CATEGORIA + " ORDER BY c.nombre")
    return {"categorias": [formatear_categoria(f) for f in filas]}


@bp.post("/categorias")
@rol_requerido(*ROLES)
def crear_categoria():
    """CU-03: alta de categoría. Nombre repetido -> UQ_CATEGORIA_NOMBRE -> 409."""
    nombre, error = leer_nombre(leer_json(), MAXIMO_NOMBRE_CATEGORIA)
    if error:
        return {"error": error}, 400

    try:
        with transaccion() as cursor:
            id_categoria = cursor.var(int)
            cursor.execute(
                """INSERT INTO CATEGORIA (nombre) VALUES (:nombre)
                   RETURNING id_categoria INTO :id_categoria""",
                {"nombre": nombre, "id_categoria": id_categoria},
            )
    except oracledb.DatabaseError as e:
        return error_de_oracle(e)

    return {"categoria": buscar_categoria_por_id(id_categoria.getvalue()[0])}, 201


@bp.put("/categorias/<int:id_categoria>")
@rol_requerido(*ROLES)
def editar_categoria(id_categoria):
    """CU-03: cambia el nombre. Nombre repetido -> 409."""
    nombre, error = leer_nombre(leer_json(), MAXIMO_NOMBRE_CATEGORIA)
    if error:
        return {"error": error}, 400

    try:
        with transaccion() as cursor:
            cursor.execute(
                "UPDATE CATEGORIA SET nombre = :nombre WHERE id_categoria = :id",
                {"nombre": nombre, "id": id_categoria},
            )
            cambiados = cursor.rowcount
    except oracledb.DatabaseError as e:
        return error_de_oracle(e)

    if cambiados == 0:
        return categoria_no_existe(id_categoria)
    return {"categoria": buscar_categoria_por_id(id_categoria)}


@bp.delete("/categorias/<int:id_categoria>")
@rol_requerido(*ROLES)
def eliminar_categoria(id_categoria):
    """CU-03: elimina solo si no tiene productos.

    RN-21: no se revisa aquí con consultas; si tiene productos, FK_PRODUCTO_CATEGORIA
    lanza ORA-02292 -> 409.
    """
    try:
        with transaccion() as cursor:
            cursor.execute("DELETE FROM CATEGORIA WHERE id_categoria = :id", {"id": id_categoria})
            borrados = cursor.rowcount
    except oracledb.DatabaseError as e:
        return error_de_oracle(e)

    if borrados == 0:
        return categoria_no_existe(id_categoria)
    return {"mensaje": f"Categoría {id_categoria} eliminada."}


# ---------------------------------------------------------------------
# Rutas de productos
# ---------------------------------------------------------------------

@bp.get("/productos")
@rol_requerido(*ROLES)
def lista_productos():
    """Productos ordenados por nombre. Con ?categoria=<id>, solo los de esa categoría."""
    texto = request.args.get("categoria")
    if texto is None:
        filas = consultar(CONSULTA_PRODUCTO + " ORDER BY p.nombre")
        return {"productos": [formatear_producto(f) for f in filas]}

    id_categoria, error = leer_entero({"categoria": texto}, "categoria", "la categoría", minimo=1)
    if error:
        return {"error": error}, 400
    if buscar_categoria_por_id(id_categoria) is None:
        return categoria_no_existe(id_categoria)
    filas = consultar(CONSULTA_PRODUCTO + " WHERE p.id_categoria = :id ORDER BY p.nombre",
                      {"id": id_categoria})
    return {"productos": [formatear_producto(f) for f in filas]}


@bp.get("/productos/<int:id_producto>")
@rol_requerido(*ROLES)
def ver_producto(id_producto):
    producto = buscar_producto_por_id(id_producto)
    if producto is None:
        return producto_no_existe(id_producto)
    return {"producto": producto}


@bp.post("/productos")
@rol_requerido(*ROLES)
def crear_producto():
    """CU-03: alta con nombre, categoría y precio. Nombre repetido -> 409."""
    producto, error = leer_datos_producto(leer_json())
    if error:
        return {"error": error}, 400

    try:
        with transaccion() as cursor:
            id_producto = cursor.var(int)
            cursor.execute(
                """INSERT INTO PRODUCTO (id_categoria, nombre, precio)
                   VALUES (:id_categoria, :nombre, :precio)
                   RETURNING id_producto INTO :id_producto""",
                {**producto, "id_producto": id_producto},
            )
    except oracledb.DatabaseError as e:
        return error_de_oracle(e, producto["id_categoria"])

    return {"producto": buscar_producto_por_id(id_producto.getvalue()[0])}, 201


@bp.put("/productos/<int:id_producto>")
@rol_requerido(*ROLES)
def editar_producto(id_producto):
    """CU-03: edita nombre, categoría y precio.

    RN-07: el precio nuevo solo se usa en las ventas que se cobren después;
    las anteriores conservan el suyo en DETALLE_VENTA.
    """
    producto, error = leer_datos_producto(leer_json())
    if error:
        return {"error": error}, 400

    try:
        with transaccion() as cursor:
            cursor.execute(
                """UPDATE PRODUCTO
                      SET nombre = :nombre, id_categoria = :id_categoria, precio = :precio
                    WHERE id_producto = :id_producto""",
                {**producto, "id_producto": id_producto},
            )
            cambiados = cursor.rowcount
    except oracledb.DatabaseError as e:
        return error_de_oracle(e, producto["id_categoria"])

    if cambiados == 0:
        return producto_no_existe(id_producto)
    return {"producto": buscar_producto_por_id(id_producto)}


@bp.delete("/productos/<int:id_producto>")
@rol_requerido(*ROLES)
def eliminar_producto(id_producto):
    """CU-03: elimina solo si no tiene movimientos.

    RN-21: no se revisa aquí con consultas; si tiene ventas, producción o conteos,
    las llaves foráneas lanzan ORA-02292 -> 409.
    """
    try:
        with transaccion() as cursor:
            cursor.execute("DELETE FROM PRODUCTO WHERE id_producto = :id", {"id": id_producto})
            borrados = cursor.rowcount
    except oracledb.DatabaseError as e:
        return error_de_oracle(e)

    if borrados == 0:
        return producto_no_existe(id_producto)
    return {"mensaje": f"Producto {id_producto} eliminado."}
