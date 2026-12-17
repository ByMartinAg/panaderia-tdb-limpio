-- =====================================================================
-- 01_esquema.sql
-- Crea el esquema completo del punto de venta de la panadería.
--
-- Conectado como: PANADERIA, a FREEPDB1. Ejecutar con F5 (como script).
-- Se puede volver a ejecutar: primero borra todo lo anterior.
--
-- Contenido (docs/base.md, sección 10):
--   * 12 tablas y 20 llaves foráneas
--   * Restricciones CHECK / UNIQUE e índices (incluye UX_TURNO_ABIERTO)
--   * 1 función:        ES_ADMINISTRADOR
--   * 6 triggers:       TRG_TURNO_ACTUALIZAR, TRG_VENTA_INSERTAR,
--                       TRG_VENTA_ACTUALIZAR, TRG_ENCARGO,
--                       TRG_MOVIMIENTO_EXISTENCIA,
--                       TRG_PRODUCCION_INSUMO_EXISTENCIA
--   * 2 procedimientos: CERRAR_TURNO, CANCELAR_ENCARGO
--   Las 7 vistas de reportes están en 03_reportes.sql.
--
-- Errores propios (RAISE_APPLICATION_ERROR). El servidor Flask muestra
-- el texto tal cual, así que cada mensaje está escrito para el usuario:
--   -20001  El turno no existe
--   -20002  Un turno cerrado no se modifica (RN-05)
--   -20003  No hay turno abierto para la venta (RN-02)
--   -20004  Una venta solo cambia para cancelarse (RN-08, RN-09)
--   -20005  Solo un administrador cancela o autoriza (RN-08, RN-17, RN-18)
--   -20006  No se cancela una venta de un turno cerrado (RN-08)
--   -20007  La venta paga un encargo: se cancela el encargo (RN-08, RN-20)
--   -20008  El encargo necesita una venta completada del turno abierto (RN-17)
--   -20009  Solo se modifican encargos pendientes (RN-18)
--   -20010  El encargo no existe
--   -20011  No alcanza la existencia de un insumo (RN-12)
--   -20012  Solo el dueño del turno o un administrador lo cierra (RN-03)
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

-- ---------------------------------------------------------------------
-- 0. Borrar lo anterior (si existe). Las vistas se borran también,
--    porque dependen de las tablas; 03_reportes.sql las vuelve a crear.
-- ---------------------------------------------------------------------
DECLARE
  PROCEDURE borrar(p_sql VARCHAR2) IS
  BEGIN
    EXECUTE IMMEDIATE p_sql;
  EXCEPTION
    WHEN OTHERS THEN
      -- -942: la tabla o vista no existe; -4043: el objeto no existe
      IF SQLCODE NOT IN (-942, -4043) THEN
        RAISE;
      END IF;
  END;
BEGIN
  FOR v IN (SELECT 'V_CORTE_CAJA' nombre FROM dual UNION ALL
            SELECT 'V_VENTAS_POR_DIA' FROM dual UNION ALL
            SELECT 'V_VENTAS_POR_PRODUCTO' FROM dual UNION ALL
            SELECT 'V_COTEJO_PAN' FROM dual UNION ALL
            SELECT 'V_INVENTARIO_INSUMOS' FROM dual UNION ALL
            SELECT 'V_CANCELACIONES' FROM dual UNION ALL
            SELECT 'V_ENCARGOS_PENDIENTES' FROM dual) LOOP
    borrar('DROP VIEW ' || v.nombre);
  END LOOP;

  borrar('DROP PROCEDURE CANCELAR_ENCARGO');
  borrar('DROP PROCEDURE CERRAR_TURNO');
  borrar('DROP FUNCTION ES_ADMINISTRADOR');

  -- Tablas en orden inverso a sus dependencias (hijas primero)
  borrar('DROP TABLE CONTEO_CIERRE PURGE');
  borrar('DROP TABLE PRODUCCION_INSUMO PURGE');
  borrar('DROP TABLE PRODUCCION PURGE');
  borrar('DROP TABLE MOVIMIENTO_INSUMO PURGE');
  borrar('DROP TABLE INSUMO PURGE');
  borrar('DROP TABLE ENCARGO PURGE');
  borrar('DROP TABLE DETALLE_VENTA PURGE');
  borrar('DROP TABLE VENTA PURGE');
  borrar('DROP TABLE TURNO_CAJA PURGE');
  borrar('DROP TABLE EMPLEADO PURGE');
  borrar('DROP TABLE PRODUCTO PURGE');
  borrar('DROP TABLE CATEGORIA PURGE');

  DBMS_OUTPUT.PUT_LINE('Objetos anteriores borrados.');
