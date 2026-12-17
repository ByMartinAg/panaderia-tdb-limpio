-- =====================================================================
-- 02_datos_prueba.sql
-- Carga el catálogo, los empleados, los insumos y dos días de operación
-- (5 y 6 de octubre de 2026) que dan los resultados esperados de
-- docs/base.md (sección 10, "Resultados esperados con los datos de prueba").
--
-- Conectado como: PANADERIA, a FREEPDB1. Ejecutar con F5 (como script),
-- SIEMPRE justo después de 01_esquema.sql (la base debe estar vacía,
-- para que los folios empiecen en 1: turno 1, venta 4, encargo 3...).
--
-- Todo va en un solo bloque: si algo falla, no se guarda nada.
--
-- Usuarios de prueba (las contraseñas se guardan como hash de werkzeug):
--   admin    / admin123     administrador
--   cajero   / cajero123    cajero
--   panadero / panadero123  panadero
--
-- Resumen de lo que se carga (para revisar las cuentas a mano):
--   Precios: Bolillo $3.00, Concha $11.00, Pastel tres leches $395.00
--
--   5 oct, turno 1 (cajero, fondo inicial $500):
--     Venta 1  mostrador  20 bolillos + 10 conchas            $170.00
--     Venta 2  mostrador  10 bolillos + 16 conchas            $206.00
--     Venta 3  encargo 1  50 bolillos +  5 conchas            $205.00
--     Venta 4  mostrador  10 conchas, CANCELADA por admin     ($110.00)
--     Venta 5  encargo 2  1 pastel tres leches (entrega 8 oct) $395.00
--     Venta 6  mostrador   8 bolillos + 10 conchas            $134.00
--     Completadas $1,110.00 (encargos $600.00). Esperado $1,610.00,
--     fondo final $1,600.00, diferencia -$10.00
--
--   6 oct, turno 2 (cajero, fondo inicial $500):
--     Venta 7  mostrador  10 bolillos + 20 conchas            $250.00
--     Venta 8  encargo 3  45 bolillos + 35 conchas            $520.00
--     Venta 9  mostrador   7 bolillos + 19 conchas            $230.00
--     Completadas $1,000.00 (mostrador $480.00). Esperado $1,500.00,
--     fondo final $1,500.00, diferencia $0.00
--     El encargo 1 se entrega. El encargo 3 se cancela DESPUÉS de cerrar
--     el turno 2, así que la venta 8 y el corte no cambian (RN-20).
--
--   Producción de mostrador y conteo de cierre:
--     5 oct: 80 bolillos y 69 conchas; vendidos 38 y 36; esperado 42 + 33 = 75;
--            contados 41 + 32 = 73 -> faltan 2
--     6 oct: 40 bolillos y 45 conchas; vendidos 17 y 39; esperado 23 + 6 = 29;
--            contados 23 + 6 = 29 -> diferencia 0
--     Además, 50 bolillos y 5 conchas para el encargo 1 (no entran al cotejo).
--
--   Harina: compra 50.000 - producción 25.500 - ajuste 1.900 = 22.600 kg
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


SET SERVEROUTPUT ON

