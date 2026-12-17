-- =====================================================================
-- 04_pruebas.sql
-- Prueba la estructura, los reportes y las reglas de negocio.
-- Imprime OK o FALLO en cada caso y al final hace ROLLBACK: no deja
-- cambios en la base.
--
-- Conectado como: PANADERIA, a FREEPDB1. Ejecutar con F5 (como script)
-- con los datos de 02_datos_prueba.sql recién cargados (01, 02 y 03).
-- La salida se ve en la pestaña "Salida de script" (Script Output).
--
-- Cada caso de regla trabaja dentro de un SAVEPOINT y lo deshace al
-- terminar, para que un caso no afecte al siguiente.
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


SET SERVEROUTPUT ON SIZE UNLIMITED

DECLARE
  v_ok    PLS_INTEGER := 0;
  v_fallo PLS_INTEGER := 0;

  v_admin    NUMBER;
  v_cajero   NUMBER;
  v_panadero NUMBER;

  v_turno      NUMBER;
  v_venta      NUMBER;
  v_encargo    NUMBER;
  v_produccion NUMBER;
  v_numero     NUMBER;
  v_numero2    NUMBER;
  v_texto      VARCHAR2(100);

  -- Ids que se usan dentro de sentencias SQL (una función local no se
  -- puede llamar dentro de SQL: error PLS-00231)
  v_bolillo  NUMBER;
  v_concha   NUMBER;
  v_harina   NUMBER;
  v_levadura NUMBER;
  v_huevo    NUMBER;

  -- ---------------------------------------------------------------
  -- Ayudantes
  -- ---------------------------------------------------------------
  PROCEDURE marcar(p_caso VARCHAR2, p_bien BOOLEAN, p_detalle VARCHAR2 DEFAULT NULL) IS
  BEGIN
    IF p_bien THEN
      v_ok := v_ok + 1;
      DBMS_OUTPUT.PUT_LINE('OK     ' || p_caso);
    ELSE
      v_fallo := v_fallo + 1;
      DBMS_OUTPUT.PUT_LINE('FALLO  ' || p_caso || CASE WHEN p_detalle IS NOT NULL
                                                       THEN '  -> ' || p_detalle END);
    END IF;
  END;

  -- Para los casos que deben fallar con un error concreto
  PROCEDURE esperar_error(p_caso VARCHAR2, p_esperado NUMBER, p_codigo NUMBER, p_mensaje VARCHAR2) IS
  BEGIN
    marcar(p_caso, p_codigo = p_esperado,
           'se esperaba ' || p_esperado || ' y salió: ' || p_mensaje);
  END;

  -- Abre un turno de prueba con fondo inicial de $500
  FUNCTION abrir_turno(p_empleado NUMBER) RETURN NUMBER IS
    v_id NUMBER;
  BEGIN
    INSERT INTO TURNO_CAJA (id_empleado, fondo_inicial)
    VALUES (p_empleado, 500)
    RETURNING id_turno INTO v_id;
    RETURN v_id;
  END;

  -- Registra una venta del cajero con bolillos y conchas al precio vigente
  FUNCTION nueva_venta(p_turno NUMBER, p_bolillos NUMBER, p_conchas NUMBER) RETURN NUMBER IS
    v_id    NUMBER;
    v_total NUMBER;
  BEGIN
    SELECT SUM(CASE nombre WHEN 'Bolillo' THEN precio * p_bolillos
                           WHEN 'Concha'  THEN precio * p_conchas END)
      INTO v_total
      FROM PRODUCTO
     WHERE nombre IN ('Bolillo', 'Concha');

    INSERT INTO VENTA (id_turno, id_empleado_cobra, total)
    VALUES (p_turno, v_cajero, v_total)
    RETURNING id_venta INTO v_id;

    IF p_bolillos > 0 THEN
      INSERT INTO DETALLE_VENTA (id_venta, id_producto, cantidad, precio_unitario)
      SELECT v_id, id_producto, p_bolillos, precio FROM PRODUCTO WHERE nombre = 'Bolillo';
    END IF;
    IF p_conchas > 0 THEN
      INSERT INTO DETALLE_VENTA (id_venta, id_producto, cantidad, precio_unitario)
      SELECT v_id, id_producto, p_conchas, precio FROM PRODUCTO WHERE nombre = 'Concha';
    END IF;
    RETURN v_id;
  END;

  -- Registra un encargo pagado con la venta indicada
  FUNCTION nuevo_encargo(p_venta NUMBER, p_autoriza NUMBER) RETURN NUMBER IS
    v_id NUMBER;
  BEGIN
    INSERT INTO ENCARGO (id_venta, id_empleado_autoriza, nombre_cliente, telefono, fecha_encargo)
    VALUES (p_venta, p_autoriza, 'Cliente de prueba', '5500000000', SYSDATE + 1)
    RETURNING id_encargo INTO v_id;
    RETURN v_id;
  END;

  FUNCTION existencia(p_insumo VARCHAR2) RETURN NUMBER IS
    v_valor NUMBER;
  BEGIN
    SELECT existencia INTO v_valor FROM INSUMO WHERE nombre = p_insumo;
    RETURN v_valor;
  END;


