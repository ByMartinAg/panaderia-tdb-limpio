"""Reportes de caja: corte, cancelaciones y encargos pendientes.

Casos de uso: CU-16. Dueño: Martin (solo el dueño modifica este archivo).
Roles con acceso: administrador.

Rutas:
  GET /api/reportes-caja/cortes?desde=&hasta=           turnos cerrados en el periodo (V_CORTE_CAJA)
  GET /api/reportes-caja/cancelaciones?desde=&hasta=    ventas y encargos cancelados (V_CANCELACIONES)
  GET /api/reportes-caja/encargos-pendientes            pendientes por fecha de entrega (V_ENCARGOS_PENDIENTES)

Los cálculos viven en las vistas de db/03_reportes.sql; aquí solo se filtra por
periodo (leer_periodo: el último día cuenta completo) y se da formato.
Sin datos se responde una lista vacía con 200.
"""
from flask import Blueprint

from auth import rol_requerido
from db import consultar
from validaciones import dinero, entero, leer_periodo

from .encargos import consultar_pendientes
from .turnos import CONSULTA_CORTE, formatear_corte

bp = Blueprint("reportes_caja", __name__, url_prefix="/api/reportes-caja")

ROLES = ("administrador",)


@bp.get("/cortes")
@rol_requerido(*ROLES)
def cortes():
    """Corte de caja por turno (RN-04), de los turnos cerrados en el periodo,
    por fecha de cierre. El detalle de cada uno está en /api/turnos/<id>/corte."""
    periodo, error = leer_periodo()
    if error:
        return {"error": error}, 400
    filas = consultar(
        CONSULTA_CORTE + """
         WHERE fecha_cierre >= :desde
           AND fecha_cierre < :fin
         ORDER BY fecha_cierre, id_turno""",
        {"desde": periodo["desde"], "fin": periodo["fin"]},
    )
    return {"desde": periodo["desde"], "hasta": periodo["hasta"],
            "cortes": [formatear_corte(f) for f in filas]}


@bp.get("/cancelaciones")
@rol_requerido(*ROLES)
def cancelaciones():
    """Ventas y encargos cancelados en el periodo, por fecha de la venta.

    No se devuelve un total: un encargo cancelado con el turno abierto sale en
    dos filas (la venta y el encargo) y se sumaría doble (RN-20).
    venta_cancelada dice si la venta quedó cancelada: un encargo cancelado con
    el turno ya cerrado conserva su venta.
    """
    periodo, error = leer_periodo()
    if error:
        return {"error": error}, 400
    filas = consultar(
        """SELECT c.tipo, c.folio, c.id_venta, c.id_encargo, c.id_turno, c.fecha_venta,
                  c.total, c.cobro, c.cancelo, v.estado AS estado_venta
             FROM V_CANCELACIONES c
             JOIN VENTA v ON v.id_venta = c.id_venta
            WHERE c.fecha_venta >= :desde
              AND c.fecha_venta < :fin
            ORDER BY c.fecha_venta, c.tipo DESC""",
        {"desde": periodo["desde"], "fin": periodo["fin"]},
    )
    lista = [
        {
            "tipo": f["tipo"],
            "folio": entero(f["folio"]),
            "id_venta": entero(f["id_venta"]),
            "id_encargo": entero(f["id_encargo"]),
            "id_turno": entero(f["id_turno"]),
            "fecha_venta": f["fecha_venta"],
            "total": dinero(f["total"]),
            "cobro": f["cobro"],
            "cancelo": f["cancelo"],
            "venta_cancelada": f["estado_venta"] == "cancelada",
        }
        for f in filas
    ]
    return {"desde": periodo["desde"], "hasta": periodo["hasta"], "cancelaciones": lista}


@bp.get("/encargos-pendientes")
@rol_requerido(*ROLES)
def encargos_pendientes():
    """Encargos sin entregar ordenados por fecha de entrega. Sin periodo."""
    return {"encargos": consultar_pendientes()}
