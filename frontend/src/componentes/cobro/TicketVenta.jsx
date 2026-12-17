/*
  Ticket de 80 mm (CU-05). Recién cobrado trae recibido y cambio; al reimprimir
  no, porque no se guardan (RN-06).
*/
import { dinero, fechaHora } from '../../formato.js'
import HojaImprimible, { LineaHoja } from '../HojaImprimible.jsx'
import LineasProductos from './LineasProductos.jsx'

export default function TicketVenta({ ticket, soloImpresion = false }) {
  return (
    <HojaImprimible tipo="ticket" titulo={`Ticket ${ticket.folio}`} soloImpresion={soloImpresion}>
      <LineaHoja etiqueta="Fecha" valor={fechaHora(ticket.fecha)} />
      <p>Cobró: {ticket.cobro}</p>
      {ticket.estado === 'cancelada' && <p className="font-extrabold text-error">VENTA CANCELADA</p>}
      <div className="mt-2 border-t border-borde pt-2">
        <LineasProductos productos={ticket.productos} />
      </div>
      <LineaHoja etiqueta="Total" valor={dinero(ticket.total)} destacado />
      {ticket.recibido !== undefined && (
        <>
          <LineaHoja etiqueta="Recibido" valor={dinero(ticket.recibido)} />
          <LineaHoja etiqueta="Cambio" valor={dinero(ticket.cambio)} />
        </>
      )}
      <p className="mt-3 text-center font-bold">Gracias por su compra</p>
    </HojaImprimible>
  )
}
