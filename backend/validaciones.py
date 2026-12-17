"""Validaciones y formato de datos que comparten todos los módulos.

Archivo compartido: lo cambia Martin. Los módulos lo usan en lugar de repetir
validaciones.

Leer datos de la petición
    datos = leer_json()                       # siempre un diccionario
    precio, error = leer_monto(datos, "precio", "el precio")
    if error:
        return {"error": error}, 400

Cada función leer_* devuelve (valor, None) si el dato es válido o
(None, "mensaje claro") si no lo es. El nombre se pasa con su artículo
("el precio", "la cantidad", "las piezas") para que el mensaje concuerde:
"La cantidad no puede ser negativa", "Las piezas deben ser un número entero".

Periodo de un reporte (?desde=2026-10-05&hasta=2026-10-06)
    periodo, error = leer_periodo()
    if error:
        return {"error": error}, 400
    ... WHERE fecha >= :desde AND fecha < :fin
        {"desde": periodo["desde"], "fin": periodo["fin"]}

Dar formato a la respuesta JSON
    dinero(Decimal("600"))      -> "600.00"   (texto con 2 decimales)
    cantidad(Decimal("22.6"))   -> "22.600"   (texto con 3 decimales)
    entero(Decimal("7"))        -> 7          (folios y piezas)
"""
from datetime import date, timedelta
from decimal import Decimal, InvalidOperation

from flask import request

# Límites de los tipos de Oracle (docs/base.md, diccionario de datos)
MAXIMO_DINERO = Decimal("99999999.99")      # NUMBER(10,2): 8 enteros y 2 decimales
MAXIMO_CANTIDAD = Decimal("9999999.999")    # NUMBER(10,3): 7 enteros y 3 decimales
MAXIMO_PIEZAS = 999999                      # NUMBER(6)


# ---------------------------------------------------------------------
# Cuerpo de la petición
# ---------------------------------------------------------------------

def leer_json():
    """Cuerpo JSON de la petición si es un objeto {...}; si no, {}.

    Así un cuerpo vacío, una lista [1] o un texto "abc" no rompen datos.get()
    y la ruta responde 400 con su mensaje de "falta el dato", nunca 500.
    """
    datos = request.get_json(silent=True)
    return datos if isinstance(datos, dict) else {}


# ---------------------------------------------------------------------
# Concordancia de los mensajes (el/la, singular/plural)
# ---------------------------------------------------------------------

def _palabras(nombre):
    """Palabras que cambian según el artículo de nombre."""
    articulo = nombre.split(" ", 1)[0].lower()
    plural = articulo in ("los", "las")
    femenino = articulo in ("la", "las")
    terminacion = ("a" if femenino else "o") + ("s" if plural else "")
    return {
        "nombre": nombre[0].upper() + nombre[1:],   # "El precio", "La cantidad"
        "debe": "deben" if plural else "debe",
        "puede": "pueden" if plural else "puede",
        "un_numero": "números" if plural else "un número",
        "un_entero": "números enteros" if plural else "un número entero",
        "negativo": "negativ" + terminacion,        # negativo, negativa, negativos...
        "mayor": "mayores" if plural else "mayor",
    }


def _texto_crudo(datos, campo, nombre):
    """Primer filtro común: que el dato exista y sea número o texto.

    Devuelve (texto, None) o (None, mensaje).
    """
    valor = datos.get(campo)
    if valor is None or (isinstance(valor, str) and not valor.strip()):
        return None, f"Escribe {nombre}."
    p = _palabras(nombre)
    # bool es un tipo de int en Python: True no debe contar como 1
    if isinstance(valor, bool) or not isinstance(valor, (int, float, str)):
        return None, f"{p['nombre']} {p['debe']} ser {p['un_numero']}."
    # str() evita los decimales de más que trae un float (0.1 -> "0.1")
    return str(valor).strip(), None


def _leer_decimal(datos, campo, nombre, decimales, maximo, permite_cero):
    """Lee un número con decimales fijos: base de leer_monto y leer_cantidad."""
    texto, error = _texto_crudo(datos, campo, nombre)
    if error:
        return None, error
    p = _palabras(nombre)

    try:
        numero = Decimal(texto)
    except InvalidOperation:
        return None, f"{p['nombre']} {p['debe']} ser {p['un_numero']}."
    if not numero.is_finite():                       # NaN o infinito
        return None, f"{p['nombre']} {p['debe']} ser {p['un_numero']}."
    if numero < 0:
        return None, f"{p['nombre']} no {p['puede']} ser {p['negativo']}."
    if numero == 0 and not permite_cero:
        return None, f"{p['nombre']} {p['debe']} ser {p['mayor']} que 0."
    if numero > maximo:
        return None, f"{p['nombre']} no {p['puede']} ser {p['mayor']} que {maximo:,}."

    # Se compara con el número redondeado: si cambia, traía decimales de más
    redondeado = numero.quantize(Decimal(1).scaleb(-decimales))
    if numero != redondeado:
        return None, f"{p['nombre']} {p['puede']} tener máximo {decimales} decimales."
    return redondeado, None


