/*
  Ticket de una venta guardada en una ventana, para reimprimirlo (CU-05).
  <VentanaTicket folio={folio} onCerrar={cerrar} />   (folio null = cerrada)
*/
import useCarga from '../../useCarga.js'
import Mensaje from '../Mensaje.jsx'
import Ventana from '../Ventana.jsx'
import TicketVenta from './TicketVenta.jsx'

export default function VentanaTicket({ folio, onCerrar }) {
  const { datos, error } = useCarga(folio ? `/api/ventas/${folio}` : null)
  return (
    <Ventana abierta={folio !== null} titulo="Ticket" onCerrar={onCerrar}>
      <Mensaje tipo="error">{error}</Mensaje>
      {datos ? <TicketVenta ticket={datos.ticket} /> : !error && <p className="text-texto-suave">Cargando…</p>}
    </Ventana>
  )
}
