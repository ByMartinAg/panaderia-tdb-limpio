/*
  Panel con el teclado de dinero para abrir o cerrar turno (CU-04, CU-10).
  Un monto vacío no se manda; cero escrito sí vale. Si el servidor rechaza,
  se ve su mensaje y el monto capturado no se pierde.
*/
import { useState } from 'react'
import Boton from '../Boton.jsx'
import Mensaje from '../Mensaje.jsx'
import PanelLateral from '../PanelLateral.jsx'
import TecladoMonto from '../TecladoMonto.jsx'

export default function PanelMonto({ titulo, etiqueta, ayuda, textoBoton, mensajeVacio, onGuardar, onVolver, onActualizar }) {
  const [monto, setMonto] = useState('')
  const [error, setError] = useState(null)
  const [guardando, setGuardando] = useState(false)

  const cambiar = (valor) => {
    setMonto(valor)
    setError(null)
  }

  const guardar = async () => {
    if (monto === '') {
      setError({ message: mensajeVacio })
      return
    }
    setGuardando(true)
    setError(null)
    try {
      await onGuardar(monto)
    } catch (e) {
      setError(e)
      setGuardando(false)
    }
  }

  return (
    <PanelLateral
      titulo={titulo}
      accion={
        <Boton tamano="grande" className="w-full" onClick={guardar} cargando={guardando}>
          {textoBoton}
        </Boton>
      }
    >
      {onVolver && (
        <Boton variante="suave" className="self-start" onClick={onVolver} disabled={guardando}>
          Volver
        </Boton>
      )}
      <Mensaje tipo="error">{error?.message}</Mensaje>
      {/* 409: otra pestaña u otro equipo ya cambió el turno */}
      {error?.estado === 409 && (
        <Boton variante="secundario" onClick={onActualizar}>
          Actualizar pantalla
        </Boton>
      )}
      <TecladoMonto etiqueta={etiqueta} valor={monto} onCambiar={cambiar} deshabilitado={guardando} />
      {ayuda && <p className="text-etiqueta text-texto-suave">{ayuda}</p>}
    </PanelLateral>
  )
}