END;
/

-- ---------------------------------------------------------------------
-- 1. Tablas
--    Convenciones: textos VARCHAR2(n CHAR), dinero NUMBER(10,2),
--    cantidades de insumo NUMBER(10,3), piezas NUMBER(6), fechas DATE.
--    Las llaves foráneas no llevan ON DELETE: Oracle impide borrar un
--    registro que tiene hijos (RN-21).
-- ---------------------------------------------------------------------

-- 1. CATEGORIA
CREATE TABLE CATEGORIA (
  id_categoria NUMBER(10) GENERATED ALWAYS AS IDENTITY,
  nombre       VARCHAR2(40 CHAR) NOT NULL,
  CONSTRAINT PK_CATEGORIA        PRIMARY KEY (id_categoria),
  CONSTRAINT UQ_CATEGORIA_NOMBRE UNIQUE (nombre)
);

-- 2. PRODUCTO
CREATE TABLE PRODUCTO (
  id_producto  NUMBER(10) GENERATED ALWAYS AS IDENTITY,
  id_categoria NUMBER(10)        NOT NULL,
  nombre       VARCHAR2(60 CHAR) NOT NULL,
  precio       NUMBER(10,2)      NOT NULL,
  CONSTRAINT PK_PRODUCTO           PRIMARY KEY (id_producto),
  CONSTRAINT UQ_PRODUCTO_NOMBRE    UNIQUE (nombre),
  CONSTRAINT CK_PRODUCTO_PRECIO    CHECK (precio >= 0),
  CONSTRAINT FK_PRODUCTO_CATEGORIA FOREIGN KEY (id_categoria)
    REFERENCES CATEGORIA (id_categoria)                          -- FK 1 "agrupa"
);

-- 3. EMPLEADO
CREATE TABLE EMPLEADO (
  id_empleado NUMBER(10) GENERATED ALWAYS AS IDENTITY,
  nombre      VARCHAR2(40 CHAR)  NOT NULL,
  ap_paterno  VARCHAR2(40 CHAR)  NOT NULL,
  ap_materno  VARCHAR2(40 CHAR),
  rol         VARCHAR2(20 CHAR)  NOT NULL,
  telefono    VARCHAR2(15 CHAR),
  usuario     VARCHAR2(30 CHAR)  NOT NULL,
  contrasena  VARCHAR2(255 CHAR) NOT NULL,   -- hash generado por la aplicación
  CONSTRAINT PK_EMPLEADO         PRIMARY KEY (id_empleado),
  CONSTRAINT UQ_EMPLEADO_USUARIO UNIQUE (usuario),
  CONSTRAINT CK_EMPLEADO_ROL     CHECK (rol IN ('administrador', 'cajero', 'panadero')),
  CONSTRAINT CK_EMPLEADO_USUARIO CHECK (usuario = LOWER(usuario))
);

-- 4. TURNO_CAJA
CREATE TABLE TURNO_CAJA (
  id_turno       NUMBER(10) GENERATED ALWAYS AS IDENTITY,
  id_empleado    NUMBER(10)   NOT NULL,
  fecha_apertura DATE         DEFAULT SYSDATE NOT NULL,
  fecha_cierre   DATE,                       -- NULL = turno abierto
  fondo_inicial  NUMBER(10,2) NOT NULL,
  fondo_final    NUMBER(10,2),               -- efectivo contado al cerrar
  CONSTRAINT PK_TURNO_CAJA         PRIMARY KEY (id_turno),
  CONSTRAINT CK_TURNO_FONDO_INICIAL CHECK (fondo_inicial >= 0),
  CONSTRAINT CK_TURNO_FONDO_FINAL   CHECK (fondo_final >= 0),
  -- fecha_cierre y fondo_final van juntos: ambos vacíos o ambos llenos
  CONSTRAINT CK_TURNO_CIERRE CHECK (
    (fecha_cierre IS NULL AND fondo_final IS NULL) OR
    (fecha_cierre IS NOT NULL AND fondo_final IS NOT NULL)),
  CONSTRAINT FK_TURNO_EMPLEADO FOREIGN KEY (id_empleado)
    REFERENCES EMPLEADO (id_empleado)                            -- FK 2 "abre"
);

