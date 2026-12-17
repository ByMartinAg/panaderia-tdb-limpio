/*
  Dato importante en tarjeta: título chico y número grande.

  <Dato titulo="Vendido en el turno" valor={dinero(turno.vendido)} />
  <Dato titulo="Diferencia" valor={dinero(corte.diferencia)} tipo="error" detalle="Faltante" />

  "tipo" (opcional) pinta el número: exito o error.
*/
const COLOR = { normal: 'text-texto', exito: 'text-exito', error: 'text-error' }

export default function Dato({ titulo, valor, detalle, tipo = 'normal', className = '' }) {
  return (
    <div className={`flex flex-col gap-1 rounded-tarjeta border border-borde bg-superficie p-5 ${className}`}>
      <span className="text-etiqueta font-semibold text-texto-suave">{titulo}</span>
      <span className={`text-dato font-extrabold tabular-nums ${COLOR[tipo]}`}>{valor}</span>
      {detalle && <span className="text-chico text-texto-suave">{detalle}</span>}
    </div>
  )
}
