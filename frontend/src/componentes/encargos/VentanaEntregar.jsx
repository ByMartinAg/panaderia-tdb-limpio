// Confirmar la entrega (CU-08): el encargo ya se pagó, no hay cobro
import { useState } from 'react'
import { api } from '../../api.js'
import Boton from '../Boton.jsx'
import Mensaje from '../Mensaje.jsx'
import Ventana from '../Ventana.jsx'

export default function VentanaEntregar({ encargo, onEntregado, onCerrar }) {
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState('')

  const cerrar = () => {
    if (guardando) return
    setError('')
    onCerrar()
  }

  const entregar = async () => {
    setGuardando(true)
    setError('')
    try {
      await api.post(`/api/encargos/${encargo.folio}/entregar`)
      onEntregado()
    } catch (e) {
      setError(e.message)
    } finally {
      setGuardando(false)
    }
  }

  return (
    <Ventana abierta={encargo !== null} titulo="Entregar encargo" onCerrar={cerrar}
             acciones={<Boton onClick={entregar} cargando={guardando}>Marcar entregado</Boton>}>
      {encargo && (
        <p>
          {encargo.cliente} recoge {encargo.productos}. Ya está pagado, no cobres nada.
        </p>
      )}
      <Mensaje tipo="error" className="mt-3">{error}</Mensaje>
    </Ventana>
  )
}