-- 5. VENTA
CREATE TABLE VENTA (
  id_venta            NUMBER(10) GENERATED ALWAYS AS IDENTITY,  -- folio del ticket
  id_turno            NUMBER(10)        NOT NULL,
  id_empleado_cobra   NUMBER(10)        NOT NULL,
  id_empleado_cancela NUMBER(10),
  fecha_venta         DATE              DEFAULT SYSDATE NOT NULL,
  total               NUMBER(10,2)      NOT NULL,
  estado              VARCHAR2(20 CHAR) DEFAULT 'completada' NOT NULL,
  CONSTRAINT PK_VENTA        PRIMARY KEY (id_venta),
  CONSTRAINT CK_VENTA_TOTAL  CHECK (total > 0),
  CONSTRAINT CK_VENTA_ESTADO CHECK (estado IN ('completada', 'cancelada')),
  -- quien cancela se guarda solo cuando la venta está cancelada
  CONSTRAINT CK_VENTA_CANCELACION CHECK (
    (estado = 'cancelada'  AND id_empleado_cancela IS NOT NULL) OR
    (estado = 'completada' AND id_empleado_cancela IS NULL)),
  CONSTRAINT FK_VENTA_TURNO FOREIGN KEY (id_turno)
    REFERENCES TURNO_CAJA (id_turno),                            -- FK 3 "registra"
  CONSTRAINT FK_VENTA_EMPLEADO_COBRA FOREIGN KEY (id_empleado_cobra)
    REFERENCES EMPLEADO (id_empleado),                           -- FK 4 "cobra"
  CONSTRAINT FK_VENTA_EMPLEADO_CANCELA FOREIGN KEY (id_empleado_cancela)
    REFERENCES EMPLEADO (id_empleado)                            -- FK 5 "cancela"
);

-- 6. DETALLE_VENTA (relación M:N "incluye")
CREATE TABLE DETALLE_VENTA (
  id_venta        NUMBER(10)   NOT NULL,
  id_producto     NUMBER(10)   NOT NULL,
  cantidad        NUMBER(6)    NOT NULL,
  precio_unitario NUMBER(10,2) NOT NULL,     -- precio del producto al vender (RN-07)
  CONSTRAINT PK_DETALLE_VENTA        PRIMARY KEY (id_venta, id_producto),
  CONSTRAINT CK_DETALLE_CANTIDAD     CHECK (cantidad > 0),
  CONSTRAINT CK_DETALLE_PRECIO       CHECK (precio_unitario >= 0),
  CONSTRAINT FK_DETALLE_VENTA FOREIGN KEY (id_venta)
    REFERENCES VENTA (id_venta),                                 -- FK 6 "incluye"
  CONSTRAINT FK_DETALLE_PRODUCTO FOREIGN KEY (id_producto)
    REFERENCES PRODUCTO (id_producto)                            -- FK 7 "incluye"
);

-- 7. ENCARGO
CREATE TABLE ENCARGO (
  id_encargo           NUMBER(10) GENERATED ALWAYS AS IDENTITY,  -- folio del comprobante
  id_venta             NUMBER(10)        NOT NULL,
  id_empleado_autoriza NUMBER(10)        NOT NULL,
  id_empleado_entrega  NUMBER(10),
  id_empleado_cancela  NUMBER(10),
  nombre_cliente       VARCHAR2(80 CHAR) NOT NULL,
  telefono             VARCHAR2(15 CHAR) NOT NULL,
  fecha_encargo        DATE              NOT NULL,  -- fecha y hora acordadas de entrega
  estado               VARCHAR2(20 CHAR) DEFAULT 'pendiente' NOT NULL,
  CONSTRAINT PK_ENCARGO       PRIMARY KEY (id_encargo),
  CONSTRAINT UQ_ENCARGO_VENTA UNIQUE (id_venta),               -- relación 1:1 "paga"
  CONSTRAINT CK_ENCARGO_ESTADO CHECK (estado IN ('pendiente', 'entregado', 'cancelado')),
  CONSTRAINT CK_ENCARGO_ENTREGA CHECK (
    estado <> 'entregado' OR id_empleado_entrega IS NOT NULL),
  CONSTRAINT CK_ENCARGO_CANCELACION CHECK (
    estado <> 'cancelado' OR id_empleado_cancela IS NOT NULL),
  CONSTRAINT FK_ENCARGO_VENTA FOREIGN KEY (id_venta)
    REFERENCES VENTA (id_venta),                                 -- FK 8 "paga"
  CONSTRAINT FK_ENCARGO_EMPLEADO_AUTORIZA FOREIGN KEY (id_empleado_autoriza)
    REFERENCES EMPLEADO (id_empleado),                           -- FK 9 "autoriza"
  CONSTRAINT FK_ENCARGO_EMPLEADO_ENTREGA FOREIGN KEY (id_empleado_entrega)
    REFERENCES EMPLEADO (id_empleado),                           -- FK 10 "entrega"
  CONSTRAINT FK_ENCARGO_EMPLEADO_CANCELA FOREIGN KEY (id_empleado_cancela)
    REFERENCES EMPLEADO (id_empleado)                            -- FK 11 "cancela"
);