DECLARE
  -- Empleados
  v_admin    NUMBER;
  v_cajero   NUMBER;
  v_panadero NUMBER;
  -- Categorías
  v_cat_salado NUMBER;
  v_cat_dulce  NUMBER;
  v_cat_pastel NUMBER;
  -- Turnos, ventas, encargos y producciones
  v_turno      NUMBER;
  v_venta      NUMBER;
  v_encargo_1  NUMBER;
  v_encargo_3  NUMBER;
  v_produccion NUMBER;
  v_total      NUMBER;

  -- Fecha y hora en formato corto: f('2026-10-05 07:30')
  FUNCTION f(p_texto VARCHAR2) RETURN DATE IS
  BEGIN
    RETURN TO_DATE(p_texto, 'YYYY-MM-DD HH24:MI');
  END;

  FUNCTION id_producto(p_nombre VARCHAR2) RETURN NUMBER IS
    v_id NUMBER;
  BEGIN
    SELECT id_producto INTO v_id FROM PRODUCTO WHERE nombre = p_nombre;
    RETURN v_id;
  END;

  FUNCTION id_insumo(p_nombre VARCHAR2) RETURN NUMBER IS
    v_id NUMBER;
  BEGIN
    SELECT id_insumo INTO v_id FROM INSUMO WHERE nombre = p_nombre;
    RETURN v_id;
  END;

  -- Agrega un producto a una venta, copiando el precio vigente (RN-07)
  PROCEDURE linea(p_venta NUMBER, p_producto VARCHAR2, p_cantidad NUMBER) IS
  BEGIN
    INSERT INTO DETALLE_VENTA (id_venta, id_producto, cantidad, precio_unitario)
    SELECT p_venta, id_producto, p_cantidad, precio
      FROM PRODUCTO
     WHERE nombre = p_producto;
  END;

  -- Nota: una función local (f, id_producto, id_insumo) no se puede usar
  -- dentro de una sentencia SQL como INSERT, UPDATE, DELETE o SELECT
  -- (error PLS-00231). Por eso:
  --   * los ayudantes guardan primero el id en una variable y después
  --     hacen el INSERT;
  --   * dentro de los INSERT las fechas se escriben con TO_DATE(...), y f(...)
  --     solo se usa como parámetro de producir, movimiento y CERRAR_TURNO,
  --     que es código PL/SQL y ahí sí es válido.

  -- Registra una producción y devuelve su id. p_encargo NULL = mostrador
  FUNCTION producir(p_producto VARCHAR2, p_encargo NUMBER, p_fecha DATE, p_piezas NUMBER)
    RETURN NUMBER
  IS
    v_producto NUMBER := id_producto(p_producto);
    v_id       NUMBER;
  BEGIN
    INSERT INTO PRODUCCION (id_producto, id_encargo, id_empleado, fecha, piezas)
    VALUES (v_producto, p_encargo, v_panadero, p_fecha, p_piezas)
    RETURNING id_produccion INTO v_id;
    RETURN v_id;
  END;

  -- Registra un insumo usado en una producción (el trigger lo descuenta)
  PROCEDURE usar(p_produccion NUMBER, p_insumo VARCHAR2, p_cantidad NUMBER) IS
    v_insumo NUMBER := id_insumo(p_insumo);
  BEGIN
    INSERT INTO PRODUCCION_INSUMO (id_produccion, id_insumo, cantidad)
    VALUES (p_produccion, v_insumo, p_cantidad);
  END;

  -- Compra o ajuste de insumo, capturado por el administrador
  -- (el trigger suma las compras y resta los ajustes)
  PROCEDURE movimiento(p_insumo VARCHAR2, p_tipo VARCHAR2, p_cantidad NUMBER,
                       p_fecha DATE, p_motivo VARCHAR2 DEFAULT NULL) IS
    v_insumo NUMBER := id_insumo(p_insumo);
  BEGIN
    INSERT INTO MOVIMIENTO_INSUMO (id_insumo, id_empleado, tipo, cantidad, fecha, motivo)
    VALUES (v_insumo, v_admin, p_tipo, p_cantidad, p_fecha, p_motivo);
  END;

  -- Conteo de cierre de un producto, hecho por el panadero
  PROCEDURE conteo(p_producto VARCHAR2, p_sobrante NUMBER, p_dia DATE) IS
    v_producto NUMBER := id_producto(p_producto);
  BEGIN
    INSERT INTO CONTEO_CIERRE (id_empleado, id_producto, fecha, sobrante)
    VALUES (v_panadero, v_producto, p_dia, p_sobrante);
  END;
