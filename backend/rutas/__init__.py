"""Un blueprint por módulo. app.py registra todos los de BLUEPRINTS.

Cada archivo pertenece a un solo dueño. Para agregar rutas a un
módulo se edita SOLO su archivo; este no necesita cambios.
"""
from .turnos import bp as turnos
from .ventas import bp as ventas
from .encargos import bp as encargos
from .reportes_caja import bp as reportes_caja
from .empleados import bp as empleados
from .catalogo import bp as catalogo
from .insumos import bp as insumos
from .produccion import bp as produccion
from .conteo import bp as conteo
from .reportes_admin import bp as reportes_admin

BLUEPRINTS = [
    turnos,
    ventas,
    encargos,
    reportes_caja,
    empleados,
    catalogo,
    insumos,
    produccion,
    conteo,
    reportes_admin,
]
