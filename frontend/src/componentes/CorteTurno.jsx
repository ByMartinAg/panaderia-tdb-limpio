/*
  Corte de un turno cerrado (CU-10, RN-04). Lo usan Turno de caja y el reporte
  de corte de caja. Recibe el "corte" tal como lo devuelve el servidor.

  <CorteTurno corte={corte} />      esperado, contado, diferencia y canceladas
  <DetalleCorte corte={corte} />    renglones del detalle
  <HojaCorte corte={corte} />       ticket de 80 mm, solo al imprimir
*/
import { aCentavos, dinero, fechaHora, hora } from '../formato.js'
import Dato from './Dato.jsx'
import HojaImprimible, { LineaHoja } from './HojaImprimible.jsx'
import Mensaje from './Mensaje.jsx'
import Tabla from './Tabla.jsx'

const SIN_CANCELADAS = 'No hay ventas canceladas en este turno.'

function resultado(corte) {
  const centavos = aCentavos(corte.diferencia)
  if (centavos < 0) return { texto: 'Falta dinero en la caja', tipo: 'error' }
  if (centavos > 0) return { texto: 'Sobra dinero en la caja', tipo: 'error' }
  return { texto: 'La caja cuadra', tipo: 'exito' }
}

const avisoDiferencia = (corte) => `La diferencia queda a nombre de ${corte.cajero}.`

const COLUMNAS = [
  { clave: 'id_venta', titulo: 'Folio' },
  { clave: 'fecha_venta', titulo: 'Hora', formato: hora },
  { clave: 'total', titulo: 'Total', alinear: 'derecha', formato: dinero },
  { clave: 'cancelo', titulo: 'Canceló' },
]

export default function CorteTurno({ corte }) {
  const { texto, tipo } = resultado(corte)
  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <Dato titulo="Esperado" valor={dinero(corte.efectivo_esperado)} />
        <Dato titulo="Contado" valor={dinero(corte.fondo_final)} />
        <Dato titulo="Diferencia" valor={dinero(corte.diferencia)} tipo={tipo} detalle={texto} className="sm:col-span-2" />
      </div>
      {tipo === 'error' && <Mensaje tipo="aviso">{avisoDiferencia(corte)}</Mensaje>}
      <h3 className="text-grande font-extrabold">Ventas canceladas</h3>
      <Tabla columnas={COLUMNAS} filas={corte.ventas_canceladas} claveFila="id_venta" vacio={SIN_CANCELADAS} />
    </div>
  )
}

export function DetalleCorte({ corte }) {
  return (
    <div>
      <LineaHoja etiqueta="Cajero" valor={corte.cajero} />
      <LineaHoja etiqueta="Apertura" valor={fechaHora(corte.fecha_apertura)} />
      <LineaHoja etiqueta="Cierre" valor={fechaHora(corte.fecha_cierre)} />
      <LineaHoja etiqueta="Fondo inicial" valor={dinero(corte.fondo_inicial)} />
      <LineaHoja etiqueta="Ventas" valor={corte.num_ventas} />
      <LineaHoja etiqueta="Total vendido" valor={dinero(corte.total_ventas)} />
      <LineaHoja etiqueta="Canceladas" valor={corte.num_canceladas} />
      <LineaHoja etiqueta="Total cancelado" valor={dinero(corte.total_canceladas)} />
    </div>
  )
}

export function HojaCorte({ corte }) {
  const { texto, tipo } = resultado(corte)
  return (
    <HojaImprimible tipo="ticket" titulo={`Corte del turno ${corte.id_turno}`} soloImpresion>
      <DetalleCorte corte={corte} />
      <LineaHoja etiqueta="Esperado" valor={dinero(corte.efectivo_esperado)} />
      <LineaHoja etiqueta="Contado" valor={dinero(corte.fondo_final)} />
      <LineaHoja etiqueta="Diferencia" valor={dinero(corte.diferencia)} destacado />
      <p>{texto}</p>
      {tipo === 'error' && <p>{avisoDiferencia(corte)}</p>}
      <p className="mt-2 font-bold">Ventas canceladas</p>
      {corte.ventas_canceladas.length === 0 && <p>{SIN_CANCELADAS}</p>}
      {corte.ventas_canceladas.map((venta) => (
        <LineaHoja
          key={venta.id_venta}
          etiqueta={`Folio ${venta.id_venta}, ${hora(venta.fecha_venta)}, canceló ${venta.cancelo}`}
          valor={dinero(venta.total)}
        />
      ))}
    </HojaImprimible>
  )
}
