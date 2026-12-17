# Punto de venta para panadería

Proyecto final de **Taller de Bases de Datos**. Punto de venta web para una panadería de barrio:
ventas táctiles, turnos de caja, encargos, producción, insumos, conteo de cierre y reportes.

- Base de datos: Oracle AI Database 26ai Free (`FREEPDB1`, usuario `PANADERIA`)
- Servidor: Python, Flask y python-oracledb (modo thin, sin Oracle Client)
- Interfaz: React, Vite y Tailwind CSS
- Funciona en la red local, sin internet

La definición completa está en [docs/base.md](docs/base.md) y el plan de trabajo en
[docs/plan.md](docs/plan.md).

## Usuarios de prueba

Los crea `db/02_datos_prueba.sql`. Son **solo para pruebas**: cambiarlos antes de usar el sistema
con datos reales.

| Usuario | Contraseña | Rol |
| --- | --- | --- |
| `admin` | `admin123` | Administrador |
| `cajero` | `cajero123` | Cajero |
| `panadero` | `panadero123` | Panadero |

## Instalación paso a paso en Windows

### 1. Programas necesarios

Instalar (todos son gratuitos):

1. **Git**: https://git-scm.com/download/win
2. **Python 3.12 o más reciente** (probado con 3.13): https://www.python.org/downloads/
   En el instalador marcar **"Add python.exe to PATH"**.
3. **Node.js 22 LTS o más reciente** (probado con 24): https://nodejs.org/
4. **Oracle AI Database 26ai Free** para Windows: https://www.oracle.com/database/free/
   Durante la instalación se define la contraseña de `SYSTEM`; anotarla.
5. **SQL Developer**: https://www.oracle.com/database/sqldeveloper/

Comprobar en PowerShell:

```powershell
git --version
```

```powershell
python --version
```

```powershell
node --version
```

### 2. Descargar el proyecto

Guardarlo fuera de OneDrive, por ejemplo en `C:\dev`:

```powershell
git clone https://github.com/ByMartinAg/panaderia-tdb-limpio.git C:\dev\panaderia-tdb-limpio
```

### 3. Crear la base de datos (SQL Developer)

Antes de abrir los scripts, en SQL Developer ir a **Herramientas > Preferencias > Entorno >
Codificación** y elegir **UTF-8**, para que los acentos y la ñ se lean bien.

1. Crear una conexión como **SYSTEM**: host `localhost`, puerto `1521`, **nombre del servicio**
   `FREEPDB1`.
2. Abrir `db/00_crear_usuario.sql`, **cambiar la contraseña de ejemplo** por una propia y
   ejecutarlo con **F5** (ejecutar como script). Solo se hace una vez.
3. Crear otra conexión para **PANADERIA**, con esa contraseña y el mismo servicio `FREEPDB1`.
   Ojo: el **nombre de la conexión** es solo una etiqueta y no es el usuario. En esa conexión
   el campo **Usuario** también debe decir `PANADERIA` (no `SYSTEM`).
4. Antes del `01`, abrir una hoja de trabajo con la conexión PANADERIA y comprobar el usuario:

   ```sql
   SELECT USER FROM dual;
   ```

   Debe responder `PANADERIA`. Si dice otro usuario, corregir la conexión antes de seguir.
   Los scripts `01` a `04` revisan esto al inicio y se detienen con un mensaje si el usuario
   no es PANADERIA, sin cambiar nada.
5. Con la conexión PANADERIA, ejecutar con **F5** y en este orden:
   1. `db/01_esquema.sql`: tablas, restricciones, función, triggers y procedimientos.
   2. `db/02_datos_prueba.sql`: datos del 5 y 6 de octubre de 2026.
   3. `db/03_reportes.sql`: las 7 vistas de reportes y consultas de ejemplo.
   4. `db/04_pruebas.sql`: debe mostrar solo líneas `OK` y al final `0 FALLO`.

Para dejar la base como nueva: volver a ejecutar `01`, `02` y `03`.

### 4. Preparar el servidor (backend)

```powershell
cd C:\dev\panaderia-tdb-limpio\backend
```

```powershell
python -m venv .venv
```

```powershell
.\.venv\Scripts\Activate.ps1
```

Si PowerShell no deja activar el entorno, ejecutar una vez
`Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` y repetir el paso anterior.

```powershell
pip install -r requirements.txt
```

```powershell
Copy-Item .env.example .env
```

Abrir `backend\.env` y escribir la contraseña de PANADERIA en `DB_CONTRASENA`, una clave larga
en `SECRET_KEY` y el nombre de la panadería en `NOMBRE_PANADERIA`. El archivo `.env` nunca se sube
a GitHub.

### 5. Compilar la interfaz (frontend)

```powershell
cd C:\dev\panaderia-tdb-limpio\frontend
```

```powershell
npm install
```

```powershell
npm run build
```

### 6. Usar el sistema

Con el entorno virtual activado, desde `backend`:

```powershell
python app.py
```

- En la misma computadora: http://localhost:5000
- Desde la tablet o el celular, conectados a la misma red: `http://IP-de-la-computadora:5000`.
  Al arrancar, el servidor muestra esa dirección. La IP también se ve con `ipconfig`
  (Dirección IPv4).
- La primera vez Windows pregunta si Python puede usar la red: permitirlo en **redes privadas**.

Para revisar la conexión con Oracle: http://localhost:5000/api/salud

## Desarrollo

Se usan dos terminales:

```powershell
cd C:\dev\panaderia-tdb-limpio\backend; .\.venv\Scripts\Activate.ps1; python app.py
```

```powershell
cd C:\dev\panaderia-tdb-limpio\frontend; npm run dev
```

La interfaz se abre en http://localhost:5173 y se actualiza sola al guardar. Vite redirige
`/api` a Flask (puerto 5000).

## Estructura

```text
db/         Scripts SQL (00 a 04)
backend/    Servidor Flask: app.py, db.py, auth.py, errores.py y rutas/ (un archivo por módulo)
frontend/   Interfaz React: src/api.js, src/tema.css, src/componentes/ y src/paginas/
docs/       Base, plan, bitácoras y capturas
```

## Problemas comunes

| Mensaje | Qué revisar |
| --- | --- |
| "No se pudo conectar con la base de datos" | Que Oracle esté encendido (servicio `OracleServiceFREE`) y los datos de `backend\.env` |
| "Falta SECRET_KEY en backend/.env" | Copiar `.env.example` a `.env` |
| "Falta compilar el frontend" | Ejecutar `npm run build` en `frontend` |
| La tablet no abre la página | Misma red Wi-Fi, IP correcta y permiso del firewall de Windows para Python |
| Acentos raros en los datos | Codificación UTF-8 en SQL Developer antes de abrir los scripts |
