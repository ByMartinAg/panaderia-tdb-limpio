"""Reportes de administración: ventas por periodo, más vendidos, cotejo de pan e inventario.

Casos de uso: CU-16. Dueño: Fernando (solo el dueño modifica este archivo).
Roles con acceso: administrador.

Rutas:
  GET /api/reportes-admin/ventas?desde=&hasta=         ventas por día y totales (V_VENTAS_POR_DIA)
  GET /api/reportes-admin/mas-vendidos?desde=&hasta=   ranking por piezas (V_VENTAS_POR_PRODUCTO)
  GET /api/reportes-admin/cotejo?desde=&hasta=         cotejo de pan por día y producto (V_COTEJO_PAN)
  GET /api/reportes-admin/inventario?desde=&hasta=     compras, consumo y ajustes del periodo, y
                                                       existencia actual (V_INVENTARIO_INSUMOS)

Los cálculos viven en las vistas de db/03_reportes.sql; aquí solo se filtra por
periodo (leer_periodo: el último día cuenta completo) y se da formato.
Con un solo día la pantalla manda desde = hasta. Sin datos se responde una
lista vacía con 200 (la pantalla muestra el mensaje).
"""
from decimal import Decimal

from flask import Blueprint

from auth import rol_requerido
from db import consultar
from validaciones import cantidad, dinero, entero, leer_periodo

bp = Blueprint("reportes_admin", __name__, url_prefix="/api/reportes-admin")

ROLES = ("administrador",)


def _dia(valor):
    """Día de la vista (TRUNC, llega como datetime a medianoche) como AAAA-MM-DD."""
    return valor.date().isoformat() if hasattr(valor, "date") else valor.isoformat()


@bp.get("/ventas")
@rol_requerido(*ROLES)
def ventas():
    """Ventas completadas por día (RN-09 en la vista), separadas en mostrador y
    encargos, con los totales del periodo. Una venta es de encargo si alguna
    fila de ENCARGO la apunta (RN-20)."""
    periodo, error = leer_periodo()
    if error:
        return {"error": error}, 400
    filas = consultar(
        """SELECT dia, num_ventas, total, num_mostrador, total_mostrador,
                  num_encargos, total_encargos
             FROM V_VENTAS_POR_DIA
            WHERE dia >= :desde
              AND dia < :fin
            ORDER BY dia""",
        {"desde": periodo["desde"], "fin": periodo["fin"]},
    )

    # Los totales se suman con Decimal (no con float) para no perder centavos
    campos_numero = ("num_ventas", "num_mostrador", "num_encargos")
    campos_dinero = ("total", "total_mostrador", "total_encargos")
    suma = {campo: Decimal(0) for campo in campos_numero + campos_dinero}
    dias = []
    for f in filas:
        for campo in suma:
            suma[campo] += f[campo]
        dias.append({
            "dia": _dia(f["dia"]),
            **{campo: entero(f[campo]) for campo in campos_numero},
            **{campo: dinero(f[campo]) for campo in campos_dinero},
        })

    totales = {
        **{campo: entero(suma[campo]) for campo in campos_numero},
        **{campo: dinero(suma[campo]) for campo in campos_dinero},
    }
    return {"desde": periodo["desde"], "hasta": periodo["hasta"],
            "dias": dias, "totales": totales}


@bp.get("/mas-vendidos")
@rol_requerido(*ROLES)
def mas_vendidos():
    """Ranking de productos por piezas vendidas en el periodo (ventas
    completadas), de más a menos; si empatan, por nombre."""
    periodo, error = leer_periodo()
    if error:
        return {"error": error}, 400
    filas = consultar(
        """SELECT id_producto, producto, categoria,
                  SUM(piezas) AS piezas, SUM(importe) AS importe
             FROM V_VENTAS_POR_PRODUCTO
            WHERE dia >= :desde
              AND dia < :fin
            GROUP BY id_producto, producto, categoria
            ORDER BY piezas DESC, producto""",
        {"desde": periodo["desde"], "fin": periodo["fin"]},
    )
    productos = [
        {
            "id_producto": entero(f["id_producto"]),
            "producto": f["producto"],
            "categoria": f["categoria"],
            "piezas": entero(f["piezas"]),
            "importe": dinero(f["importe"]),
        }
        for f in filas
    ]
    return {"desde": periodo["desde"], "hasta": periodo["hasta"], "productos": productos}


