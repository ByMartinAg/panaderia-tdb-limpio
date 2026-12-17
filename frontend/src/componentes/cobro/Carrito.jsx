/*
  Productos del carrito dentro de un panel, con su contador. Al llegar a 0 se quita.

  <Carrito carrito={carrito} onCambiar={setCarrito} />
*/
import { Trash2 } from 'lucide-react'
import { dinero, deCentavos } from '../../formato.js'
import Boton from '../Boton.jsx'
import Contador from '../Contador.jsx'
import Dibujo from '../Dibujo.jsx'
import { cambiarCantidad, totalCentavos } from './carrito.js'

export default function Carrito({ carrito, onCambiar }) {
  return (
    <>
      <ul className="flex flex-col">
        {carrito.map((p) => (
          <li key={p.id_producto} className="flex flex-col gap-1 border-b border-borde py-2">
            <div className="flex items-center gap-3">
              <Dibujo nombre={p.nombre} categoria={p.categoria} tamano={44} />
              <span className="min-w-0 flex-1 font-bold">{p.nombre}</span>
              <span className="font-extrabold tabular-nums">{dinero(deCentavos(totalCentavos([p])))}</span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-chico text-texto-suave">{dinero(p.precio)} c/u</span>
              <Contador etiqueta={p.nombre} valor={p.cantidad} maximo={999}
                        onCambiar={(n) => onCambiar(cambiarCantidad(carrito, p.id_producto, n))} />
            </div>
          </li>
        ))}
      </ul>
      <Boton variante="suave" icono={Trash2} className="shrink-0 self-start" onClick={() => onCambiar([])}>
        Vaciar
      </Boton>
    </>
  )
}
