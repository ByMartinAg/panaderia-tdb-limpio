/*
  Reporte: Inventario de insumos (CU-16).
  Dueño: Fernando. Solo el dueño modifica este archivo.
  Servidor: backend/rutas/reportes_admin.py (rutas bajo /api/reportes-admin).
  Las pestañas y el encabezado de Reportes ya los pone App.jsx.
*/
import Etiqueta from '../../componentes/Etiqueta.jsx'
import ReportePorPeriodo from '../../componentes/reportes/ReportePorPeriodo.jsx'
import { cantidad } from '../../formato.js'

const numero = (valor) => cantidad(valor)

const COLUMNAS = [
  { clave: 'nombre', titulo: 'Insumo' },
  { clave: 'compras', titulo: 'Compras', alinear: 'derecha', formato: numero },
  { clave: 'consumo', titulo: 'Producción', alinear: 'derecha', formato: numero },
  { clave: 'ajustes', titulo: 'Ajustes', alinear: 'derecha', formato: numero },
  { clave: 'existencia', titulo: 'Existencia actual', alinear: 'derecha', formato: (valor, f) => cantidad(valor, f.unidad) },
  {
    clave: 'cuadra',
    titulo: 'Cuadre',
    alinear: 'derecha',
    formato: (cuadra) => <Etiqueta tipo={cuadra ? 'exito' : 'error'}>{cuadra ? 'Cuadra' : 'No cuadra'}</Etiqueta>,
  },
]

const nota = (
  <p className="mt-2 text-chico text-texto-suave">
    Compras, producción y ajustes son del periodo. La existencia es la de hoy.
  </p>
)

export default function Inventario() {
  return (
    <ReportePorPeriodo base="/api/reportes-admin/inventario" lista="insumos" titulo="Inventario de insumos"
                       columnas={COLUMNAS} abajo={nota} />
  )
}
