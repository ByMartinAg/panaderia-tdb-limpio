/*
  Ventana de confirmación antes de eliminar (Volver / Eliminar).
  Si el servidor rechaza (409), la página muestra su mensaje arriba de la lista.
*/
import { useRef, useState } from 'react'
import Boton from '../Boton.jsx'
import Ventana from '../Ventana.jsx'

export default function ConfirmarEliminar({ titulo, texto, onEliminar, onEliminado, onRechazado, onCerrar }) {
  const [eliminando, setEliminando] = useState(false)
  const ocupado = useRef(false) // evita dos peticiones con un doble clic

  const eliminar = async () => {
    if (ocupado.current) return
    ocupado.current = true
    setEliminando(true)
    try {
      await onEliminar()
      onEliminado()
    } catch (e) {
      onRechazado(e.message)
    }
    setEliminando(false)
    onCerrar()
  }

  // Mientras elimina no se puede cerrar, para que el resultado no se pierda
  const cerrar = () => !eliminando && onCerrar()

  return (
    <Ventana
      abierta
      titulo={titulo}
      onCerrar={cerrar}
      acciones={
        <>
          <Boton variante="secundario" tamano="grande" className="flex-1" onClick={cerrar}>
            Volver
          </Boton>
          <Boton tamano="grande" className="flex-1" cargando={eliminando} onClick={eliminar}>
            Eliminar
          </Boton>
        </>
      }
    >
      <p className="text-texto-suave">{texto}</p>
    </Ventana>
  )
}
