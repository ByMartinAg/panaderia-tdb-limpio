-- =====================================================================
-- 03_reportes.sql
-- Crea las 7 vistas de reportes (docs/base.md, secciones 8 y 10) y
-- muestra consultas de ejemplo con los resultados esperados.
--
-- Conectado como: PANADERIA, a FREEPDB1. Ejecutar con F5 (como script),
-- después de 01_esquema.sql y 02_datos_prueba.sql.
--
-- Criterios comunes:
--   * Solo cuentan las ventas con estado 'completada' (RN-09).
--   * Una venta es "de encargo" si alguna fila de ENCARGO la apunta,
--     aunque ese encargo se haya cancelado con el turno cerrado (RN-20).
--   * Las vistas traen el día (o la fecha) para que la aplicación filtre
--     por día o periodo con WHERE ... BETWEEN.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Candado: este script solo corre conectado como PANADERIA.
-- WHENEVER SQLERROR detiene el script en el primer error y deshace lo
-- pendiente, en lugar de seguir con lo demás. El bloque revisa el usuario
-- antes de cambiar cualquier cosa (por ejemplo, para no borrar tablas de
-- SYSTEM si se abrió la conexión equivocada).
-- ---------------------------------------------------------------------
WHENEVER SQLERROR EXIT SQL.SQLCODE ROLLBACK

BEGIN
  IF USER <> 'PANADERIA' THEN
    RAISE_APPLICATION_ERROR(-20000,
      'Estás conectado como ' || USER || '. Este script debe ejecutarse conectado ' ||
      'como PANADERIA (servicio FREEPDB1). Cambia de conexión y vuelve a ejecutarlo.');
  END IF;
END;
/


-- ---------------------------------------------------------------------
-- 1. Corte de caja por turno (RN-04)
--    Esperado = fondo inicial + total de ventas completadas
--    Diferencia = fondo final - esperado (vacía si el turno sigue abierto)
-- ---------------------------------------------------------------------
CREATE OR REPLACE VIEW V_CORTE_CAJA AS
SELECT t.id_turno,
       t.id_empleado,
       e.nombre || ' ' || e.ap_paterno || NVL2(e.ap_materno, ' ' || e.ap_materno, NULL) AS cajero,
       t.fecha_apertura,
       t.fecha_cierre,
       CASE WHEN t.fecha_cierre IS NULL THEN 'abierto' ELSE 'cerrado' END AS estado,
       t.fondo_inicial,
       NVL(v.num_completadas, 0)   AS num_ventas,
       NVL(v.total_completadas, 0) AS total_ventas,
       NVL(v.num_canceladas, 0)    AS num_canceladas,
       NVL(v.total_canceladas, 0)  AS total_canceladas,
       t.fondo_inicial + NVL(v.total_completadas, 0) AS efectivo_esperado,
       t.fondo_final,
       t.fondo_final - (t.fondo_inicial + NVL(v.total_completadas, 0)) AS diferencia
  FROM TURNO_CAJA t
  JOIN EMPLEADO e ON e.id_empleado = t.id_empleado
  LEFT JOIN (SELECT id_turno,
                    SUM(CASE WHEN estado = 'completada' THEN 1 ELSE 0 END)     AS num_completadas,
                    SUM(CASE WHEN estado = 'completada' THEN total ELSE 0 END) AS total_completadas,
                    SUM(CASE WHEN estado = 'cancelada'  THEN 1 ELSE 0 END)     AS num_canceladas,
                    SUM(CASE WHEN estado = 'cancelada'  THEN total ELSE 0 END) AS total_canceladas
               FROM VENTA
              GROUP BY id_turno) v
         ON v.id_turno = t.id_turno;