BEGIN
  -- La base debe estar recién creada
  SELECT COUNT(*) INTO v_total FROM EMPLEADO;
  IF v_total > 0 THEN
    RAISE_APPLICATION_ERROR(-20000,
      'La base ya tiene datos. Ejecuta primero 01_esquema.sql y después este script.');
  END IF;

  -- -------------------------------------------------------------------
  -- Catálogo
  -- -------------------------------------------------------------------
  INSERT INTO CATEGORIA (nombre) VALUES ('Pan salado') RETURNING id_categoria INTO v_cat_salado;
  INSERT INTO CATEGORIA (nombre) VALUES ('Pan dulce')  RETURNING id_categoria INTO v_cat_dulce;
  INSERT INTO CATEGORIA (nombre) VALUES ('Pasteles')   RETURNING id_categoria INTO v_cat_pastel;

  INSERT INTO PRODUCTO (id_categoria, nombre, precio) VALUES (v_cat_salado, 'Bolillo', 3.00);
  INSERT INTO PRODUCTO (id_categoria, nombre, precio) VALUES (v_cat_dulce,  'Concha', 11.00);
  INSERT INTO PRODUCTO (id_categoria, nombre, precio) VALUES (v_cat_pastel, 'Pastel tres leches', 395.00);

  -- -------------------------------------------------------------------
  -- Empleados: uno de cada rol. Contraseñas de prueba como hash de werkzeug.
  -- -------------------------------------------------------------------
  INSERT INTO EMPLEADO (nombre, ap_paterno, ap_materno, rol, telefono, usuario, contrasena)
  VALUES ('Rosa', 'Hernández', 'López', 'administrador', '5512345601', 'admin',
          'scrypt:32768:8:1$PcyF1MZLT5wc8OQI$24bd35ed26f0d1c355700711966ed85213f987634efb024b3c6d3d34ba8422858947e5ce830226da648387d190d2f0f6cce59b512535c047c41653b5f28fe163')
  RETURNING id_empleado INTO v_admin;

  INSERT INTO EMPLEADO (nombre, ap_paterno, ap_materno, rol, telefono, usuario, contrasena)
  VALUES ('Luis', 'Pérez', 'Gómez', 'cajero', '5512345602', 'cajero',
          'scrypt:32768:8:1$fLvlkkO8XozfdPVZ$f060aa4af012a6841165c04d9550372480e309383e842ff382e7e448e6d5d4a2b8c069488c9eb3dc8d1eed895b08ca520c05e8e7af7723e66d1a6a062d0f25af')
  RETURNING id_empleado INTO v_cajero;

  INSERT INTO EMPLEADO (nombre, ap_paterno, ap_materno, rol, telefono, usuario, contrasena)
  VALUES ('Juan', 'Ramírez', 'Torres', 'panadero', '5512345603', 'panadero',
          'scrypt:32768:8:1$ZK8caVEqpuzQcolt$a748c1f2ff5755a7000b36683e0d2451096496f50676970997e2c4f5368c704c89cfa937805a86c60b1a9bd5287ae7a4f3dc66988c051bdd97746a869ef6412f')
  RETURNING id_empleado INTO v_panadero;

  -- -------------------------------------------------------------------
  -- Insumos (nacen con existencia 0; la suben las compras)
  -- -------------------------------------------------------------------
  INSERT INTO INSUMO (nombre, unidad) VALUES ('Harina de trigo', 'kg');
  INSERT INTO INSUMO (nombre, unidad) VALUES ('Azúcar', 'kg');
  INSERT INTO INSUMO (nombre, unidad) VALUES ('Huevo', 'pz');
  INSERT INTO INSUMO (nombre, unidad) VALUES ('Mantequilla', 'kg');
  INSERT INTO INSUMO (nombre, unidad) VALUES ('Levadura', 'g');

  -- ===================================================================
  -- DÍA 1: lunes 5 de octubre de 2026
  -- ===================================================================

  -- Compras de la mañana (las captura el administrador)
  movimiento('Harina de trigo', 'compra', 50, f('2026-10-05 06:00'));
  movimiento('Azúcar', 'compra', 20, f('2026-10-05 06:00'));
  movimiento('Huevo', 'compra', 180, f('2026-10-05 06:00'));
  movimiento('Mantequilla', 'compra', 10, f('2026-10-05 06:00'));
  movimiento('Levadura', 'compra', 1000, f('2026-10-05 06:00'));

  -- Producción para mostrador
  v_produccion := producir('Bolillo', NULL, f('2026-10-05 06:30'), 80);
  usar(v_produccion, 'Harina de trigo', 6.400);
  usar(v_produccion, 'Levadura', 160);

  v_produccion := producir('Concha', NULL, f('2026-10-05 06:45'), 69);
  usar(v_produccion, 'Harina de trigo', 6.900);
  usar(v_produccion, 'Azúcar', 2.070);
  usar(v_produccion, 'Huevo', 14);
  usar(v_produccion, 'Mantequilla', 1.380);
  usar(v_produccion, 'Levadura', 138);

  -- Turno 1
  INSERT INTO TURNO_CAJA (id_empleado, fecha_apertura, fondo_inicial)
  VALUES (v_cajero, TO_DATE('2026-10-05 07:00', 'YYYY-MM-DD HH24:MI'), 500)
  RETURNING id_turno INTO v_turno;

  -- Venta 1: mostrador
  INSERT INTO VENTA (id_turno, id_empleado_cobra, fecha_venta, total)
  VALUES (v_turno, v_cajero, TO_DATE('2026-10-05 08:00', 'YYYY-MM-DD HH24:MI'), 170.00)
  RETURNING id_venta INTO v_venta;
  linea(v_venta, 'Bolillo', 20);
  linea(v_venta, 'Concha', 10);

  -- Venta 2: mostrador
  INSERT INTO VENTA (id_turno, id_empleado_cobra, fecha_venta, total)
  VALUES (v_turno, v_cajero, TO_DATE('2026-10-05 09:30', 'YYYY-MM-DD HH24:MI'), 206.00)
  RETURNING id_venta INTO v_venta;
  linea(v_venta, 'Bolillo', 10);
  linea(v_venta, 'Concha', 16);

  -- Venta 3 + encargo 1 (lo autoriza el administrador)
  INSERT INTO VENTA (id_turno, id_empleado_cobra, fecha_venta, total)
  VALUES (v_turno, v_cajero, TO_DATE('2026-10-05 10:00', 'YYYY-MM-DD HH24:MI'), 205.00)
  RETURNING id_venta INTO v_venta;
  linea(v_venta, 'Bolillo', 50);
  linea(v_venta, 'Concha', 5);
  INSERT INTO ENCARGO (id_venta, id_empleado_autoriza, nombre_cliente, telefono, fecha_encargo)
  VALUES (v_venta, v_admin, 'María López Sánchez', '5587654321', TO_DATE('2026-10-06 10:00', 'YYYY-MM-DD HH24:MI'))
  RETURNING id_encargo INTO v_encargo_1;

  -- Venta 4: mostrador, se cancela en su turno (la cancela el administrador)
  INSERT INTO VENTA (id_turno, id_empleado_cobra, fecha_venta, total)
  VALUES (v_turno, v_cajero, TO_DATE('2026-10-05 11:00', 'YYYY-MM-DD HH24:MI'), 110.00)
  RETURNING id_venta INTO v_venta;
  linea(v_venta, 'Concha', 10);
  UPDATE VENTA
     SET estado = 'cancelada', id_empleado_cancela = v_admin
   WHERE id_venta = v_venta;

  -- Venta 5 + encargo 2: pastel para el 8 de octubre (queda pendiente)
  INSERT INTO VENTA (id_turno, id_empleado_cobra, fecha_venta, total)
  VALUES (v_turno, v_cajero, TO_DATE('2026-10-05 12:00', 'YYYY-MM-DD HH24:MI'), 395.00)
  RETURNING id_venta INTO v_venta;
  linea(v_venta, 'Pastel tres leches', 1);
  INSERT INTO ENCARGO (id_venta, id_empleado_autoriza, nombre_cliente, telefono, fecha_encargo)
  VALUES (v_venta, v_admin, 'Carlos Martínez Ruiz', '5523456789', TO_DATE('2026-10-08 16:00', 'YYYY-MM-DD HH24:MI'));

  -- Producción para el encargo 1 (no entra al cotejo de mostrador, RN-15)
  v_produccion := producir('Bolillo', v_encargo_1, f('2026-10-05 13:00'), 50);
  usar(v_produccion, 'Harina de trigo', 4.000);
  usar(v_produccion, 'Levadura', 100);

  v_produccion := producir('Concha', v_encargo_1, f('2026-10-05 13:15'), 5);
  usar(v_produccion, 'Harina de trigo', 0.500);
  usar(v_produccion, 'Azúcar', 0.150);
  usar(v_produccion, 'Huevo', 1);
  usar(v_produccion, 'Mantequilla', 0.100);
  usar(v_produccion, 'Levadura', 10);

  -- Venta 6: mostrador
  INSERT INTO VENTA (id_turno, id_empleado_cobra, fecha_venta, total)
  VALUES (v_turno, v_cajero, TO_DATE('2026-10-05 17:00', 'YYYY-MM-DD HH24:MI'), 134.00)
  RETURNING id_venta INTO v_venta;
  linea(v_venta, 'Bolillo', 8);
  linea(v_venta, 'Concha', 10);

  -- Conteo de cierre del 5 de octubre: todos los productos (RN-16)
  conteo('Bolillo', 41, DATE '2026-10-05');
  conteo('Concha', 32, DATE '2026-10-05');
  conteo('Pastel tres leches', 0, DATE '2026-10-05');

  -- Cierre del turno 1: faltan $10
  CERRAR_TURNO(v_turno, v_cajero, 1600.00, f('2026-10-05 20:00'));

  -- ===================================================================
  -- DÍA 2: martes 6 de octubre de 2026
  -- ===================================================================

  -- Producción para mostrador
  v_produccion := producir('Bolillo', NULL, f('2026-10-06 06:30'), 40);
  usar(v_produccion, 'Harina de trigo', 3.200);
  usar(v_produccion, 'Levadura', 80);

  v_produccion := producir('Concha', NULL, f('2026-10-06 06:45'), 45);
  usar(v_produccion, 'Harina de trigo', 4.500);
  usar(v_produccion, 'Azúcar', 1.350);
  usar(v_produccion, 'Huevo', 9);
  usar(v_produccion, 'Mantequilla', 0.900);
  usar(v_produccion, 'Levadura', 90);

  -- Turno 2
  INSERT INTO TURNO_CAJA (id_empleado, fecha_apertura, fondo_inicial)
  VALUES (v_cajero, TO_DATE('2026-10-06 07:00', 'YYYY-MM-DD HH24:MI'), 500)
  RETURNING id_turno INTO v_turno;

  -- Ajuste de insumo: pérdida fuera de producción, con motivo (RN-14)
  movimiento('Harina de trigo', 'ajuste', 1.900, f('2026-10-06 08:00'), 'Bolsa dañada por humedad');

  -- Venta 7: mostrador
  INSERT INTO VENTA (id_turno, id_empleado_cobra, fecha_venta, total)
  VALUES (v_turno, v_cajero, TO_DATE('2026-10-06 09:00', 'YYYY-MM-DD HH24:MI'), 250.00)
  RETURNING id_venta INTO v_venta;
  linea(v_venta, 'Bolillo', 10);
  linea(v_venta, 'Concha', 20);

  -- Se entrega el encargo 1 (ya estaba pagado)
  UPDATE ENCARGO
     SET estado = 'entregado', id_empleado_entrega = v_cajero
   WHERE id_encargo = v_encargo_1;

  -- Venta 8 + encargo 3
  INSERT INTO VENTA (id_turno, id_empleado_cobra, fecha_venta, total)
  VALUES (v_turno, v_cajero, TO_DATE('2026-10-06 11:00', 'YYYY-MM-DD HH24:MI'), 520.00)
  RETURNING id_venta INTO v_venta;
  linea(v_venta, 'Bolillo', 45);
  linea(v_venta, 'Concha', 35);
  INSERT INTO ENCARGO (id_venta, id_empleado_autoriza, nombre_cliente, telefono, fecha_encargo)
  VALUES (v_venta, v_admin, 'Ana Torres Díaz', '5534567890', TO_DATE('2026-10-07 09:00', 'YYYY-MM-DD HH24:MI'))
  RETURNING id_encargo INTO v_encargo_3;

  -- Venta 9: mostrador
  INSERT INTO VENTA (id_turno, id_empleado_cobra, fecha_venta, total)
  VALUES (v_turno, v_cajero, TO_DATE('2026-10-06 16:00', 'YYYY-MM-DD HH24:MI'), 230.00)
  RETURNING id_venta INTO v_venta;
  linea(v_venta, 'Bolillo', 7);
  linea(v_venta, 'Concha', 19);

  -- Conteo de cierre del 6 de octubre
  conteo('Bolillo', 23, DATE '2026-10-06');
  conteo('Concha', 6, DATE '2026-10-06');
  conteo('Pastel tres leches', 0, DATE '2026-10-06');

  -- Cierre del turno 2: cuadra exacto
  CERRAR_TURNO(v_turno, v_cajero, 1500.00, f('2026-10-06 20:00'));

  -- El encargo 3 se cancela con el turno 2 ya cerrado: la venta 8 y el
  -- corte no cambian (RN-20)
  CANCELAR_ENCARGO(v_encargo_3, v_admin);

  -- -------------------------------------------------------------------
  -- Comprobación: cada total debe ser igual a la suma de su detalle
  -- -------------------------------------------------------------------
  SELECT COUNT(*)
    INTO v_total
    FROM VENTA v
   WHERE v.total <> (SELECT SUM(d.cantidad * d.precio_unitario)
                       FROM DETALLE_VENTA d
                      WHERE d.id_venta = v.id_venta);
  IF v_total > 0 THEN
    RAISE_APPLICATION_ERROR(-20000, 'Hay ventas cuyo total no coincide con su detalle.');
  END IF;

  COMMIT;
  DBMS_OUTPUT.PUT_LINE('Datos de prueba cargados.');