BEGIN
  SELECT id_empleado INTO v_admin    FROM EMPLEADO WHERE usuario = 'admin';
  SELECT id_empleado INTO v_cajero   FROM EMPLEADO WHERE usuario = 'cajero';
  SELECT id_empleado INTO v_panadero FROM EMPLEADO WHERE usuario = 'panadero';
  SELECT id_producto INTO v_bolillo  FROM PRODUCTO WHERE nombre = 'Bolillo';
  SELECT id_producto INTO v_concha   FROM PRODUCTO WHERE nombre = 'Concha';
  SELECT id_insumo   INTO v_harina   FROM INSUMO   WHERE nombre = 'Harina de trigo';
  SELECT id_insumo   INTO v_levadura FROM INSUMO   WHERE nombre = 'Levadura';
  SELECT id_insumo   INTO v_huevo    FROM INSUMO   WHERE nombre = 'Huevo';

  DBMS_OUTPUT.PUT_LINE('=== 1. Estructura ===');

  SELECT COUNT(*) INTO v_numero FROM user_tables
   WHERE table_name IN ('CATEGORIA', 'PRODUCTO', 'EMPLEADO', 'TURNO_CAJA', 'VENTA',
                        'DETALLE_VENTA', 'ENCARGO', 'INSUMO', 'MOVIMIENTO_INSUMO',
                        'PRODUCCION', 'PRODUCCION_INSUMO', 'CONTEO_CIERRE');
  marcar('Existen las 12 tablas', v_numero = 12, 'hay ' || v_numero);

  SELECT COUNT(*) INTO v_numero FROM user_constraints WHERE constraint_type = 'R';
  marcar('Existen las 20 llaves foráneas', v_numero = 20, 'hay ' || v_numero);

  SELECT COUNT(*) INTO v_numero FROM user_objects
   WHERE object_type = 'FUNCTION' AND object_name = 'ES_ADMINISTRADOR' AND status = 'VALID';
  marcar('La función ES_ADMINISTRADOR es válida', v_numero = 1);

  SELECT COUNT(*) INTO v_numero FROM user_triggers t
   WHERE t.status = 'ENABLED'
     AND t.trigger_name IN ('TRG_TURNO_ACTUALIZAR', 'TRG_VENTA_INSERTAR', 'TRG_VENTA_ACTUALIZAR',
                            'TRG_ENCARGO', 'TRG_MOVIMIENTO_EXISTENCIA',
                            'TRG_PRODUCCION_INSUMO_EXISTENCIA')
     AND EXISTS (SELECT 1 FROM user_objects o
                  WHERE o.object_name = t.trigger_name AND o.status = 'VALID');
  marcar('Los 6 triggers son válidos y están habilitados', v_numero = 6, 'hay ' || v_numero);

  SELECT COUNT(*) INTO v_numero FROM user_objects
   WHERE object_type = 'PROCEDURE' AND status = 'VALID'
     AND object_name IN ('CERRAR_TURNO', 'CANCELAR_ENCARGO');
  marcar('Los 2 procedimientos son válidos', v_numero = 2, 'hay ' || v_numero);

  SELECT COUNT(*) INTO v_numero FROM user_objects
   WHERE object_type = 'VIEW' AND status = 'VALID'
     AND object_name IN ('V_CORTE_CAJA', 'V_VENTAS_POR_DIA', 'V_VENTAS_POR_PRODUCTO',
                         'V_COTEJO_PAN', 'V_INVENTARIO_INSUMOS', 'V_CANCELACIONES',
                         'V_ENCARGOS_PENDIENTES');
  marcar('Las 7 vistas son válidas', v_numero = 7, 'hay ' || v_numero);

  SELECT COUNT(*) INTO v_numero FROM user_indexes
   WHERE index_name = 'UX_TURNO_ABIERTO' AND uniqueness = 'UNIQUE';
  marcar('Existe el índice único UX_TURNO_ABIERTO', v_numero = 1);

  SELECT COUNT(*) INTO v_numero FROM user_cons_columns
   WHERE constraint_name = 'UQ_CONTEO_FECHA_PRODUCTO' AND column_name IN ('FECHA', 'ID_PRODUCTO');
  marcar('CONTEO_CIERRE es único por (fecha, id_producto)', v_numero = 2);

  DBMS_OUTPUT.PUT_LINE('=== 2. Reportes con los datos de prueba ===');

  SELECT COUNT(*) INTO v_numero FROM V_CORTE_CAJA
   WHERE (id_turno = 1 AND efectivo_esperado = 1610 AND fondo_final = 1600 AND diferencia = -10)
      OR (id_turno = 2 AND efectivo_esperado = 1500 AND fondo_final = 1500 AND diferencia = 0);
  marcar('Corte: turno 1 esperado 1610 y diferencia -10; turno 2 esperado 1500 y diferencia 0',
         v_numero = 2);

  SELECT COUNT(*) INTO v_numero FROM V_VENTAS_POR_DIA
   WHERE (dia = DATE '2026-10-05' AND total = 1110 AND total_encargos = 600)
      OR (dia = DATE '2026-10-06' AND total = 1000 AND total_mostrador = 480);
  marcar('Ventas por día: 5 oct 1110 (encargos 600); 6 oct 1000 (mostrador 480)', v_numero = 2);

  SELECT COUNT(*) INTO v_numero
    FROM (SELECT producto, SUM(piezas) piezas FROM V_VENTAS_POR_PRODUCTO GROUP BY producto)
   WHERE (producto = 'Bolillo' AND piezas = 150)
      OR (producto = 'Concha' AND piezas = 115)
      OR (producto = 'Pastel tres leches' AND piezas = 1);
  SELECT COUNT(DISTINCT producto) INTO v_numero2 FROM V_VENTAS_POR_PRODUCTO;
  marcar('Más vendidos: Bolillo 150, Concha 115, Pastel tres leches 1',
         v_numero = 3 AND v_numero2 = 3);

  SELECT COUNT(*) INTO v_numero
    FROM (SELECT dia, SUM(sobrante_esperado) esperado, SUM(sobrante_contado) contado,
                 SUM(diferencia) diferencia
            FROM V_COTEJO_PAN GROUP BY dia)
   WHERE (dia = DATE '2026-10-05' AND esperado = 75 AND contado = 73 AND diferencia = 2)
      OR (dia = DATE '2026-10-06' AND diferencia = 0);
  marcar('Cotejo: 5 oct esperado 75, contado 73, faltan 2; 6 oct diferencia 0', v_numero = 2);

  SELECT COUNT(*) INTO v_numero FROM V_INVENTARIO_INSUMOS WHERE cuadra = 'No';
  marcar('Inventario: todos los insumos cuadran', v_numero = 0, v_numero || ' no cuadran');
  marcar('Inventario: harina en 22.600 kg', existencia('Harina de trigo') = 22.6,
         'hay ' || existencia('Harina de trigo'));

  SELECT COUNT(*) INTO v_numero FROM V_CANCELACIONES;
  SELECT COUNT(*) INTO v_numero2 FROM V_CANCELACIONES
   WHERE (tipo = 'venta' AND folio = 4) OR (tipo = 'encargo' AND folio = 3);
  marcar('Cancelaciones: venta 4 y encargo 3', v_numero = 2 AND v_numero2 = 2);

  SELECT estado INTO v_texto FROM VENTA WHERE id_venta = 8;
  marcar('El encargo 3 se canceló con el turno cerrado y su venta 8 sigue completada',
         v_texto = 'completada');

  SELECT COUNT(*) INTO v_numero FROM V_ENCARGOS_PENDIENTES;
  SELECT COUNT(*) INTO v_numero2 FROM V_ENCARGOS_PENDIENTES
   WHERE id_encargo = 2 AND TRUNC(fecha_encargo) = DATE '2026-10-08'
     AND productos = '1 x Pastel tres leches';
  marcar('Pendientes: encargo 2, pastel tres leches para el 8 oct', v_numero = 1 AND v_numero2 = 1);

  DBMS_OUTPUT.PUT_LINE('=== 3. Turnos de caja ===');

  -- RN-01: solo un turno abierto
  SAVEPOINT caso;
  BEGIN
    v_turno := abrir_turno(v_cajero);
    v_turno := abrir_turno(v_admin);
    marcar('RN-01 Abrir un segundo turno se rechaza', FALSE, 'se abrieron dos turnos');
  EXCEPTION WHEN OTHERS THEN
    esperar_error('RN-01 Abrir un segundo turno se rechaza', -1, SQLCODE, SQLERRM);
  END;
  ROLLBACK TO caso;

  -- RN-05: un turno cerrado no se modifica
  SAVEPOINT caso;
  BEGIN
    UPDATE TURNO_CAJA SET fondo_final = 1610 WHERE id_turno = 1;
    marcar('RN-05 Un turno cerrado no se modifica', FALSE, 'se modificó');
  EXCEPTION WHEN OTHERS THEN
    esperar_error('RN-05 Un turno cerrado no se modifica', -20002, SQLCODE, SQLERRM);
  END;
  ROLLBACK TO caso;

  -- RN-04: fecha de cierre y fondo final van juntos
  SAVEPOINT caso;
  BEGIN
    v_turno := abrir_turno(v_cajero);
    UPDATE TURNO_CAJA SET fecha_cierre = SYSDATE WHERE id_turno = v_turno;
    marcar('RN-04 No se cierra un turno sin fondo final', FALSE, 'se cerró');
  EXCEPTION WHEN OTHERS THEN
    esperar_error('RN-04 No se cierra un turno sin fondo final', -2290, SQLCODE, SQLERRM);
  END;
  ROLLBACK TO caso;

  -- RN-03: cerrar un turno ajeno SIN ser administrador
  SAVEPOINT caso;
  BEGIN
    v_turno := abrir_turno(v_cajero);
    CERRAR_TURNO(v_turno, v_panadero, 500);
    marcar('RN-03 Un no administrador no cierra un turno ajeno', FALSE, 'lo cerró');
  EXCEPTION WHEN OTHERS THEN
    esperar_error('RN-03 Un no administrador no cierra un turno ajeno', -20012, SQLCODE, SQLERRM);
  END;
  ROLLBACK TO caso;

  -- RN-03 y RN-04: cerrar un turno ajeno SIENDO administrador.
  -- Abrir con $500, vender $100 y cerrar con $590: esperado $600,
  -- diferencia -$10, a nombre del cajero que lo abrió.
  SAVEPOINT caso;
  BEGIN
    v_turno := abrir_turno(v_cajero);
    v_venta := nueva_venta(v_turno, 26, 2);          -- 26 x $3 + 2 x $11 = $100
    CERRAR_TURNO(v_turno, v_admin, 590);
    SELECT COUNT(*) INTO v_numero FROM V_CORTE_CAJA
     WHERE id_turno = v_turno AND id_empleado = v_cajero AND estado = 'cerrado'
       AND efectivo_esperado = 600 AND diferencia = -10;
    marcar('RN-03 El administrador cierra un turno ajeno; diferencia -10 a nombre del cajero',
           v_numero = 1);
  EXCEPTION WHEN OTHERS THEN
    marcar('RN-03 El administrador cierra un turno ajeno; diferencia -10 a nombre del cajero',
           FALSE, SQLERRM);
  END;
  ROLLBACK TO caso;

  -- El dueño cierra su propio turno
  SAVEPOINT caso;
  BEGIN
    v_turno := abrir_turno(v_cajero);
    CERRAR_TURNO(v_turno, v_cajero, 500);
    SELECT COUNT(*) INTO v_numero FROM TURNO_CAJA
     WHERE id_turno = v_turno AND fecha_cierre IS NOT NULL AND fondo_final = 500;
    marcar('RN-03 El cajero cierra su propio turno', v_numero = 1);
  EXCEPTION WHEN OTHERS THEN
    marcar('RN-03 El cajero cierra su propio turno', FALSE, SQLERRM);
  END;
  ROLLBACK TO caso;

  -- Un turno ya cerrado no se vuelve a cerrar
  SAVEPOINT caso;
  BEGIN
    CERRAR_TURNO(1, v_admin, 1610);
    marcar('RN-05 CERRAR_TURNO rechaza un turno ya cerrado', FALSE, 'lo volvió a cerrar');
  EXCEPTION WHEN OTHERS THEN
    esperar_error('RN-05 CERRAR_TURNO rechaza un turno ya cerrado', -20002, SQLCODE, SQLERRM);
  END;
  ROLLBACK TO caso;

  DBMS_OUTPUT.PUT_LINE('=== 4. Ventas ===');

  -- RN-02: sin turno abierto no se vende
  SAVEPOINT caso;
  BEGIN
    v_venta := nueva_venta(1, 1, 0);
    marcar('RN-02 No se vende en un turno cerrado', FALSE, 'se registró');
  EXCEPTION WHEN OTHERS THEN
    esperar_error('RN-02 No se vende en un turno cerrado', -20003, SQLCODE, SQLERRM);
  END;
  ROLLBACK TO caso;

  -- RN-08: un cajero no cancela ventas
  SAVEPOINT caso;
  BEGIN
    v_turno := abrir_turno(v_cajero);
    v_venta := nueva_venta(v_turno, 1, 0);
    UPDATE VENTA SET estado = 'cancelada', id_empleado_cancela = v_cajero
     WHERE id_venta = v_venta;
    marcar('RN-08 Un cajero no puede cancelar una venta', FALSE, 'la canceló');
  EXCEPTION WHEN OTHERS THEN
    esperar_error('RN-08 Un cajero no puede cancelar una venta', -20005, SQLCODE, SQLERRM);
  END;
  ROLLBACK TO caso;

  -- RN-08 y RN-09: el administrador cancela y la venta deja de contar en el corte
  SAVEPOINT caso;
  BEGIN
    v_turno := abrir_turno(v_cajero);
    v_venta := nueva_venta(v_turno, 10, 0);          -- $30
    v_venta := nueva_venta(v_turno, 0, 1);           -- $11, esta se cancela
    UPDATE VENTA SET estado = 'cancelada', id_empleado_cancela = v_admin
     WHERE id_venta = v_venta;
    SELECT COUNT(*) INTO v_numero FROM V_CORTE_CAJA
     WHERE id_turno = v_turno AND efectivo_esperado = 530 AND num_canceladas = 1;
    marcar('RN-08 El administrador cancela una venta y deja de contar en el corte', v_numero = 1);
  EXCEPTION WHEN OTHERS THEN
    marcar('RN-08 El administrador cancela una venta y deja de contar en el corte', FALSE, SQLERRM);
  END;
  ROLLBACK TO caso;

  -- RN-08: no se cancela una venta de un turno cerrado
  SAVEPOINT caso;
  BEGIN
    UPDATE VENTA SET estado = 'cancelada', id_empleado_cancela = v_admin WHERE id_venta = 1;
    marcar('RN-08 No se cancela una venta de un turno cerrado', FALSE, 'la canceló');
  EXCEPTION WHEN OTHERS THEN
    esperar_error('RN-08 No se cancela una venta de un turno cerrado', -20006, SQLCODE, SQLERRM);
  END;
  ROLLBACK TO caso;

  -- RN-08: una venta solo cambia para cancelarse
  SAVEPOINT caso;
  BEGIN
    v_turno := abrir_turno(v_cajero);
    v_venta := nueva_venta(v_turno, 1, 0);
    UPDATE VENTA SET total = 1 WHERE id_venta = v_venta;
    marcar('RN-09 El total de una venta no se modifica', FALSE, 'se modificó');
  EXCEPTION WHEN OTHERS THEN
    esperar_error('RN-09 El total de una venta no se modifica', -20004, SQLCODE, SQLERRM);
  END;
  ROLLBACK TO caso;

  -- RN-09: ninguna venta se borra
  SAVEPOINT caso;
  BEGIN
    DELETE FROM VENTA WHERE id_venta = 1;
    marcar('RN-09 Una venta no se borra', FALSE, 'se borró');
  EXCEPTION WHEN OTHERS THEN
    esperar_error('RN-09 Una venta no se borra', -2292, SQLCODE, SQLERRM);
  END;
  ROLLBACK TO caso;

  -- RN-07: si cambia el precio, la venta anterior no cambia
  SAVEPOINT caso;
  BEGIN
    UPDATE PRODUCTO SET precio = 4 WHERE nombre = 'Bolillo';
    SELECT COUNT(*) INTO v_numero FROM DETALLE_VENTA d JOIN VENTA v ON v.id_venta = d.id_venta
     WHERE d.id_venta = 1 AND d.id_producto = v_bolillo
       AND d.precio_unitario = 3 AND v.total = 170;
    marcar('RN-07 Cambiar el precio no cambia las ventas anteriores', v_numero = 1);
  EXCEPTION WHEN OTHERS THEN
    marcar('RN-07 Cambiar el precio no cambia las ventas anteriores', FALSE, SQLERRM);
  END;
  ROLLBACK TO caso;

  -- RN-22: vender más de lo producido no se bloquea
  SAVEPOINT caso;
  BEGIN
    v_turno := abrir_turno(v_cajero);
    v_venta := nueva_venta(v_turno, 500, 0);
    marcar('RN-22 Vender más piezas de las producidas no se bloquea', v_venta IS NOT NULL);
  EXCEPTION WHEN OTHERS THEN
    marcar('RN-22 Vender más piezas de las producidas no se bloquea', FALSE, SQLERRM);
  END;
  ROLLBACK TO caso;

  DBMS_OUTPUT.PUT_LINE('=== 5. Encargos ===');

  -- RN-17: las credenciales de un cajero no autorizan
  SAVEPOINT caso;
  BEGIN
    v_turno := abrir_turno(v_cajero);
    v_venta := nueva_venta(v_turno, 10, 0);
    v_encargo := nuevo_encargo(v_venta, v_cajero);
    marcar('RN-17 Un cajero no puede autorizar un encargo', FALSE, 'lo autorizó');
  EXCEPTION WHEN OTHERS THEN
    esperar_error('RN-17 Un cajero no puede autorizar un encargo', -20005, SQLCODE, SQLERRM);
  END;
  ROLLBACK TO caso;

  -- RN-17: el encargo se paga con una venta del turno abierto
  SAVEPOINT caso;
  BEGIN
    v_encargo := nuevo_encargo(1, v_admin);
    marcar('RN-17 No se paga un encargo con una venta de un turno cerrado', FALSE, 'se registró');
  EXCEPTION WHEN OTHERS THEN
    esperar_error('RN-17 No se paga un encargo con una venta de un turno cerrado', -20008, SQLCODE, SQLERRM);
  END;
  ROLLBACK TO caso;

  -- RN-17: registro correcto (venta + encargo)
  SAVEPOINT caso;
  BEGIN
    v_turno := abrir_turno(v_cajero);
    v_venta := nueva_venta(v_turno, 10, 0);
    v_encargo := nuevo_encargo(v_venta, v_admin);
    SELECT COUNT(*) INTO v_numero FROM ENCARGO
     WHERE id_encargo = v_encargo AND estado = 'pendiente';
    marcar('RN-17 Un encargo autorizado por el administrador queda pendiente', v_numero = 1);
  EXCEPTION WHEN OTHERS THEN
    marcar('RN-17 Un encargo autorizado por el administrador queda pendiente', FALSE, SQLERRM);
  END;
  ROLLBACK TO caso;

  -- RN-08 y RN-20: la venta de un encargo no se cancela directamente
  SAVEPOINT caso;
  BEGIN
    v_turno := abrir_turno(v_cajero);
    v_venta := nueva_venta(v_turno, 10, 0);
    v_encargo := nuevo_encargo(v_venta, v_admin);
    UPDATE VENTA SET estado = 'cancelada', id_empleado_cancela = v_admin
     WHERE id_venta = v_venta;
    marcar('RN-08 Se rechaza cancelar directamente la venta de un encargo', FALSE, 'la canceló');
  EXCEPTION WHEN OTHERS THEN
    esperar_error('RN-08 Se rechaza cancelar directamente la venta de un encargo', -20007, SQLCODE, SQLERRM);
  END;
  ROLLBACK TO caso;

  -- RN-20: cancelar un encargo con el turno ABIERTO cancela también su venta
  SAVEPOINT caso;
  BEGIN
    v_turno := abrir_turno(v_cajero);
    v_venta := nueva_venta(v_turno, 10, 0);          -- $30
    v_encargo := nuevo_encargo(v_venta, v_admin);
    CANCELAR_ENCARGO(v_encargo, v_admin);
    SELECT COUNT(*) INTO v_numero
      FROM ENCARGO e JOIN VENTA v ON v.id_venta = e.id_venta
     WHERE e.id_encargo = v_encargo
       AND e.estado = 'cancelado' AND e.id_empleado_cancela = v_admin
       AND v.estado = 'cancelada' AND v.id_empleado_cancela = v_admin;
    SELECT efectivo_esperado INTO v_numero2 FROM V_CORTE_CAJA WHERE id_turno = v_turno;
    marcar('RN-20 Cancelar con el turno abierto cancela el encargo y su venta',
           v_numero = 1 AND v_numero2 = 500);
  EXCEPTION WHEN OTHERS THEN
    marcar('RN-20 Cancelar con el turno abierto cancela el encargo y su venta', FALSE, SQLERRM);
  END;
  ROLLBACK TO caso;

  -- RN-20: cancelar un encargo con el turno CERRADO no cambia la venta ni el corte
  SAVEPOINT caso;
  BEGIN
    v_turno := abrir_turno(v_cajero);
    v_venta := nueva_venta(v_turno, 10, 0);          -- $30
    v_encargo := nuevo_encargo(v_venta, v_admin);
    CERRAR_TURNO(v_turno, v_cajero, 530);
    CANCELAR_ENCARGO(v_encargo, v_admin);
    SELECT COUNT(*) INTO v_numero
      FROM ENCARGO e JOIN VENTA v ON v.id_venta = e.id_venta
     WHERE e.id_encargo = v_encargo
       AND e.estado = 'cancelado'
       AND v.estado = 'completada' AND v.id_empleado_cancela IS NULL;
    SELECT diferencia INTO v_numero2 FROM V_CORTE_CAJA WHERE id_turno = v_turno;
    marcar('RN-20 Cancelar con el turno cerrado no cambia la venta ni el corte',
           v_numero = 1 AND v_numero2 = 0);
  EXCEPTION WHEN OTHERS THEN
    marcar('RN-20 Cancelar con el turno cerrado no cambia la venta ni el corte', FALSE, SQLERRM);
  END;
  ROLLBACK TO caso;

  -- RN-18: solo un administrador cancela encargos
  SAVEPOINT caso;
  BEGIN
    CANCELAR_ENCARGO(2, v_cajero);
    marcar('RN-18 Un cajero no puede cancelar un encargo', FALSE, 'lo canceló');
  EXCEPTION WHEN OTHERS THEN
    esperar_error('RN-18 Un cajero no puede cancelar un encargo', -20005, SQLCODE, SQLERRM);
  END;
  ROLLBACK TO caso;

  -- RN-18: un encargo entregado ya no se cancela
  SAVEPOINT caso;
  BEGIN
    CANCELAR_ENCARGO(1, v_admin);
    marcar('RN-18 Un encargo entregado no se cancela', FALSE, 'lo canceló');
  EXCEPTION WHEN OTHERS THEN
    esperar_error('RN-18 Un encargo entregado no se cancela', -20009, SQLCODE, SQLERRM);
  END;
  ROLLBACK TO caso;

  -- RN-18: entregar guarda quién entregó
  SAVEPOINT caso;
  BEGIN
    UPDATE ENCARGO SET estado = 'entregado', id_empleado_entrega = v_cajero WHERE id_encargo = 2;
    SELECT COUNT(*) INTO v_numero FROM ENCARGO
     WHERE id_encargo = 2 AND estado = 'entregado' AND id_empleado_entrega = v_cajero;
    marcar('RN-18 Entregar un encargo guarda quién lo entregó', v_numero = 1);
  EXCEPTION WHEN OTHERS THEN
    marcar('RN-18 Entregar un encargo guarda quién lo entregó', FALSE, SQLERRM);
  END;
  ROLLBACK TO caso;

  -- RN-18: no se entrega sin decir quién entregó
  SAVEPOINT caso;
  BEGIN
    UPDATE ENCARGO SET estado = 'entregado' WHERE id_encargo = 2;
    marcar('RN-18 No se entrega un encargo sin el empleado que entrega', FALSE, 'se entregó');
  EXCEPTION WHEN OTHERS THEN
    esperar_error('RN-18 No se entrega un encargo sin el empleado que entrega', -2290, SQLCODE, SQLERRM);
  END;
  ROLLBACK TO caso;

  DBMS_OUTPUT.PUT_LINE('=== 6. Insumos y producción ===');

  -- RN-13: una compra sube la existencia
  SAVEPOINT caso;
  BEGIN
    INSERT INTO MOVIMIENTO_INSUMO (id_insumo, id_empleado, tipo, cantidad)
    VALUES (v_harina, v_admin, 'compra', 5);
    marcar('RN-13 Una compra de 5 kg sube la existencia 5 kg', existencia('Harina de trigo') = 27.6);
  EXCEPTION WHEN OTHERS THEN
    marcar('RN-13 Una compra de 5 kg sube la existencia 5 kg', FALSE, SQLERRM);
  END;
  ROLLBACK TO caso;

  -- RN-14: un ajuste baja la existencia
  SAVEPOINT caso;
  BEGIN
    INSERT INTO MOVIMIENTO_INSUMO (id_insumo, id_empleado, tipo, cantidad, motivo)
    VALUES (v_harina, v_admin, 'ajuste', 1, 'Prueba');
    marcar('RN-14 Un ajuste de 1 kg baja la existencia 1 kg', existencia('Harina de trigo') = 21.6);
  EXCEPTION WHEN OTHERS THEN
    marcar('RN-14 Un ajuste de 1 kg baja la existencia 1 kg', FALSE, SQLERRM);
  END;
  ROLLBACK TO caso;

  -- RN-14: un ajuste sin motivo se rechaza
  SAVEPOINT caso;
  BEGIN
    INSERT INTO MOVIMIENTO_INSUMO (id_insumo, id_empleado, tipo, cantidad)
    VALUES (v_harina, v_admin, 'ajuste', 1);
    marcar('RN-14 Un ajuste sin motivo se rechaza', FALSE, 'se registró');
  EXCEPTION WHEN OTHERS THEN
    esperar_error('RN-14 Un ajuste sin motivo se rechaza', -2290, SQLCODE, SQLERRM);
  END;
  ROLLBACK TO caso;

  -- RN-12: un ajuste mayor que la existencia se rechaza y no cambia nada
  SAVEPOINT caso;
  BEGIN
    INSERT INTO MOVIMIENTO_INSUMO (id_insumo, id_empleado, tipo, cantidad, motivo)
    VALUES (v_harina, v_admin, 'ajuste', 100, 'Prueba');
    marcar('RN-12 Un ajuste mayor que la existencia se rechaza', FALSE, 'se registró');
  EXCEPTION WHEN OTHERS THEN
    v_numero := SQLCODE;
    v_texto  := SUBSTR(SQLERRM, 1, 100);
    marcar('RN-12 Un ajuste mayor que la existencia se rechaza y la existencia no cambia',
           v_numero = -20011 AND existencia('Harina de trigo') = 22.6, v_texto);
  END;
  ROLLBACK TO caso;

  -- RN-11: una producción descuenta sus insumos
  SAVEPOINT caso;
  BEGIN
    INSERT INTO PRODUCCION (id_producto, id_empleado, piezas)
    VALUES (v_bolillo, v_panadero, 20)
    RETURNING id_produccion INTO v_produccion;
    INSERT INTO PRODUCCION_INSUMO (id_produccion, id_insumo, cantidad)
    VALUES (v_produccion, v_harina, 2);
    INSERT INTO PRODUCCION_INSUMO (id_produccion, id_insumo, cantidad)
    VALUES (v_produccion, v_levadura, 40);
    marcar('RN-11 La producción descuenta todos sus insumos',
           existencia('Harina de trigo') = 20.6 AND existencia('Levadura') = 382);
  EXCEPTION WHEN OTHERS THEN
    marcar('RN-11 La producción descuenta todos sus insumos', FALSE, SQLERRM);
  END;
  ROLLBACK TO caso;

  -- RN-12: si un insumo no alcanza, no se guarda nada (la aplicación
  -- deshace la transacción completa; aquí se imita con el SAVEPOINT)
  SAVEPOINT caso;
  BEGIN
    INSERT INTO PRODUCCION (id_producto, id_empleado, piezas)
    VALUES (v_concha, v_panadero, 20)
    RETURNING id_produccion INTO v_produccion;
    INSERT INTO PRODUCCION_INSUMO (id_produccion, id_insumo, cantidad)
    VALUES (v_produccion, v_harina, 2);
    INSERT INTO PRODUCCION_INSUMO (id_produccion, id_insumo, cantidad)
    VALUES (v_produccion, v_huevo, 1000);
    marcar('RN-12 Una producción con un insumo insuficiente se rechaza', FALSE, 'se registró');
  EXCEPTION WHEN OTHERS THEN
    v_numero := SQLCODE;
    v_texto  := SUBSTR(SQLERRM, 1, 100);
    ROLLBACK TO caso;
    marcar('RN-12 Una producción con un insumo insuficiente se rechaza y no descuenta nada',
           v_numero = -20011 AND INSTR(v_texto, 'Huevo') > 0
           AND existencia('Harina de trigo') = 22.6 AND existencia('Huevo') = 156, v_texto);
  END;
  ROLLBACK TO caso;

  DBMS_OUTPUT.PUT_LINE('=== 7. Conteo de cierre ===');

  -- RN-16: un solo conteo por producto y día
  SAVEPOINT caso;
  BEGIN
    INSERT INTO CONTEO_CIERRE (id_empleado, id_producto, fecha, sobrante)
    VALUES (v_panadero, v_bolillo, DATE '2026-10-05', 5);
    marcar('RN-16 Un segundo conteo del mismo producto y día se rechaza', FALSE, 'se registró');
  EXCEPTION WHEN OTHERS THEN
    esperar_error('RN-16 Un segundo conteo del mismo producto y día se rechaza', -1, SQLCODE, SQLERRM);
  END;
  ROLLBACK TO caso;

  -- La fecha del conteo es un día sin hora
  SAVEPOINT caso;
  BEGIN
    INSERT INTO CONTEO_CIERRE (id_empleado, id_producto, fecha, sobrante)
    VALUES (v_panadero, v_bolillo, TO_DATE('2026-10-07 18:30', 'YYYY-MM-DD HH24:MI'), 5);
    marcar('RN-16 La fecha del conteo no lleva hora', FALSE, 'se registró');
  EXCEPTION WHEN OTHERS THEN
    esperar_error('RN-16 La fecha del conteo no lleva hora', -2290, SQLCODE, SQLERRM);
  END;
  ROLLBACK TO caso;

  DBMS_OUTPUT.PUT_LINE('=== 8. Catálogo y empleados ===');

  -- RN-21: no se borra lo que tiene movimientos
  SAVEPOINT caso;
  BEGIN
    DELETE FROM PRODUCTO WHERE nombre = 'Bolillo';
    marcar('RN-21 No se elimina un producto ya vendido', FALSE, 'se eliminó');
  EXCEPTION WHEN OTHERS THEN
    esperar_error('RN-21 No se elimina un producto ya vendido', -2292, SQLCODE, SQLERRM);
  END;
  ROLLBACK TO caso;

  SAVEPOINT caso;
  BEGIN
    DELETE FROM CATEGORIA WHERE nombre = 'Pan dulce';
    marcar('RN-21 No se elimina una categoría con productos', FALSE, 'se eliminó');
  EXCEPTION WHEN OTHERS THEN
    esperar_error('RN-21 No se elimina una categoría con productos', -2292, SQLCODE, SQLERRM);
  END;
  ROLLBACK TO caso;

  SAVEPOINT caso;
  BEGIN
    DELETE FROM EMPLEADO WHERE id_empleado = v_cajero;
    marcar('RN-21 No se elimina un empleado con operaciones', FALSE, 'se eliminó');
  EXCEPTION WHEN OTHERS THEN
    esperar_error('RN-21 No se elimina un empleado con operaciones', -2292, SQLCODE, SQLERRM);
  END;
  ROLLBACK TO caso;

  SAVEPOINT caso;
  BEGIN
    INSERT INTO CATEGORIA (nombre) VALUES ('Categoría temporal');
    DELETE FROM CATEGORIA WHERE nombre = 'Categoría temporal';
    marcar('RN-21 Una categoría sin productos sí se elimina', SQL%ROWCOUNT = 1);
  EXCEPTION WHEN OTHERS THEN
    marcar('RN-21 Una categoría sin productos sí se elimina', FALSE, SQLERRM);
  END;
  ROLLBACK TO caso;

  -- Restricciones del catálogo y de empleados
  SAVEPOINT caso;
  BEGIN
    UPDATE PRODUCTO SET precio = -1 WHERE nombre = 'Concha';
    marcar('Un precio negativo se rechaza', FALSE, 'se guardó');
  EXCEPTION WHEN OTHERS THEN
    esperar_error('Un precio negativo se rechaza', -2290, SQLCODE, SQLERRM);
  END;
  ROLLBACK TO caso;

  SAVEPOINT caso;
  BEGIN
    INSERT INTO PRODUCTO (id_categoria, nombre, precio)
    SELECT id_categoria, 'Concha', 12 FROM CATEGORIA WHERE nombre = 'Pan dulce';
    marcar('Un nombre de producto repetido se rechaza', FALSE, 'se guardó');
  EXCEPTION WHEN OTHERS THEN
    esperar_error('Un nombre de producto repetido se rechaza', -1, SQLCODE, SQLERRM);
  END;
  ROLLBACK TO caso;

  SAVEPOINT caso;
  BEGIN
    INSERT INTO EMPLEADO (nombre, ap_paterno, rol, usuario, contrasena)
    VALUES ('Prueba', 'Prueba', 'cajero', 'Mayusculas', 'hash');
    marcar('El usuario se guarda en minúsculas', FALSE, 'se guardó');
  EXCEPTION WHEN OTHERS THEN
    esperar_error('El usuario se guarda en minúsculas', -2290, SQLCODE, SQLERRM);
  END;
  ROLLBACK TO caso;

  SAVEPOINT caso;
  BEGIN
    INSERT INTO EMPLEADO (nombre, ap_paterno, rol, usuario, contrasena)
    VALUES ('Prueba', 'Prueba', 'gerente', 'gerente', 'hash');
    marcar('Un rol fuera de la lista se rechaza', FALSE, 'se guardó');
  EXCEPTION WHEN OTHERS THEN
    esperar_error('Un rol fuera de la lista se rechaza', -2290, SQLCODE, SQLERRM);
  END;
  ROLLBACK TO caso;

  marcar('ES_ADMINISTRADOR distingue al administrador del cajero',
         ES_ADMINISTRADOR(v_admin) AND NOT ES_ADMINISTRADOR(v_cajero));

  -- ---------------------------------------------------------------
  ROLLBACK;
  DBMS_OUTPUT.PUT_LINE('==========================================');
  DBMS_OUTPUT.PUT_LINE('Resultado: ' || v_ok || ' OK, ' || v_fallo || ' FALLO');
  DBMS_OUTPUT.PUT_LINE('Se hizo ROLLBACK: la base quedó sin cambios.');
EXCEPTION
  WHEN NO_DATA_FOUND THEN
    ROLLBACK;
    DBMS_OUTPUT.PUT_LINE('FALLO  No se encontraron los datos de prueba. Ejecuta 01, 02 y 03 antes.');
END;
/