# ---------------------------------------------------------------------
# Lectura y validación de datos
# ---------------------------------------------------------------------

def leer_monto(datos, campo, nombre):
    """Dinero: obligatorio, de 0 en adelante, máximo 2 decimales y cabe en NUMBER(10,2).

    Ejemplo: leer_monto(datos, "fondo_inicial", "el fondo inicial")
    """
    return _leer_decimal(datos, campo, nombre, 2, MAXIMO_DINERO, permite_cero=True)


def leer_cantidad(datos, campo, nombre):
    """Cantidad de insumo: obligatoria, mayor que 0, máximo 3 decimales y cabe en NUMBER(10,3).

    Ejemplo: leer_cantidad(datos, "cantidad", "la cantidad")
    """
    return _leer_decimal(datos, campo, nombre, 3, MAXIMO_CANTIDAD, permite_cero=False)


def leer_entero(datos, campo, nombre, minimo=0):
    """Piezas: obligatorio, entero, de minimo en adelante (0 o 1) y cabe en NUMBER(6).

    Rechaza booleanos y números con decimales (12.5). Acepta 12 o "12".
    Ejemplos: leer_entero(datos, "piezas", "las piezas", minimo=1)
              leer_entero(datos, "sobrante", "el sobrante", minimo=0)
    """
    texto, error = _texto_crudo(datos, campo, nombre)
    if error:
        return None, error
    p = _palabras(nombre)

    try:
        numero = Decimal(texto)
    except InvalidOperation:
        return None, f"{p['nombre']} {p['debe']} ser {p['un_entero']}."
    if not numero.is_finite() or numero != numero.to_integral_value():
        return None, f"{p['nombre']} {p['debe']} ser {p['un_entero']}."

    # Se compara todavía como Decimal: convertir a int un número como 1e999999
    # crearía un entero gigante y tardaría; así se rechaza de inmediato.
    if numero < 0 and minimo == 0:
        return None, f"{p['nombre']} no {p['puede']} ser {p['negativo']}."
    if numero < minimo:
        return None, f"{p['nombre']} {p['debe']} ser {p['mayor']} que {minimo - 1}."
    if numero > MAXIMO_PIEZAS:
        return None, f"{p['nombre']} no {p['puede']} ser {p['mayor']} que {MAXIMO_PIEZAS:,}."
    return int(numero), None


def leer_periodo():
    """Periodo de un reporte desde la dirección: ?desde=AAAA-MM-DD&hasta=AAAA-MM-DD.

    Las dos fechas son obligatorias y válidas, y desde no puede ser mayor que hasta.
    Devuelve ({"desde": date, "hasta": date, "fin": date}, None) o (None, mensaje).

    "fin" es el día siguiente a hasta: se filtra con fecha >= desde AND fecha < fin,
    así el último día cuenta completo aunque la columna tenga hora (20:00).
    """
    fechas = {}
    for campo, nombre in (("desde", "la fecha inicial"), ("hasta", "la fecha final")):
        texto = (request.args.get(campo) or "").strip()
        if not texto:
            return None, f"Escribe {nombre}."
        try:
            # fromisoformat acepta otras formas (20261005); se exige AAAA-MM-DD
            if len(texto) != 10:
                raise ValueError
            fechas[campo] = date.fromisoformat(texto)
        except ValueError:
            return None, f"{nombre[0].upper()}{nombre[1:]} no es válida. Usa el formato AAAA-MM-DD."
    if fechas["desde"] > fechas["hasta"]:
        return None, "La fecha inicial no puede ser mayor que la final."
    fechas["fin"] = fechas["hasta"] + timedelta(days=1)
    return fechas, None


# ---------------------------------------------------------------------
# Formato para la respuesta JSON
# ---------------------------------------------------------------------

def dinero(valor):
    """Dinero como texto con 2 decimales: Decimal("600") -> "600.00". None sigue None."""
    if valor is None:
        return None
    return f"{Decimal(valor):.2f}"


def cantidad(valor):
    """Cantidad de insumo como texto con 3 decimales: 22.6 -> "22.600". None sigue None."""
    if valor is None:
        return None
    return f"{Decimal(valor):.3f}"


def entero(valor):
    """Folios y piezas como número entero: Decimal("7") -> 7. None sigue None."""
    return None if valor is None else int(valor)
