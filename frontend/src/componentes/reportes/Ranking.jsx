/*
  Lista de más vendidos: lugar, dibujo, nombre, barra proporcional al primero,
  piezas e importe. Los productos llegan ya ordenados del servidor.
*/
import { dinero } from '../../formato.js'
import Dibujo from '../Dibujo.jsx'

export const textoPiezas = (n) => `${n} ${n === 1 ? 'pieza' : 'piezas'}`

export default function Ranking({ productos }) {
  const mayor = productos[0].piezas
  return (
    <ol className="flex flex-col rounded-tarjeta border border-borde bg-superficie">
      {productos.map((p, i) => (
        <li key={p.id_producto} className="flex items-center gap-3 border-b border-borde p-4 last:border-b-0">
          <span className="w-6 text-center text-panel font-extrabold">{i + 1}</span>
          <Dibujo nombre={p.producto} categoria={p.categoria} tamano={48} />
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <span className="font-bold">{p.producto}</span>
            <span className="h-3 rounded-boton bg-cacao" aria-hidden="true">
              <span className="block h-full rounded-boton bg-primario" style={{ width: `${(p.piezas / mayor) * 100}%` }} />
            </span>
          </div>
          <div className="text-right tabular-nums">
            <p className="font-extrabold whitespace-nowrap">{textoPiezas(p.piezas)}</p>
            <p className="text-chico text-texto-suave">{dinero(p.importe)}</p>
          </div>
        </li>
      ))}
    </ol>
  )
}
