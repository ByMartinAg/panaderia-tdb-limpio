/*
  Pago en efectivo dentro de un panel (CU-05, CU-07). Las sumas van en centavos.

  <PagoEfectivo total={centavos} recibido={recibido} onRecibido={setRecibido} onVolver={volver} />
  <CambioPago total={centavos} recibido={recibido} />   (arriba del botón de cobrar)
  alcanza(recibido, centavos) dice si ya se puede cobrar.

  RN-06: el recibido y el cambio no se guardan.
*/
import { ArrowLeft } from 'lucide-react'
import { aCentavos, deCentavos, dinero } from '../../formato.js'
import Boton from '../Boton.jsx'
import Mensaje from '../Mensaje.jsx'
import TecladoMonto from '../TecladoMonto.jsx'

export const alcanza = (recibido, total) => recibido !== '' && aCentavos(recibido) >= total

export default function PagoEfectivo({ total, recibido, onRecibido, onVolver, deshabilitado = false }) {
  const rapidos = [
    { etiqueta: 'Exacto', valor: deCentavos(total) },
    { etiqueta: '$100', valor: '100' },
    { etiqueta: '$200', valor: '200' },
    { etiqueta: '$500', valor: '500' },
  ]
  return (
    <>
      <div className="flex items-center justify-between gap-2">
        {onVolver ? (
          <Boton variante="suave" icono={ArrowLeft} onClick={onVolver} disabled={deshabilitado}>
            Volver
          </Boton>
        ) : (
          <span />
        )}
        <p className="flex items-baseline gap-2">
          <span className="font-semibold text-texto-suave">Total</span>
          <span className="text-dato font-extrabold tabular-nums">{dinero(deCentavos(total))}</span>
        </p>
      </div>
      <TecladoMonto etiqueta="Recibido" valor={recibido} onCambiar={onRecibido} rapidos={rapidos} deshabilitado={deshabilitado} />
    </>
  )
}

export function CambioPago({ total, recibido }) {
  if (recibido !== '' && !alcanza(recibido, total)) {
    return <Mensaje tipo="aviso">Faltan {dinero(deCentavos(total - aCentavos(recibido)))} para completar el pago.</Mensaje>
  }
  return (
    <p className="flex items-baseline justify-between gap-2 px-1">
      <span className="font-semibold">Cambio</span>
      <span className="text-dato font-extrabold tabular-nums">
        {dinero(deCentavos(recibido === '' ? 0 : aCentavos(recibido) - total))}
      </span>
    </p>
  )
}