-- 8. INSUMO
CREATE TABLE INSUMO (
  id_insumo  NUMBER(10) GENERATED ALWAYS AS IDENTITY,
  nombre     VARCHAR2(60 CHAR) NOT NULL,
  unidad     VARCHAR2(5 CHAR)  NOT NULL,
  existencia NUMBER(10,3)      DEFAULT 0 NOT NULL,  -- solo la cambian los triggers
  CONSTRAINT PK_INSUMO            PRIMARY KEY (id_insumo),
  CONSTRAINT UQ_INSUMO_NOMBRE     UNIQUE (nombre),
  CONSTRAINT CK_INSUMO_UNIDAD     CHECK (unidad IN ('kg', 'g', 'l', 'ml', 'pz')),
  CONSTRAINT CK_INSUMO_EXISTENCIA CHECK (existencia >= 0)       -- RN-12
);

-- 9. MOVIMIENTO_INSUMO
CREATE TABLE MOVIMIENTO_INSUMO (
  id_movimiento NUMBER(10) GENERATED ALWAYS AS IDENTITY,
  id_insumo     NUMBER(10)         NOT NULL,
  id_empleado   NUMBER(10)         NOT NULL,
  tipo          VARCHAR2(20 CHAR)  NOT NULL,   -- compra suma, ajuste resta
  cantidad      NUMBER(10,3)       NOT NULL,
  fecha         DATE               DEFAULT SYSDATE NOT NULL,
  motivo        VARCHAR2(200 CHAR),
  CONSTRAINT PK_MOVIMIENTO_INSUMO PRIMARY KEY (id_movimiento),
  CONSTRAINT CK_MOVIMIENTO_TIPO     CHECK (tipo IN ('compra', 'ajuste')),
  CONSTRAINT CK_MOVIMIENTO_CANTIDAD CHECK (cantidad > 0),
  CONSTRAINT CK_MOVIMIENTO_MOTIVO   CHECK (tipo = 'compra' OR motivo IS NOT NULL),  -- RN-14
  CONSTRAINT FK_MOVIMIENTO_INSUMO FOREIGN KEY (id_insumo)
    REFERENCES INSUMO (id_insumo),                               -- FK 12 "tiene"
  CONSTRAINT FK_MOVIMIENTO_EMPLEADO FOREIGN KEY (id_empleado)
    REFERENCES EMPLEADO (id_empleado)                            -- FK 13 "captura"
);

-- 10. PRODUCCION
CREATE TABLE PRODUCCION (
  id_produccion NUMBER(10) GENERATED ALWAYS AS IDENTITY,
  id_producto   NUMBER(10) NOT NULL,
  id_encargo    NUMBER(10),                  -- NULL = pan de mostrador (RN-15)
  id_empleado   NUMBER(10) NOT NULL,
  fecha         DATE       DEFAULT SYSDATE NOT NULL,
  piezas        NUMBER(6)  NOT NULL,
  CONSTRAINT PK_PRODUCCION        PRIMARY KEY (id_produccion),
  CONSTRAINT CK_PRODUCCION_PIEZAS CHECK (piezas > 0),
  CONSTRAINT FK_PRODUCCION_PRODUCTO FOREIGN KEY (id_producto)
    REFERENCES PRODUCTO (id_producto),                           -- FK 14 "produce"
  CONSTRAINT FK_PRODUCCION_ENCARGO FOREIGN KEY (id_encargo)
    REFERENCES ENCARGO (id_encargo),                             -- FK 15 "para"
  CONSTRAINT FK_PRODUCCION_EMPLEADO FOREIGN KEY (id_empleado)
    REFERENCES EMPLEADO (id_empleado)                            -- FK 16 "hornea"
);

