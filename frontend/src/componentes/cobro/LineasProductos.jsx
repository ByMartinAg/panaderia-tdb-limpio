// Productos de un ticket o comprobante, como los devuelve el servidor
import { dinero } from '../../formato.js'
import { LineaHoja } from '../HojaImprimible.jsx'

export default function LineasProductos({ productos }) {
  return productos.map((p) => (
    <LineaHoja
      key={p.id_producto}
      etiqueta={`${p.cantidad} x ${p.nombre} a ${dinero(p.precio_unitario)}`}
      valor={dinero(p.subtotal)}
    />
  ))
}
