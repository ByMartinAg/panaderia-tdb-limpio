/*
  Reporte: Cotejo de pan (CU-16, sección 8).
  Dueño: Fernando. Solo el dueño modifica este archivo.
  Servidor: backend/rutas/reportes_admin.py (rutas bajo /api/reportes-admin).
  Las pestañas y el encabezado de Reportes ya los pone App.jsx.

  RN-15: sin producción ni ventas de encargos. Diferencia > 0: falta pan.
*/
import Mensaje from '../../componentes/Mensaje.jsx'
import ReportePorPeriodo from '../../componentes/reportes/ReportePorPeriodo.jsx'
import { fecha } from '../../formato.js'

// "2026-10-05" -> "5 de octubre", sin zona horaria
function diaConMes(dia) {
  const [anio, mes, numero] = dia.split('-').map(Number)
  return new Intl.DateTimeFormat('es-MX', { day: 'numeric', month: 'long' }).format(new Date(anio, mes - 1, numero))
}

// Un aviso por cada día en que faltó pan
function avisos(filas) {
  const faltantes = {}
  for (const f of filas) {
    if (f.falta_pan) faltantes[f.dia] = (faltantes[f.dia] ?? 0) + f.diferencia
  }
  return Object.entries(faltantes).map(([dia, n]) => (
    <Mensaje key={dia} tipo="aviso" className="mb-2">
      {`El ${diaConMes(dia)} ${n === 1 ? 'faltó 1 pieza' : `faltaron ${n} piezas`} de pan.`}
    </Mensaje>
  ))
}

function diferencia(valor, fila) {
  if (fila.sin_conteo) return 'Sin conteo'
  if (valor > 0) return <span className="font-bold text-error">Falta {valor}</span>
  return valor < 0 ? `Sobra ${-valor}` : 'Cuadra'
}

const COLUMNAS = [
  { clave: 'dia', titulo: 'Día', formato: fecha },
  { clave: 'producto', titulo: 'Producto' },
  { clave: 'producido', titulo: 'Horneado', alinear: 'derecha' },
  { clave: 'vendido', titulo: 'Vendido', alinear: 'derecha' },
  { clave: 'sobrante_esperado', titulo: 'Debe sobrar', alinear: 'derecha' },
  { clave: 'sobrante_contado', titulo: 'Contado', alinear: 'derecha', formato: (valor, f) => (f.sin_conteo ? '-' : valor) },
  { clave: 'diferencia', titulo: 'Diferencia', alinear: 'derecha', formato: diferencia },
]

const nota = <p className="mt-2 text-chico text-texto-suave">Solo cuenta el pan de mostrador; los encargos no entran.</p>

export default function CotejoPan() {
  return (
    <ReportePorPeriodo base="/api/reportes-admin/cotejo" lista="cotejo" titulo="Cotejo de pan"
                       columnas={COLUMNAS} arriba={avisos} abajo={nota} />
  )
}
