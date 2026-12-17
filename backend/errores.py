"""Convierte los errores de Oracle en mensajes claros para la pantalla.

* ORA-20000 a ORA-20999: los lanzan los triggers y procedimientos de
  db/01_esquema.sql y ya traen un mensaje escrito para el usuario.
* ORA-00001 (valor repetido) y ORA-02290 (CHECK): se busca el nombre de la
  restricción en MENSAJES_RESTRICCION.
* ORA-02292: se intentó borrar algo que tiene registros relacionados (RN-21).
"""
import logging
import re

registro = logging.getLogger(__name__)

# Nombre de la restricción o índice -> mensaje para el usuario
MENSAJES_RESTRICCION = {
    # Valores únicos
    "UX_TURNO_ABIERTO": "Ya hay un turno de caja abierto. Ciérralo antes de abrir otro.",
    "UQ_CATEGORIA_NOMBRE": "Ya existe una categoría con ese nombre.",
    "UQ_PRODUCTO_NOMBRE": "Ya existe un producto con ese nombre.",
    "UQ_EMPLEADO_USUARIO": "Ese usuario ya está registrado. Elige otro.",
    "UQ_INSUMO_NOMBRE": "Ya existe un insumo con ese nombre.",
    "UQ_ENCARGO_VENTA": "Esa venta ya paga otro encargo.",
    "UQ_CONTEO_FECHA_PRODUCTO": "El conteo de cierre de ese día ya se registró.",
    "PK_DETALLE_VENTA": "Un producto aparece dos veces en la venta.",
    "PK_PRODUCCION_INSUMO": "Un insumo aparece dos veces en la producción.",
    # CHECK
    "CK_PRODUCTO_PRECIO": "El precio no puede ser negativo.",
    "CK_EMPLEADO_ROL": "El rol debe ser administrador, cajero o panadero.",
    "CK_EMPLEADO_USUARIO": "El usuario debe ir en minúsculas.",
    "CK_TURNO_FONDO_INICIAL": "El fondo inicial no puede ser negativo.",
    "CK_TURNO_FONDO_FINAL": "El fondo final no puede ser negativo.",
    "CK_TURNO_CIERRE": "Para cerrar el turno se necesita el fondo final.",
    "CK_VENTA_TOTAL": "El total de la venta debe ser mayor que cero.",
    "CK_VENTA_ESTADO": "El estado de la venta no es válido.",
    "CK_VENTA_CANCELACION": "Para cancelar la venta se necesita el administrador que la cancela.",
    "CK_DETALLE_CANTIDAD": "La cantidad de cada producto debe ser mayor que cero.",
    "CK_DETALLE_PRECIO": "El precio de un producto no puede ser negativo.",
    "CK_ENCARGO_ESTADO": "El estado del encargo no es válido.",
    "CK_ENCARGO_ENTREGA": "Para entregar el encargo se necesita el empleado que lo entrega.",
    "CK_ENCARGO_CANCELACION": "Para cancelar el encargo se necesita el administrador que lo cancela.",
    "CK_INSUMO_UNIDAD": "La unidad debe ser kg, g, l, ml o pz.",
    "CK_INSUMO_EXISTENCIA": "La existencia de un insumo no puede quedar negativa.",
    "CK_MOVIMIENTO_TIPO": "El movimiento debe ser compra o ajuste.",
    "CK_MOVIMIENTO_CANTIDAD": "La cantidad debe ser mayor que cero.",
    "CK_MOVIMIENTO_MOTIVO": "El ajuste necesita un motivo.",
    "CK_PRODUCCION_PIEZAS": "Las piezas deben ser mayores que cero.",
    "CK_PRODUCCION_INSUMO_CANTIDAD": "La cantidad de cada insumo debe ser mayor que cero.",
    "CK_CONTEO_SOBRANTE": "El sobrante no puede ser negativo.",
    "CK_CONTEO_FECHA": "La fecha del conteo no debe llevar hora.",
}

# Errores de conexión: Oracle apagado, datos de .env incorrectos, etc.
CODIGOS_CONEXION = ("ORA-01017", "ORA-12541", "ORA-12514", "ORA-12505", "ORA-28000")


def _nombre_restriccion(mensaje):
    """Saca el nombre de la restricción de un texto como '(PANADERIA.UQ_X)'."""
    encontrado = re.search(r"\(\s*\w+\.(\w+)\s*\)", mensaje)
    return encontrado.group(1).upper() if encontrado else None


def traducir_error_oracle(error):
    """Recibe un oracledb.DatabaseError y devuelve (mensaje, codigo_http)."""
    detalle = error.args[0] if error.args else None
    codigo = getattr(detalle, "full_code", "") or ""
    numero = getattr(detalle, "code", 0) or 0
    mensaje = getattr(detalle, "message", str(error)) or str(error)

    # Errores propios de los triggers y procedimientos (RAISE_APPLICATION_ERROR)
    if codigo.startswith("ORA-") and 20000 <= numero <= 20999:
        primera_linea = mensaje.splitlines()[0]
        texto = re.sub(r"^ORA-\d{5}:\s*", "", primera_linea)
        return texto, 400

    if codigo == "ORA-00001":
        nombre = _nombre_restriccion(mensaje)
        return MENSAJES_RESTRICCION.get(nombre, "Ese dato ya está registrado."), 409

    if codigo == "ORA-02290":
        nombre = _nombre_restriccion(mensaje)
        return MENSAJES_RESTRICCION.get(nombre, "Un dato no cumple las reglas del sistema."), 400

    if codigo == "ORA-02292":
        return ("No se puede eliminar porque ya tiene operaciones registradas "
                "(ventas, movimientos u otros registros relacionados)."), 409

    if codigo == "ORA-02291":
        return "Uno de los datos relacionados no existe.", 400

    if codigo == "ORA-01400":
        return "Falta un dato obligatorio.", 400

    if codigo == "ORA-12899":
        return "Uno de los textos es demasiado largo.", 400

    if codigo in CODIGOS_CONEXION or codigo.startswith("DPY-6"):
        registro.error("Sin conexión con Oracle: %s", mensaje)
        return ("No se pudo conectar con la base de datos. Revisa que Oracle esté "
                "encendido y los datos de backend/.env."), 503

    registro.error("Error de Oracle no previsto: %s", mensaje, exc_info=error)
    return "Ocurrió un error en la base de datos. Intenta de nuevo.", 500
