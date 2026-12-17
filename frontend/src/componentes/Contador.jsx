/*
  Contador táctil: botón −, número y botón + (48 px cada uno).

  <Contador etiqueta="Conchas" valor={piezas} onCambiar={setPiezas} minimo={0} maximo={999} />

  El número también se puede escribir. Siempre queda entero y entre mínimo y máximo.
*/
import { Minus, Plus } from 'lucide-react'

export default function Contador({ etiqueta, valor, onCambiar, minimo = 0, maximo = 999999, deshabilitado = false }) {
  const ajustar = (numero) => Math.min(maximo, Math.max(minimo, numero))

  const escribir = (evento) => {
    const soloDigitos = evento.target.value.replace(/\D/g, '')
    onCambiar(ajustar(soloDigitos === '' ? minimo : Number(soloDigitos)))
  }

  const clase =
    'inline-flex h-tactil w-tactil items-center justify-center rounded-boton bg-cacao text-chocolate hover:bg-rosa-claro disabled:opacity-40'

  return (
    <div className="inline-flex items-center gap-2" role="group" aria-label={etiqueta}>
      <button
        type="button"
        className={clase}
        onClick={() => onCambiar(ajustar(valor - 1))}
        disabled={deshabilitado || valor <= minimo}
        aria-label={`Restar uno a ${etiqueta}`}
      >
        <Minus size={22} aria-hidden="true" />
      </button>
      <input
        type="text"
        inputMode="numeric"
        className="h-tactil w-16 rounded-campo border border-borde bg-superficie text-center text-grande font-bold tabular-nums"
        value={valor}
        onChange={escribir}
        onFocus={(evento) => evento.target.select()}
        disabled={deshabilitado}
        aria-label={`Cantidad de ${etiqueta}`}
      />
      <button
        type="button"
        className={clase}
        onClick={() => onCambiar(ajustar(valor + 1))}
        disabled={deshabilitado || valor >= maximo}
        aria-label={`Sumar uno a ${etiqueta}`}
      >
        <Plus size={22} aria-hidden="true" />
      </button>
    </div>
  )
}