-- 11. PRODUCCION_INSUMO (relación M:N "usa")
CREATE TABLE PRODUCCION_INSUMO (
  id_produccion NUMBER(10)   NOT NULL,
  id_insumo     NUMBER(10)   NOT NULL,
  cantidad      NUMBER(10,3) NOT NULL,       -- en la unidad del insumo
  CONSTRAINT PK_PRODUCCION_INSUMO PRIMARY KEY (id_produccion, id_insumo),
  CONSTRAINT CK_PRODUCCION_INSUMO_CANTIDAD CHECK (cantidad > 0),
  CONSTRAINT FK_PROD_INSUMO_PRODUCCION FOREIGN KEY (id_produccion)
    REFERENCES PRODUCCION (id_produccion),                       -- FK 17 "usa"
  CONSTRAINT FK_PROD_INSUMO_INSUMO FOREIGN KEY (id_insumo)
    REFERENCES INSUMO (id_insumo)                                -- FK 18 "usa"
);

-- 12. CONTEO_CIERRE
CREATE TABLE CONTEO_CIERRE (
  id_conteo   NUMBER(10) GENERATED ALWAYS AS IDENTITY,
  id_empleado NUMBER(10) NOT NULL,
  id_producto NUMBER(10) NOT NULL,
  fecha       DATE       DEFAULT TRUNC(SYSDATE) NOT NULL,  -- día del cierre, sin hora
  sobrante    NUMBER(6)  NOT NULL,
  CONSTRAINT PK_CONTEO_CIERRE        PRIMARY KEY (id_conteo),
  CONSTRAINT CK_CONTEO_FECHA         CHECK (fecha = TRUNC(fecha)),
  CONSTRAINT CK_CONTEO_SOBRANTE      CHECK (sobrante >= 0),
  -- un solo conteo por producto y día (RN-16)
  CONSTRAINT UQ_CONTEO_FECHA_PRODUCTO UNIQUE (fecha, id_producto),
  CONSTRAINT FK_CONTEO_EMPLEADO FOREIGN KEY (id_empleado)
    REFERENCES EMPLEADO (id_empleado),                           -- FK 19 "realiza"
  CONSTRAINT FK_CONTEO_PRODUCTO FOREIGN KEY (id_producto)
    REFERENCES PRODUCTO (id_producto)                            -- FK 20 "cuenta"
);

-- ---------------------------------------------------------------------
-- 2. Índices
-- ---------------------------------------------------------------------

-- RN-01: solo un turno abierto. La expresión vale 1 en el turno abierto
-- y NULL en los cerrados; los NULL no entran al índice, así que el
-- índice único solo permite un 1.
CREATE UNIQUE INDEX UX_TURNO_ABIERTO
  ON TURNO_CAJA (CASE WHEN fecha_cierre IS NULL THEN 1 END);

-- Índices de apoyo para los reportes y las búsquedas más comunes
CREATE INDEX IX_VENTA_TURNO       ON VENTA (id_turno);
CREATE INDEX IX_VENTA_FECHA       ON VENTA (fecha_venta);
CREATE INDEX IX_ENCARGO_ESTADO    ON ENCARGO (estado, fecha_encargo);
CREATE INDEX IX_PRODUCCION_FECHA  ON PRODUCCION (fecha);
CREATE INDEX IX_MOVIMIENTO_INSUMO ON MOVIMIENTO_INSUMO (id_insumo, fecha);

-- ---------------------------------------------------------------------
-- 3. Función de apoyo
-- ---------------------------------------------------------------------

-- TRUE si el empleado existe y tiene rol administrador.
CREATE OR REPLACE FUNCTION ES_ADMINISTRADOR (p_id_empleado IN NUMBER)
  RETURN BOOLEAN
IS
  v_total NUMBER;
BEGIN
  SELECT COUNT(*)
    INTO v_total
    FROM EMPLEADO
   WHERE id_empleado = p_id_empleado
     AND rol = 'administrador';
  RETURN v_total > 0;
END ES_ADMINISTRADOR;
/

-- ---------------------------------------------------------------------
-- 4. Triggers
-- ---------------------------------------------------------------------

-- RN-05: un turno cerrado no se modifica.
CREATE OR REPLACE TRIGGER TRG_TURNO_ACTUALIZAR
  BEFORE UPDATE ON TURNO_CAJA
  FOR EACH ROW
BEGIN
  IF :OLD.fecha_cierre IS NOT NULL THEN
    RAISE_APPLICATION_ERROR(-20002,
      'El turno ' || :OLD.id_turno || ' ya está cerrado y no se puede modificar.');
  END IF;
END;
/

-- RN-02: no hay ventas sin un turno abierto. Además, toda venta nace
-- completada (solo un administrador la cancela después, RN-08).
CREATE OR REPLACE TRIGGER TRG_VENTA_INSERTAR
  BEFORE INSERT ON VENTA
  FOR EACH ROW
DECLARE
  v_abiertos NUMBER;