-- ---------------------------------------------------------------------
-- 2. Ventas por día, separadas en mostrador y encargos
-- ---------------------------------------------------------------------
CREATE OR REPLACE VIEW V_VENTAS_POR_DIA AS
SELECT TRUNC(v.fecha_venta) AS dia,
       COUNT(*)             AS num_ventas,
       SUM(v.total)         AS total,
       SUM(CASE WHEN en.id_encargo IS NULL THEN 1 ELSE 0 END)           AS num_mostrador,
       SUM(CASE WHEN en.id_encargo IS NULL THEN v.total ELSE 0 END)     AS total_mostrador,
       SUM(CASE WHEN en.id_encargo IS NOT NULL THEN 1 ELSE 0 END)       AS num_encargos,
       SUM(CASE WHEN en.id_encargo IS NOT NULL THEN v.total ELSE 0 END) AS total_encargos
  FROM VENTA v
  LEFT JOIN ENCARGO en ON en.id_venta = v.id_venta
 WHERE v.estado = 'completada'
 GROUP BY TRUNC(v.fecha_venta);

-- ---------------------------------------------------------------------
-- 3. Piezas vendidas por producto y día (para el ranking de más vendidos)
-- ---------------------------------------------------------------------
CREATE OR REPLACE VIEW V_VENTAS_POR_PRODUCTO AS
SELECT TRUNC(v.fecha_venta)                 AS dia,
       p.id_producto,
       p.nombre                             AS producto,
       c.nombre                             AS categoria,
       SUM(d.cantidad)                      AS piezas,
       SUM(d.cantidad * d.precio_unitario)  AS importe
  FROM DETALLE_VENTA d
  JOIN VENTA v     ON v.id_venta = d.id_venta
  JOIN PRODUCTO p  ON p.id_producto = d.id_producto
  JOIN CATEGORIA c ON c.id_categoria = p.id_categoria
 WHERE v.estado = 'completada'
 GROUP BY TRUNC(v.fecha_venta), p.id_producto, p.nombre, c.nombre;

-- ---------------------------------------------------------------------
-- 4. Cotejo diario de pan por producto (sección 11)
--    Sin producción ni ventas de encargos (RN-15).
--    Sobrante esperado = producido para mostrador - vendido en mostrador
--    Diferencia = sobrante esperado - sobrante contado (> 0: falta pan)
--    Si aún no hay conteo ese día, sobrante_contado y diferencia van vacíos.
-- ---------------------------------------------------------------------
CREATE OR REPLACE VIEW V_COTEJO_PAN AS
WITH producido AS (
       SELECT TRUNC(fecha) AS dia, id_producto, SUM(piezas) AS piezas
         FROM PRODUCCION
        WHERE id_encargo IS NULL
        GROUP BY TRUNC(fecha), id_producto),
     vendido AS (
       SELECT TRUNC(v.fecha_venta) AS dia, d.id_producto, SUM(d.cantidad) AS piezas
         FROM VENTA v
         JOIN DETALLE_VENTA d ON d.id_venta = v.id_venta
        WHERE v.estado = 'completada'
          AND NOT EXISTS (SELECT 1 FROM ENCARGO en WHERE en.id_venta = v.id_venta)
        GROUP BY TRUNC(v.fecha_venta), d.id_producto),
     claves AS (
       SELECT dia, id_producto FROM producido
       UNION
       SELECT dia, id_producto FROM vendido
       UNION
       SELECT fecha, id_producto FROM CONTEO_CIERRE)
SELECT k.dia,
       k.id_producto,
       p.nombre                                  AS producto,
       NVL(pr.piezas, 0)                         AS producido,
       NVL(ve.piezas, 0)                         AS vendido,
       NVL(pr.piezas, 0) - NVL(ve.piezas, 0)     AS sobrante_esperado,
       cc.sobrante                               AS sobrante_contado,
       NVL(pr.piezas, 0) - NVL(ve.piezas, 0) - cc.sobrante AS diferencia
  FROM claves k
  JOIN PRODUCTO p           ON p.id_producto = k.id_producto
  LEFT JOIN producido pr    ON pr.dia = k.dia AND pr.id_producto = k.id_producto
  LEFT JOIN vendido ve      ON ve.dia = k.dia AND ve.id_producto = k.id_producto
  LEFT JOIN CONTEO_CIERRE cc ON cc.fecha = k.dia AND cc.id_producto = k.id_producto;

