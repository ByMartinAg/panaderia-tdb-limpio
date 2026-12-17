// Panel después de cobrar: folio, cambio a entregar e impresión del ticket
import { Printer } from 'lucide-react'
import { dinero } from '../../formato.js'
import Boton from '../Boton.jsx'
import Dato from '../Dato.jsx'
import { imprimir, LineaHoja } from '../HojaImprimible.jsx'
import Mensaje from '../Mensaje.jsx'
import PanelLateral from '../PanelLateral.jsx'
import TicketVenta from './TicketVenta.jsx'

export default function VentaGuardada({ ticket, onNueva }) {
  return (
    <PanelLateral
      titulo="Cobro terminado"
      accion={
        <div className="flex flex-col gap-2">
          <Boton variante="secundario" icono={Printer} onClick={imprimir}>
            Imprimir ticket
          </Boton>
          <Boton tamano="grande" onClick={onNueva}>
            Nueva venta
          </Boton>
        </div>
      }
    >
      <Mensaje tipo="exito">Venta guardada. Folio {ticket.folio}</Mensaje>
      <Dato titulo="Entrega de cambio" valor={dinero(ticket.cambio)} tipo="exito" />
      <div>
        <LineaHoja etiqueta="Total" valor={dinero(ticket.total)} />
        <LineaHoja etiqueta="Recibido" valor={dinero(ticket.recibido)} />
      </div>
      <TicketVenta ticket={ticket} soloImpresion />
    </PanelLateral>
  )
}
