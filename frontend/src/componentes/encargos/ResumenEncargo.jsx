// Productos y total antes de cobrar el encargo (y el cliente en el paso 3)
import { deCentavos, dinero, fechaHora } from '../../formato.js'
import { totalCentavos } from '../cobro/carrito.js'
import { LineaHoja } from '../HojaImprimible.jsx'
import { fechaEntrega } from './validar.js'

export default function ResumenEncargo({ carrito, cliente, autorizo }) {
  return (
    <div>
      {cliente && (
        <>
          <LineaHoja etiqueta="Cliente" valor={cliente.nombre} />
          <LineaHoja etiqueta="Teléfono" valor={cliente.telefono} />
          <LineaHoja etiqueta="Entrega" valor={fechaHora(fechaEntrega(cliente))} />
        </>
      )}
      {carrito.map((p) => (
        <LineaHoja key={p.id_producto} etiqueta={`${p.cantidad} x ${p.nombre}`} valor={dinero(deCentavos(totalCentavos([p])))} />
      ))}
      <LineaHoja etiqueta="Total" valor={dinero(deCentavos(totalCentavos(carrito)))} destacado />
      {autorizo && <p className="mt-2 text-chico text-texto-suave">Autorizó {autorizo}</p>}
    </div>
  )
}