@bp.get("/cotejo")
@rol_requerido(*ROLES)
def cotejo():
    """Cotejo de pan por día y producto (sección 8), sin producción ni ventas
    de encargos (RN-15). Las ventas sin producción no se bloquean y salen aquí
    como diferencia (RN-22).

    falta_pan: diferencia > 0 (el sobrante contado es menor que el esperado).
    sin_conteo: ese día aún no hay conteo de cierre; contado y diferencia van en null.
    """
    periodo, error = leer_periodo()
    if error:
        return {"error": error}, 400
    filas = consultar(
        """SELECT dia, id_producto, producto, producido, vendido,
                  sobrante_esperado, sobrante_contado, diferencia
             FROM V_COTEJO_PAN
            WHERE dia >= :desde
              AND dia < :fin
            ORDER BY dia, producto""",
        {"desde": periodo["desde"], "fin": periodo["fin"]},
    )
    lista = [
        {
            "dia": _dia(f["dia"]),
            "id_producto": entero(f["id_producto"]),
            "producto": f["producto"],
            "producido": entero(f["producido"]),
            "vendido": entero(f["vendido"]),
            "sobrante_esperado": entero(f["sobrante_esperado"]),
            "sobrante_contado": entero(f["sobrante_contado"]),
            "diferencia": entero(f["diferencia"]),
            "falta_pan": f["diferencia"] is not None and f["diferencia"] > 0,
            "sin_conteo": f["sobrante_contado"] is None,
        }
        for f in filas
    ]
    return {"desde": periodo["desde"], "hasta": periodo["hasta"], "cotejo": lista}


@bp.get("/inventario")
@rol_requerido(*ROLES)
def inventario():
    """Compras, ajustes y consumo del periodo por insumo, ordenados por nombre.
    La existencia y "cuadra" son de siempre, no del periodo (V_INVENTARIO_INSUMOS).

    El consumo incluye la producción de encargos. Cada tabla se suma por separado
    antes de unirla, para que las cantidades no se multipliquen.
    """
    periodo, error = leer_periodo()
    if error:
        return {"error": error}, 400
    filas = consultar(
        """SELECT v.id_insumo, v.nombre, v.unidad, v.existencia,
                  NVL(m.compras, 0) AS compras,
                  NVL(m.ajustes, 0) AS ajustes,
                  NVL(u.consumo, 0) AS consumo,
                  v.existencia_calculada, v.diferencia, v.cuadra
             FROM V_INVENTARIO_INSUMOS v
             LEFT JOIN (SELECT id_insumo,
                               SUM(CASE WHEN tipo = 'compra' THEN cantidad ELSE 0 END) AS compras,
                               SUM(CASE WHEN tipo = 'ajuste' THEN cantidad ELSE 0 END) AS ajustes
                          FROM MOVIMIENTO_INSUMO
                         WHERE fecha >= :desde
                           AND fecha < :fin
                         GROUP BY id_insumo) m
                    ON m.id_insumo = v.id_insumo
             LEFT JOIN (SELECT pi.id_insumo, SUM(pi.cantidad) AS consumo
                          FROM PRODUCCION_INSUMO pi
                          JOIN PRODUCCION p ON p.id_produccion = pi.id_produccion
                         WHERE p.fecha >= :desde
                           AND p.fecha < :fin
                         GROUP BY pi.id_insumo) u
                    ON u.id_insumo = v.id_insumo
            ORDER BY v.nombre""",
        {"desde": periodo["desde"], "fin": periodo["fin"]},
    )
    insumos = [
        {
            "id_insumo": entero(f["id_insumo"]),
            "nombre": f["nombre"],
            "unidad": f["unidad"],
            "existencia": cantidad(f["existencia"]),
            "compras": cantidad(f["compras"]),
            "ajustes": cantidad(f["ajustes"]),
            "consumo": cantidad(f["consumo"]),
            "existencia_calculada": cantidad(f["existencia_calculada"]),
            "diferencia": cantidad(f["diferencia"]),
            # La vista dice 'Sí' o 'No'; la pantalla recibe verdadero o falso
            "cuadra": f["cuadra"] == "Sí",
        }
        for f in filas
    ]
    return {"desde": periodo["desde"], "hasta": periodo["hasta"], "insumos": insumos}