BEGIN
  SELECT COUNT(*)
    INTO v_abiertos
    FROM TURNO_CAJA
   WHERE id_turno = :NEW.id_turno
     AND fecha_cierre IS NULL;

  IF v_abiertos = 0 THEN
    RAISE_APPLICATION_ERROR(-20003,
      'No hay un turno de caja abierto. Abre un turno antes de cobrar.');
  END IF;

  IF :NEW.estado <> 'completada' THEN
    RAISE_APPLICATION_ERROR(-20004,
      'Una venta nueva se registra como completada.');
  END IF;
END;
/

-- RN-08 y RN-09: una venta solo cambia para cancelarse, por un
-- administrador y con su turno abierto. Si paga un encargo que no está
-- cancelado, se debe cancelar el encargo (CANCELAR_ENCARGO, RN-20).
CREATE OR REPLACE TRIGGER TRG_VENTA_ACTUALIZAR
  BEFORE UPDATE ON VENTA
  FOR EACH ROW
DECLARE
  v_fecha_cierre       DATE;
  v_encargos_vigentes  NUMBER;
BEGIN
  -- Solo se permite el cambio completada -> cancelada
  IF :OLD.estado <> 'completada' OR :NEW.estado <> 'cancelada' THEN
    RAISE_APPLICATION_ERROR(-20004,
      'La venta ' || :OLD.id_venta || ' solo puede cambiar para cancelarse.');
  END IF;

  -- El resto de los datos de la venta no cambia
  IF :NEW.id_turno <> :OLD.id_turno
     OR :NEW.id_empleado_cobra <> :OLD.id_empleado_cobra
     OR :NEW.fecha_venta <> :OLD.fecha_venta
     OR :NEW.total <> :OLD.total THEN
    RAISE_APPLICATION_ERROR(-20004,
      'Al cancelar la venta ' || :OLD.id_venta || ' no se pueden cambiar sus datos.');
  END IF;

  IF NOT ES_ADMINISTRADOR(:NEW.id_empleado_cancela) THEN
    RAISE_APPLICATION_ERROR(-20005,
      'Solo un administrador puede cancelar una venta.');
  END IF;

  SELECT fecha_cierre
    INTO v_fecha_cierre
    FROM TURNO_CAJA
   WHERE id_turno = :OLD.id_turno;

  IF v_fecha_cierre IS NOT NULL THEN
    RAISE_APPLICATION_ERROR(-20006,
      'La venta ' || :OLD.id_venta || ' es de un turno cerrado y ya no se puede cancelar.');
  END IF;

  SELECT COUNT(*)
    INTO v_encargos_vigentes
    FROM ENCARGO
   WHERE id_venta = :OLD.id_venta
     AND estado <> 'cancelado';

  IF v_encargos_vigentes > 0 THEN
    RAISE_APPLICATION_ERROR(-20007,
      'La venta ' || :OLD.id_venta || ' paga un encargo. Cancela el encargo en lugar de la venta.');
  END IF;
END;
/

-- RN-17 y RN-18: el encargo se paga con una venta completada del turno
-- abierto y lo autoriza un administrador; solo se modifican encargos
-- pendientes y solo un administrador los cancela.
-- Este trigger NO toca la tabla VENTA al actualizar: así, cuando
-- CANCELAR_ENCARGO cancela después la venta, los triggers no se
-- consultan entre sí (se evita el error ORA-04091).
CREATE OR REPLACE TRIGGER TRG_ENCARGO
  BEFORE INSERT OR UPDATE ON ENCARGO
  FOR EACH ROW
DECLARE
  v_validas NUMBER;
BEGIN
  IF INSERTING THEN
    SELECT COUNT(*)
      INTO v_validas
      FROM VENTA v
      JOIN TURNO_CAJA t ON t.id_turno = v.id_turno
     WHERE v.id_venta = :NEW.id_venta
       AND v.estado = 'completada'
       AND t.fecha_cierre IS NULL;

    IF v_validas = 0 THEN
      RAISE_APPLICATION_ERROR(-20008,
        'El encargo debe pagarse con una venta completada del turno abierto.');
    END IF;

    IF NOT ES_ADMINISTRADOR(:NEW.id_empleado_autoriza) THEN
      RAISE_APPLICATION_ERROR(-20005,
        'Solo un administrador puede autorizar un encargo.');
    END IF;

    IF :NEW.estado <> 'pendiente' THEN
      RAISE_APPLICATION_ERROR(-20009,
        'Un encargo nuevo se registra como pendiente.');
    END IF;
  END IF;

  IF UPDATING THEN
    IF :OLD.estado <> 'pendiente' THEN
      RAISE_APPLICATION_ERROR(-20009,
        'El encargo ' || :OLD.id_encargo || ' ya está ' || :OLD.estado ||
        ' y no se puede modificar.');
    END IF;

    IF :NEW.id_venta <> :OLD.id_venta
       OR :NEW.id_empleado_autoriza <> :OLD.id_empleado_autoriza THEN
      RAISE_APPLICATION_ERROR(-20009,
        'No se puede cambiar la venta ni quién autorizó el encargo ' || :OLD.id_encargo || '.');
    END IF;

    IF :NEW.estado = 'cancelado' AND NOT ES_ADMINISTRADOR(:NEW.id_empleado_cancela) THEN
      RAISE_APPLICATION_ERROR(-20005,
        'Solo un administrador puede cancelar un encargo.');
    END IF;
  END IF;