END;
/

-- Resumen de lo cargado
SELECT 'CATEGORIA' AS tabla, COUNT(*) AS filas FROM CATEGORIA UNION ALL
SELECT 'PRODUCTO', COUNT(*) FROM PRODUCTO UNION ALL
SELECT 'EMPLEADO', COUNT(*) FROM EMPLEADO UNION ALL
SELECT 'TURNO_CAJA', COUNT(*) FROM TURNO_CAJA UNION ALL
SELECT 'VENTA', COUNT(*) FROM VENTA UNION ALL
SELECT 'DETALLE_VENTA', COUNT(*) FROM DETALLE_VENTA UNION ALL
SELECT 'ENCARGO', COUNT(*) FROM ENCARGO UNION ALL
SELECT 'INSUMO', COUNT(*) FROM INSUMO UNION ALL
SELECT 'MOVIMIENTO_INSUMO', COUNT(*) FROM MOVIMIENTO_INSUMO UNION ALL
SELECT 'PRODUCCION', COUNT(*) FROM PRODUCCION UNION ALL
SELECT 'PRODUCCION_INSUMO', COUNT(*) FROM PRODUCCION_INSUMO UNION ALL
SELECT 'CONTEO_CIERRE', COUNT(*) FROM CONTEO_CIERRE;

SELECT nombre, unidad, existencia FROM INSUMO ORDER BY id_insumo;
