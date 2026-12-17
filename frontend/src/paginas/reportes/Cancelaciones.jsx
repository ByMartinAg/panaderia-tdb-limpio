/*
  Reporte: Cancelaciones (CU-16, RN-08 y RN-20).
  Dueño: Martin. Solo el dueño modifica este archivo.
  Servidor: backend/rutas/reportes_caja.py (rutas bajo /api/reportes-caja).

  No se suman los totales: un encargo cancelado puede salir en dos filas.
*/
import ReportePorPeriodo from '../../componentes/reportes/ReportePorPeriodo.jsx'
import { dinero, fechaHora } from '../../formato.js'

function tipoDeFila(tipo, fila) {
  if (tipo === 'encargo') return 'Encargo'
  return fila.id_encargo ? `Venta del encargo ${fila.id_encargo}` : 'Venta'
}

const COLUMNAS = [
  { clave: 'tipo', titulo: 'Tipo', formato: tipoDeFila },
  { clave: 'folio', titulo: 'Folio' },
  { clave: 'fecha_venta', titulo: 'Fecha', formato: fechaHora },
  { clave: 'cobro', titulo: 'Cobró' },
  { clave: 'cancelo', titulo: 'Canceló' },
  { clave: 'total', titulo: 'Total', alinear: 'derecha', formato: dinero },
]

const nota = (
  <p className="mt-2 text-chico text-texto-suave">
    La fecha es la de la venta. Un encargo cancelado con el turno abierto aparece dos veces: el encargo y la venta que lo
    pagó.
  </p>
)

export default function Cancelaciones() {
  return (
    <ReportePorPeriodo base="/api/reportes-caja/cancelaciones" lista="cancelaciones" titulo="Cancelaciones"
                       columnas={COLUMNAS} abajo={nota} />
  )
}