END;
/

-- RN-13 y RN-14: una compra suma a la existencia y un ajuste resta.
-- RN-12: un ajuste no puede dejar la existencia negativa.
CREATE OR REPLACE TRIGGER TRG_MOVIMIENTO_EXISTENCIA
  AFTER INSERT ON MOVIMIENTO_INSUMO
  FOR EACH ROW
DECLARE
  v_existencia INSUMO.existencia%TYPE;
  v_nombre     INSUMO.nombre%TYPE;
  v_unidad     INSUMO.unidad%TYPE;
BEGIN
  IF :NEW.tipo = 'compra' THEN
    UPDATE INSUMO
       SET existencia = existencia + :NEW.cantidad
     WHERE id_insumo = :NEW.id_insumo;
  ELSE
    SELECT existencia, nombre, unidad
      INTO v_existencia, v_nombre, v_unidad
      FROM INSUMO
     WHERE id_insumo = :NEW.id_insumo
       FOR UPDATE;

    IF v_existencia < :NEW.cantidad THEN
      RAISE_APPLICATION_ERROR(-20011,
        'No alcanza la existencia de ' || v_nombre || ': hay ' ||
        TO_CHAR(v_existencia, 'FM999999990.000') || ' ' || v_unidad || '.');
    END IF;

    UPDATE INSUMO
       SET existencia = existencia - :NEW.cantidad
     WHERE id_insumo = :NEW.id_insumo;
  END IF;
END;
/

-- RN-11 y RN-12: cada insumo usado en una producción se descuenta; si
-- no alcanza, se rechaza con el nombre del insumo que faltó. Como la
-- aplicación guarda la producción en una sola transacción, si un insumo
-- falla no se guarda nada.
CREATE OR REPLACE TRIGGER TRG_PRODUCCION_INSUMO_EXISTENCIA
  AFTER INSERT ON PRODUCCION_INSUMO
  FOR EACH ROW
DECLARE
  v_existencia INSUMO.existencia%TYPE;
  v_nombre     INSUMO.nombre%TYPE;
  v_unidad     INSUMO.unidad%TYPE;
BEGIN
  SELECT existencia, nombre, unidad
    INTO v_existencia, v_nombre, v_unidad
    FROM INSUMO
   WHERE id_insumo = :NEW.id_insumo
     FOR UPDATE;

  IF v_existencia < :NEW.cantidad THEN
    RAISE_APPLICATION_ERROR(-20011,
      'No alcanza la existencia de ' || v_nombre || ': hay ' ||
      TO_CHAR(v_existencia, 'FM999999990.000') || ' ' || v_unidad || '.');
  END IF;

  UPDATE INSUMO
     SET existencia = existencia - :NEW.cantidad
   WHERE id_insumo = :NEW.id_insumo;
END;
/

-- ---------------------------------------------------------------------
-- 5. Procedimientos
--    No hacen COMMIT: la aplicación confirma o deshace la transacción.
-- ---------------------------------------------------------------------

-- RN-03, RN-04 y RN-05: guarda la fecha de cierre y el fondo final.
-- Lo puede hacer el empleado que abrió el turno o un administrador; la
-- diferencia queda siempre a nombre de quien lo abrió (id_empleado no
-- cambia). p_fecha_cierre es opcional: la aplicación no la manda y se
-- usa SYSDATE; los datos de prueba la mandan para fijar fechas pasadas.
CREATE OR REPLACE PROCEDURE CERRAR_TURNO (
  p_id_turno     IN NUMBER,
  p_id_empleado  IN NUMBER,
  p_fondo_final  IN NUMBER,
  p_fecha_cierre IN DATE DEFAULT SYSDATE
)
IS
  v_dueno        TURNO_CAJA.id_empleado%TYPE;
  v_fecha_cierre TURNO_CAJA.fecha_cierre%TYPE;
