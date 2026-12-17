/*
  Reporte: Ventas por periodo (CU-16).
  Dueño: Fernando. Solo el dueño modifica este archivo.
  Servidor: backend/rutas/reportes_admin.py (rutas bajo /api/reportes-admin).
  Las pestañas y el encabezado de Reportes ya los pone App.jsx.

  Solo cuentan las ventas completadas; los totales los calcula el servidor.
*/
import Dato from '../../componentes/Dato.jsx'
import { LineaHoja } from '../../componentes/HojaImprimible.jsx'
import ReportePorPeriodo from '../../componentes/reportes/ReportePorPeriodo.jsx'
import Tabla from '../../componentes/Tabla.jsx'
import { dinero, fecha } from '../../formato.js'

const COLUMNAS = [
  { clave: 'dia', titulo: 'Día', formato: fecha },
  { clave: 'num_ventas', titulo: 'Ventas', alinear: 'derecha' },
  { clave: 'total_mostrador', titulo: 'Mostrador', alinear: 'derecha', formato: dinero },
  { clave: 'total_encargos', titulo: 'Encargos', alinear: 'derecha', formato: dinero },
  { clave: 'total', titulo: 'Total', alinear: 'derecha', formato: dinero },
]

const enPantalla = (dias, { totales }) => (
  <>
    <div className="grid gap-3 sm:grid-cols-3">
      <Dato titulo="Total vendido" valor={dinero(totales.total)} />
      <Dato titulo="Mostrador" valor={dinero(totales.total_mostrador)} />
      <Dato titulo="Encargos" valor={dinero(totales.total_encargos)} />
    </div>
    <Tabla columnas={COLUMNAS} filas={dias} claveFila="dia" />
  </>
)

const enPapel = ({ totales }) => (
  <div className="mt-3">
    <LineaHoja etiqueta="Ventas" valor={totales.num_ventas} />
    <LineaHoja etiqueta="Mostrador" valor={dinero(totales.total_mostrador)} />
    <LineaHoja etiqueta="Encargos" valor={dinero(totales.total_encargos)} />
    <LineaHoja etiqueta="Total del periodo" valor={dinero(totales.total)} destacado />
  </div>
)

export default function VentasPeriodo() {
  return (
    <ReportePorPeriodo base="/api/reportes-admin/ventas" lista="dias" titulo="Ventas por periodo"
                       columnas={COLUMNAS} pantalla={enPantalla} pie={enPapel} />
  )
}
