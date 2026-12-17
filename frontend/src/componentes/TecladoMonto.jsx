/*
  Teclado para capturar dinero: monto grande y 12 teclas (1 a 9, punto, 0 y Borrar).

  const [recibido, setRecibido] = useState('')
  <TecladoMonto etiqueta="Dinero recibido" valor={recibido} onCambiar={setRecibido}
                rapidos={['50', '100', '200', '500']} />

  "valor" es texto ("150.5"), listo para mandarlo al servidor o pasarlo a aCentavos().
  Máximo 2 decimales y 8 enteros (cabe en NUMBER(10,2)).
  También acepta el teclado físico (números, punto o coma y Retroceso), salvo
  cuando se está escribiendo en otro campo. Con tecladoFisico={false} se apaga,
  por ejemplo si hay dos teclados en la misma pantalla.
  "rapidos" (opcional) son botones que ponen ese monto de un toque. Cada uno es un
  monto ('100') o { etiqueta: 'Exacto', valor: '69.00' } para escribir otro texto.
*/
import { Delete } from 'lucide-react'
import { useEffect } from 'react'
import { dinero } from '../formato.js'

const TECLAS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', 'borrar']

// Agrega una tecla al texto respetando las reglas del monto
export function agregarTecla(texto, tecla) {
  if (tecla === 'borrar') return texto.slice(0, -1)
  if (tecla === '.') {
    if (texto.includes('.')) return texto
    return texto === '' ? '0.' : `${texto}.`
  }
  const [enteros, decimales] = texto.split('.')
  if (decimales !== undefined) {
    return decimales.length >= 2 ? texto : texto + tecla
  }
  if (enteros === '0') return tecla // sin ceros a la izquierda
  return enteros.length >= 8 ? texto : texto + tecla
}

// Lo que se ve en grande: "$150.5" mientras se escribe, "$0.00" si está vacío
function montoVisible(texto) {
  if (texto === '') return dinero('0')
  const [enteros, decimales] = texto.split('.')
  const conComas = dinero(enteros).replace(/\.00$/, '')
  return decimales === undefined ? conComas : `${conComas}.${decimales}`
}

export default function TecladoMonto({ etiqueta = 'Monto', valor, onCambiar, rapidos, tecladoFisico = true, deshabilitado = false }) {
  useEffect(() => {
    if (!tecladoFisico || deshabilitado) return undefined
    const alPresionar = (evento) => {
      const destino = evento.target
      // No se roba lo que el usuario escribe en un campo
      if (destino.closest?.('input, textarea, select, [contenteditable="true"]')) return
      if (evento.ctrlKey || evento.metaKey || evento.altKey) return
      let tecla = null
      if (/^\d$/.test(evento.key)) tecla = evento.key
      else if (evento.key === '.' || evento.key === ',') tecla = '.'
      else if (evento.key === 'Backspace') tecla = 'borrar'
      if (tecla === null) return
      evento.preventDefault()
      onCambiar(agregarTecla(valor, tecla))
    }
    window.addEventListener('keydown', alPresionar)
    return () => window.removeEventListener('keydown', alPresionar)
  }, [tecladoFisico, deshabilitado, valor, onCambiar])

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-1 rounded-tarjeta border border-borde bg-superficie px-5 py-2">
        <span className="text-etiqueta font-semibold text-texto-suave">{etiqueta}</span>
        <output aria-live="polite" className="text-dato-grande font-extrabold tabular-nums">
          {montoVisible(valor)}
        </output>
      </div>

      {rapidos?.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {rapidos.map((rapido) => {
            const { etiqueta: texto, valor: monto } =
              typeof rapido === 'object' ? rapido : { etiqueta: dinero(rapido), valor: rapido }
            return (
            <button
              key={texto}
              type="button"
              disabled={deshabilitado}
              onClick={() => onCambiar(String(monto))}
              className="min-h-tactil min-w-tactil flex-auto rounded-boton border-2 border-chocolate bg-superficie px-2.5 font-bold text-chocolate hover:bg-cacao disabled:opacity-50"
            >
              {texto}
            </button>
            )
          })}
        </div>
      )}

      <div className="grid grid-cols-3 gap-2">
        {TECLAS.map((tecla) => (
          <button
            key={tecla}
            type="button"
            disabled={deshabilitado}
            onClick={() => onCambiar(agregarTecla(valor, tecla))}
            className={`inline-flex min-h-tactil items-center justify-center gap-2 rounded-campo font-bold disabled:opacity-50 ${
              tecla === 'borrar'
                ? 'bg-rosa-claro text-grande text-primario hover:bg-cacao'
                : 'bg-fondo text-dato text-chocolate hover:bg-cacao'
            }`}
          >
            {tecla === 'borrar' ? (
              <>
                <Delete size={22} aria-hidden="true" />
                Borrar
              </>
            ) : (
              tecla
            )}
          </button>
        ))}
      </div>
    </div>
  )
}
