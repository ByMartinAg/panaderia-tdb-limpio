/*
  Ventana (modal) de 440 px sobre la pantalla, con el fondo en chocolate al 60 %.

  <Ventana abierta={abierta} titulo="Cerrar turno" onCerrar={() => setAbierta(false)}
           acciones={<Boton onClick={cerrar}>Cerrar turno</Boton>}>
    ...contenido...
  </Ventana>

  Se cierra con la tecla Esc, tocando fuera o con el botón Cerrar.
  En celular no se sale de la pantalla: si el contenido es largo, se desplaza.
  Puede llevar una <HojaImprimible> (un ticket): al imprimir sale solo la hoja.
*/
import { X } from 'lucide-react'
import { useEffect, useId } from 'react'

export default function Ventana({ abierta, titulo, onCerrar, acciones, children }) {
  const idTitulo = useId()

  useEffect(() => {
    if (!abierta) return undefined
    const alPresionar = (evento) => {
      if (evento.key === 'Escape') onCerrar?.()
    }
    window.addEventListener('keydown', alPresionar)
    return () => window.removeEventListener('keydown', alPresionar)
  }, [abierta, onCerrar])

  if (!abierta) return null

  return (
    <div
      className="ventana fixed inset-0 z-50 flex items-center justify-center bg-chocolate/60 p-3 sm:p-4"
      onClick={onCerrar}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={idTitulo}
        className="flex max-h-[calc(100dvh-1.5rem)] w-full max-w-ventana flex-col rounded-panel bg-superficie sm:max-h-[calc(100dvh-2rem)]"
        onClick={(evento) => evento.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 py-3 pr-3 pl-6">
          <h2 id={idTitulo} className="text-panel font-extrabold">
            {titulo}
          </h2>
          <button
            type="button"
            onClick={onCerrar}
            className="inline-flex min-h-tactil min-w-tactil shrink-0 items-center justify-center gap-1 rounded-boton px-3 font-semibold text-texto-suave hover:bg-fondo"
          >
            <X size={20} aria-hidden="true" />
            Cerrar
          </button>
        </div>
        <div className="min-h-0 overflow-y-auto px-6 pb-6">{children}</div>
        {acciones && (
          <div className="flex flex-wrap justify-end gap-2 border-t border-borde px-6 py-4">{acciones}</div>
        )}
      </div>
    </div>
  )
}
