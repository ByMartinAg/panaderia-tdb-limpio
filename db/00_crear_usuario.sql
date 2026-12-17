-- =====================================================================
-- 00_crear_usuario.sql
-- Crea el usuario (esquema) PANADERIA en la base conectable FREEPDB1.
--
-- Conectado como: SYSTEM, a la base FREEPDB1 (no a FREE / CDB$ROOT).
-- Se ejecuta UNA sola vez en cada computadora (F5 en SQL Developer).
--
-- IMPORTANTE: la contraseña de abajo es solo un EJEMPLO. Cámbiala por
-- una propia antes de ejecutar y escribe la misma en backend/.env.
-- =====================================================================

CREATE USER panaderia IDENTIFIED BY "Ejemplo_Cambiar_123"
  DEFAULT TABLESPACE users
  QUOTA UNLIMITED ON users;

-- Permisos mínimos para crear y usar los objetos del proyecto
GRANT CREATE SESSION   TO panaderia;  -- conectarse
GRANT CREATE TABLE     TO panaderia;  -- tablas e índices
GRANT CREATE VIEW      TO panaderia;  -- vistas de reportes
GRANT CREATE PROCEDURE TO panaderia;  -- función y procedimientos
GRANT CREATE TRIGGER   TO panaderia;  -- triggers de reglas de negocio
GRANT CREATE SEQUENCE  TO panaderia;  -- secuencias de las columnas IDENTITY

-- Comprobación: debe mostrar el usuario PANADERIA
SELECT username, default_tablespace, account_status
  FROM dba_users
 WHERE username = 'PANADERIA';
