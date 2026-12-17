/*
  Categorías y tarjetas de producto para cobrar (CU-05) y para encargos (CU-07).

  <SelectorProductos carrito={carrito} onAgregar={(producto) => ...} />

  Al tocar una tarjeta se agrega 1. Las que ya están en el carrito llevan borde
  rosa y su cantidad.
*/
import { Plus } from 'lucide-react'
import { useState } from 'react'
import { buscarDibujo } from '../../dibujos.js'
import { dinero } from '../../formato.js'
import useCarga from '../../useCarga.js'
import Dibujo from '../Dibujo.jsx'
import Mensaje from '../Mensaje.jsx'

const claseCategoria = (activa) =>
  `min-h-tactil rounded-boton px-5 font-bold whitespace-nowrap ${
    activa ? 'bg-chocolate text-vainilla' : 'bg-superficie text-chocolate hover:bg-cacao'
  }`

export default function SelectorProductos({ carrito, onAgregar, deshabilitado = false }) {
  const { datos, error } = useCarga('/api/ventas/productos')
  const [elegida, setElegida] = useState(null) // null = Todos

  if (error) return <Mensaje tipo="error">{error}</Mensaje>
  if (!datos) return <p className="text-texto-suave">Cargando productos…</p>
  if (datos.categorias.length === 0) return <Mensaje tipo="info">Todavía no hay productos.</Mensaje>

  const productos = datos.categorias
    .filter((c) => elegida === null || c.id_categoria === elegida)
    .flatMap((c) => c.productos.map((p) => ({ ...p, categoria: c.nombre })))

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-2" role="group" aria-label="Categorías">
        <button type="button" className={claseCategoria(elegida === null)} onClick={() => setElegida(null)}>
          Todos
        </button>
        {datos.categorias.map((c) => (
          <button key={c.id_categoria} type="button" className={claseCategoria(elegida === c.id_categoria)}
                  onClick={() => setElegida(c.id_categoria)}>
            {c.nombre}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {productos.map((producto) => {
          const enCarrito = carrito.find((p) => p.id_producto === producto.id_producto)
          return (
            <button
              key={producto.id_producto}
              type="button"
              disabled={deshabilitado}
              onClick={() => onAgregar(producto)}
              aria-label={`Agregar ${producto.nombre}`}
              className={`relative flex flex-col gap-1 rounded-tarjeta border-2 bg-superficie p-2 text-left disabled:opacity-50 ${
                enCarrito ? 'border-primario' : 'border-borde'
              }`}
            >
              <span className={`flex h-24 w-full items-center justify-center rounded-campo ${buscarDibujo(producto.nombre, producto.categoria).fondo}`}>
                <Dibujo nombre={producto.nombre} categoria={producto.categoria} conFondo={false} tamano={76} />
              </span>
              <span className="px-1 font-bold">{producto.nombre}</span>
              <span className="mt-auto flex items-center justify-between gap-2 px-1">
                <span className="font-extrabold tabular-nums">{dinero(producto.precio)}</span>
                <span className="flex size-8 items-center justify-center rounded-full bg-rosa-claro text-primario">
                  <Plus size={18} aria-hidden="true" />
                </span>
              </span>
              {enCarrito && (
                <span className="absolute top-3 right-3 flex size-8 items-center justify-center rounded-full bg-primario text-chico font-bold text-primario-texto">
                  {enCarrito.cantidad}
                </span>
              )}
            </button>
          )
        })}
      </div>
    </div>
  )
}
