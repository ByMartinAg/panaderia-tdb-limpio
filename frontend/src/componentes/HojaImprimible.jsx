/*
  Hoja imprimible para tickets, comprobantes y reportes.

  <HojaImprimible tipo="ticket" titulo="Ticket 18" subtitulo="Cajero: Ana López">
    <LineaHoja etiqueta="3 Bolillo" valor="$9.00" />
    <LineaHoja etiqueta="Total" valor="$28.00" destacado />
  </HojaImprimible>

  <HojaImprimible tipo="reporte" titulo="Corte de caja" subtitulo="5 oct 2026">
    <Tabla ... />
  </HojaImprimible>

  Opciones:
    soloImpresion        la hoja no se ve en pantalla, solo sale en papel
    botonImprimir={false} sin el botón de abajo; la página pone el suyo:
                         <Boton icono={Printer} onClick={imprimir}>Imprimir</Boton>
    alImprimir           función que se llama antes de imprimir

  Al imprimir solo sale esta hoja, esté en una página, un panel o una ventana
  (estilos.css): sin el menú, sin recortes y sin páginas vacías de más.
  El ticket usa papel de 80 mm con el largo justo; el reporte, hoja carta.
*/
import { Printer } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { useSesion } from '../contexto/SesionContext.jsx'
import { fecha, hoyLocal } from '../formato.js'
import Boton from './Boton.jsx'

// Para un botón Imprimir puesto fuera de la hoja
export function imprimir() {
  window.print()
}

// Renglón de la hoja: texto a la izquierda y valor a la derecha.
// "destacado" es para el total: letra grande y línea arriba.
export function LineaHoja({ etiqueta, valor, destacado = false }) {
  return (
    <div
      className={`flex items-baseline justify-between gap-3 py-1 ${
        destacado ? 'mt-2 border-t border-borde pt-3 text-dato font-extrabold' : ''
      }`}
    >
      <span>{etiqueta}</span>
      <span className="tabular-nums whitespace-nowrap">{valor}</span>
    </div>
  )
}

// Mide el ticket con el ancho del papel para pedir una página del largo justo
function medirTicketEnMm(hoja) {
  const clon = hoja.cloneNode(true)
  clon.classList.remove('hoja-imprimible', 'hoja-solo-impresion')
  Object.assign(clon.style, {
    position: 'fixed',
    left: '-10000px',
    top: '0',
    width: '72mm',
    padding: '0',
    fontSize: '10pt',
    display: 'block',
    visibility: 'hidden',
  })
  document.body.appendChild(clon)
  const alto = clon.getBoundingClientRect().height
  clon.remove()
  return Math.ceil((alto * 25.4) / 96) + 12 // px a mm, más margen
}

export default function HojaImprimible({
  tipo = 'reporte',
  titulo,
  subtitulo,
  children,
  alImprimir,
  soloImpresion = false,
  botonImprimir = true,
}) {
  const { config } = useSesion()
  const hoja = useRef(null)
  const esTicket = tipo === 'ticket'
  const momento = new Date()
  const impreso = `${fecha(hoyLocal(momento))}, ${momento.getHours()}:${String(momento.getMinutes()).padStart(2, '0')}`

  // El ticket pone su tamaño de papel justo antes de imprimir y lo quita después
  useEffect(() => {
    if (!esTicket) return undefined
    let estilo = null
    const antes = () => {
      if (!hoja.current) return
      estilo = document.createElement('style')
      estilo.textContent = `@page { size: 80mm ${medirTicketEnMm(hoja.current)}mm; margin: 4mm; }`
      document.head.appendChild(estilo)
    }
    const despues = () => {
      estilo?.remove()
      estilo = null
    }
    window.addEventListener('beforeprint', antes)
    window.addEventListener('afterprint', despues)
    return () => {
      window.removeEventListener('beforeprint', antes)
      window.removeEventListener('afterprint', despues)
      despues()
    }
  }, [esTicket])

  const alPresionarImprimir = () => {
    alImprimir?.()
    imprimir()
  }

  return (
    <div className={`flex flex-col items-center gap-3 ${soloImpresion ? 'hoja-solo-impresion' : ''}`}>
      <article
        ref={hoja}
        className={`hoja-imprimible ${soloImpresion ? 'hoja-solo-impresion' : ''} ${
          esTicket ? 'hoja-ticket w-full max-w-xs' : 'hoja-reporte w-full'
        } rounded-tarjeta border border-borde bg-superficie p-5`}
      >
        <header className={`mb-3 border-b border-borde pb-3 ${esTicket ? 'text-center' : ''}`}>
          <p className="text-grande font-extrabold">{config.nombre_panaderia}</p>
          {titulo && <h2 className={esTicket ? 'font-bold' : 'text-panel font-extrabold'}>{titulo}</h2>}
          {subtitulo && <p className="text-chico text-texto-suave">{subtitulo}</p>}
          <p className="text-etiqueta text-texto-suave">Impreso: {impreso}</p>
        </header>
        {children}
      </article>
      {botonImprimir && !soloImpresion && (
        <Boton variante="secundario" icono={Printer} className="no-imprimir" onClick={alPresionarImprimir}>
          Imprimir
        </Boton>
      )}
    </div>
  )
}