-- ---------------------------------------------------------------------
-- 5. Inventario de insumos: existencia guardada contra la calculada
--    Calculada = compras - ajustes - consumo en producción
-- ---------------------------------------------------------------------
CREATE OR REPLACE VIEW V_INVENTARIO_INSUMOS AS
SELECT i.id_insumo,
       i.nombre,
       i.unidad,
       i.existencia,
       NVL(m.compras, 0) AS total_compras,
       NVL(m.ajustes, 0) AS total_ajustes,
       NVL(u.consumo, 0) AS total_consumo,
       NVL(m.compras, 0) - NVL(m.ajustes, 0) - NVL(u.consumo, 0) AS existencia_calculada,
       i.existencia - (NVL(m.compras, 0) - NVL(m.ajustes, 0) - NVL(u.consumo, 0)) AS diferencia,
       CASE WHEN i.existencia = NVL(m.compras, 0) - NVL(m.ajustes, 0) - NVL(u.consumo, 0)
            THEN 'Sí' ELSE 'No' END AS cuadra
  FROM INSUMO i
  LEFT JOIN (SELECT id_insumo,
                    SUM(CASE WHEN tipo = 'compra' THEN cantidad ELSE 0 END) AS compras,
                    SUM(CASE WHEN tipo = 'ajuste' THEN cantidad ELSE 0 END) AS ajustes
               FROM MOVIMIENTO_INSUMO
              GROUP BY id_insumo) m
         ON m.id_insumo = i.id_insumo
  LEFT JOIN (SELECT id_insumo, SUM(cantidad) AS consumo
               FROM PRODUCCION_INSUMO
              GROUP BY id_insumo) u
         ON u.id_insumo = i.id_insumo;

-- ---------------------------------------------------------------------
-- 6. Cancelaciones: ventas y encargos cancelados, quién cobró y quién canceló
--    En ventas, id_encargo dice si esa venta pagaba un encargo.
-- ---------------------------------------------------------------------
CREATE OR REPLACE VIEW V_CANCELACIONES AS
SELECT 'venta'            AS tipo,
       v.id_venta         AS folio,
       v.id_venta,
       en.id_encargo,
       v.id_turno,
       v.fecha_venta,
       v.total,
       cobra.nombre || ' ' || cobra.ap_paterno     AS cobro,
       cancela.nombre || ' ' || cancela.ap_paterno AS cancelo
  FROM VENTA v
  JOIN EMPLEADO cobra   ON cobra.id_empleado = v.id_empleado_cobra
  JOIN EMPLEADO cancela ON cancela.id_empleado = v.id_empleado_cancela
  LEFT JOIN ENCARGO en  ON en.id_venta = v.id_venta
 WHERE v.estado = 'cancelada'
UNION ALL
SELECT 'encargo',
       en.id_encargo,
       v.id_venta,
       en.id_encargo,
       v.id_turno,
       v.fecha_venta,
       v.total,
       cobra.nombre || ' ' || cobra.ap_paterno,
       cancela.nombre || ' ' || cancela.ap_paterno
  FROM ENCARGO en
  JOIN VENTA v          ON v.id_venta = en.id_venta
  JOIN EMPLEADO cobra   ON cobra.id_empleado = v.id_empleado_cobra
  JOIN EMPLEADO cancela ON cancela.id_empleado = en.id_empleado_cancela
 WHERE en.estado = 'cancelado';

