/*
  Un insumo usado en la producción: nombre, existencia, cantidad con su unidad
  y botón para quitarlo. "error" marca la cantidad (vacía o que no alcanza).
*/
import { X } from 'lucide-react'
import { cantidad } from '../../formato.js'
import Boton from '../Boton.jsx'

export default function RenglonInsumo({ insumo, valor, error, onCambiar, onQuitar, deshabilitado }) {
  const id = `insumo-${insumo.id_insumo}`

  return (
    <li className="flex flex-col gap-2 border-b border-borde pb-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <label htmlFor={id} className="block font-bold break-words">
            {insumo.nombre}
          </label>
          <p className="text-chico text-texto-suave">Hay {cantidad(insumo.existencia, insumo.unidad)}</p>
        </div>
        <Boton
          variante="suave"
          icono={X}
          className="shrink-0 bg-fondo! px-3!"
          onClick={onQuitar}
          disabled={deshabilitado}
          aria-label={`Quitar ${insumo.nombre}`}
        >
          Quitar
        </Boton>
      </div>
      <div
        className={`flex min-h-campo items-center rounded-campo bg-superficie pr-4 ${
          error ? 'border-2 border-error' : 'border border-borde'
        } focus-within:border-primario`}
      >
        <input
          id={id}
          inputMode="decimal"
          autoComplete="off"
          placeholder="Cantidad"
          value={valor}
          onChange={(e) => onCambiar(e.target.value)}
          disabled={deshabilitado}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          className="min-h-campo w-full min-w-0 flex-1 rounded-campo bg-superficie px-4 text-grande font-semibold tabular-nums"
        />
        <span className="text-texto-suave">{insumo.unidad}</span>
      </div>
      {error && (
        <p id={`${id}-error`} className="text-etiqueta font-semibold text-error">
          {error}
        </p>
      )}
    </li>
  )
}