BEGIN
  BEGIN
    SELECT id_empleado, fecha_cierre
      INTO v_dueno, v_fecha_cierre
      FROM TURNO_CAJA
     WHERE id_turno = p_id_turno
       FOR UPDATE;
  EXCEPTION
    WHEN NO_DATA_FOUND THEN
      RAISE_APPLICATION_ERROR(-20001, 'El turno ' || p_id_turno || ' no existe.');
  END;

  IF v_fecha_cierre IS NOT NULL THEN
    RAISE_APPLICATION_ERROR(-20002,
      'El turno ' || p_id_turno || ' ya está cerrado y no se puede modificar.');
  END IF;

  IF v_dueno <> p_id_empleado AND NOT ES_ADMINISTRADOR(p_id_empleado) THEN
    RAISE_APPLICATION_ERROR(-20012,
      'Solo el cajero que abrió el turno o un administrador puede cerrarlo.');
  END IF;

  UPDATE TURNO_CAJA
     SET fecha_cierre = NVL(p_fecha_cierre, SYSDATE),
         fondo_final  = p_fondo_final
   WHERE id_turno = p_id_turno;
END CERRAR_TURNO;
/

-- RN-18 y RN-20: cancela un encargo pendiente. Si el turno en que se
-- cobró sigue abierto, también cancela la venta que lo paga, en la
-- misma transacción. Si ese turno ya cerró, la venta y el corte no
-- cambian (el reembolso se hace fuera del sistema).
-- Orden: primero ENCARGO y después VENTA, para que TRG_VENTA_ACTUALIZAR
-- ya vea el encargo cancelado y los triggers no se consulten entre sí.
CREATE OR REPLACE PROCEDURE CANCELAR_ENCARGO (
  p_id_encargo  IN NUMBER,
  p_id_empleado IN NUMBER
)
IS
  v_id_venta     ENCARGO.id_venta%TYPE;
  v_estado       ENCARGO.estado%TYPE;
  v_fecha_cierre TURNO_CAJA.fecha_cierre%TYPE;
BEGIN
  BEGIN
    SELECT e.id_venta, e.estado, t.fecha_cierre
      INTO v_id_venta, v_estado, v_fecha_cierre
      FROM ENCARGO e
      JOIN VENTA v      ON v.id_venta = e.id_venta
      JOIN TURNO_CAJA t ON t.id_turno = v.id_turno
     WHERE e.id_encargo = p_id_encargo;
  EXCEPTION
    WHEN NO_DATA_FOUND THEN
      RAISE_APPLICATION_ERROR(-20010, 'El encargo ' || p_id_encargo || ' no existe.');
  END;

  IF v_estado <> 'pendiente' THEN
    RAISE_APPLICATION_ERROR(-20009,
      'El encargo ' || p_id_encargo || ' ya está ' || v_estado || ' y no se puede cancelar.');
  END IF;

  IF NOT ES_ADMINISTRADOR(p_id_empleado) THEN
    RAISE_APPLICATION_ERROR(-20005, 'Solo un administrador puede cancelar un encargo.');
  END IF;

  -- 1) Primero el encargo
  UPDATE ENCARGO
     SET estado = 'cancelado',
         id_empleado_cancela = p_id_empleado
   WHERE id_encargo = p_id_encargo;

  -- 2) Después la venta, solo si su turno sigue abierto
  IF v_fecha_cierre IS NULL THEN
    UPDATE VENTA
       SET estado = 'cancelada',
           id_empleado_cancela = p_id_empleado
     WHERE id_venta = v_id_venta;
  END IF;
END CANCELAR_ENCARGO;
/

-- ---------------------------------------------------------------------
-- 6. Comprobación rápida: los objetos deben salir VALID
--    (12 TABLE, 1 FUNCTION, 2 PROCEDURE, 6 TRIGGER)
-- ---------------------------------------------------------------------
SELECT object_type, COUNT(*) AS total,
       SUM(CASE WHEN status = 'VALID' THEN 1 ELSE 0 END) AS validos
  FROM user_objects
 WHERE object_type IN ('TABLE', 'FUNCTION', 'PROCEDURE', 'TRIGGER')
 GROUP BY object_type
 ORDER BY object_type;

SELECT COUNT(*) AS llaves_foraneas   -- deben ser 20
  FROM user_constraints
 WHERE constraint_type = 'R';