-- ---------------------------------------------------------------------
-- 7. Encargos pendientes (sin entregar ni cancelar)
-- ---------------------------------------------------------------------
CREATE OR REPLACE VIEW V_ENCARGOS_PENDIENTES AS
SELECT en.id_encargo,
       en.nombre_cliente,
       en.telefono,
       en.fecha_encargo,
       v.id_venta,
       v.fecha_venta,
       v.total,
       (SELECT LISTAGG(d.cantidad || ' x ' || p.nombre, ', ')
                 WITHIN GROUP (ORDER BY p.nombre)
          FROM DETALLE_VENTA d
          JOIN PRODUCTO p ON p.id_producto = d.id_producto
         WHERE d.id_venta = v.id_venta)          AS productos,
       autoriza.nombre || ' ' || autoriza.ap_paterno AS autorizo,
       cobra.nombre || ' ' || cobra.ap_paterno       AS cobro
  FROM ENCARGO en
  JOIN VENTA v           ON v.id_venta = en.id_venta
  JOIN EMPLEADO autoriza ON autoriza.id_empleado = en.id_empleado_autoriza
  JOIN EMPLEADO cobra    ON cobra.id_empleado = v.id_empleado_cobra
 WHERE en.estado = 'pendiente';

-- ---------------------------------------------------------------------
-- Comprobación: deben salir 7 vistas VALID
-- ---------------------------------------------------------------------
SELECT object_name, status
  FROM user_objects
 WHERE object_type = 'VIEW'
 ORDER BY object_name;

-- =====================================================================
-- Consultas de ejemplo (con los resultados esperados de docs/base.md)
-- =====================================================================

-- Corte de caja. Esperado: turno 1 -> esperado 1610, fondo final 1600,
-- diferencia -10; turno 2 -> esperado 1500, diferencia 0
SELECT id_turno, cajero, fondo_inicial, total_ventas, efectivo_esperado,
       fondo_final, diferencia, num_canceladas
  FROM V_CORTE_CAJA
 ORDER BY id_turno;

-- Ventas por día en un periodo. Esperado: 5 oct 1110 (encargos 600);
-- 6 oct 1000 (mostrador 480)
SELECT dia, num_ventas, total, total_mostrador, total_encargos
  FROM V_VENTAS_POR_DIA
 WHERE dia BETWEEN DATE '2026-10-05' AND DATE '2026-10-06'
 ORDER BY dia;

-- Productos más vendidos en el periodo. Esperado: Bolillo 150,
-- Concha 115, Pastel tres leches 1
SELECT producto, SUM(piezas) AS piezas, SUM(importe) AS importe
  FROM V_VENTAS_POR_PRODUCTO
 WHERE dia BETWEEN DATE '2026-10-05' AND DATE '2026-10-06'
 GROUP BY producto
 ORDER BY piezas DESC;

-- Cotejo de pan por producto
SELECT dia, producto, producido, vendido, sobrante_esperado, sobrante_contado, diferencia
  FROM V_COTEJO_PAN
 ORDER BY dia, producto;

-- Cotejo sumando todos los productos. Esperado: 5 oct esperado 75,
-- contado 73, faltan 2; 6 oct diferencia 0
SELECT dia, SUM(sobrante_esperado) AS esperado, SUM(sobrante_contado) AS contado,
       SUM(diferencia) AS diferencia
  FROM V_COTEJO_PAN
 GROUP BY dia
 ORDER BY dia;

-- Inventario. Esperado: todos cuadran; harina 22.600 kg
SELECT nombre, unidad, existencia, total_compras, total_ajustes, total_consumo,
       existencia_calculada, cuadra
  FROM V_INVENTARIO_INSUMOS
 ORDER BY nombre;

-- Cancelaciones. Esperado: venta 4 y encargo 3
SELECT tipo, folio, id_venta, id_turno, fecha_venta, total, cobro, cancelo
  FROM V_CANCELACIONES
 ORDER BY fecha_venta, tipo;

-- Encargos pendientes por fecha de entrega. Esperado: encargo 2,
-- pastel tres leches para el 8 de octubre
SELECT id_encargo, nombre_cliente, telefono, fecha_encargo, productos, total
  FROM V_ENCARGOS_PENDIENTES
 ORDER BY fecha_encargo;
