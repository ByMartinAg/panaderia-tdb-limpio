/*
  Reporte: Más vendidos (CU-16).
  Dueño: Fernando. Solo el dueño modifica este archivo.
  Servidor: backend/rutas/reportes_admin.py (rutas bajo /api/reportes-admin).
  Las pestañas y el encabezado de Reportes ya los pone App.jsx.

  En pantalla es un ranking con barras; en papel, una tabla.
*/
import Ranking, { textoPiezas } from '../../componentes/reportes/Ranking.jsx'
import ReportePorPeriodo from '../../componentes/reportes/ReportePorPeriodo.jsx'
import { dinero } from '../../formato.js'

// Columnas de la hoja impresa. "clave" es la posición de la fila, desde 0
const COLUMNAS = [
  { clave: 'lugar', titulo: 'Lugar', formato: (_, fila) => fila.clave + 1 },
  { clave: 'producto', titulo: 'Producto' },
  { clave: 'piezas', titulo: 'Piezas', alinear: 'derecha', formato: textoPiezas },
  { clave: 'importe', titulo: 'Importe', alinear: 'derecha', formato: dinero },
]

export default function MasVendidos() {
  return (
    <ReportePorPeriodo base="/api/reportes-admin/mas-vendidos" lista="productos" titulo="Más vendidos"
                       columnas={COLUMNAS} pantalla={(productos) => <Ranking productos={productos} />} />
  )
}
