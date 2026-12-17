/*
  Paso 2: datos de quien recoge y autorización del administrador (RN-17, RN-19).
  "Continuar al cobro" solo revisa; todavía no se guarda nada.
*/
import { ArrowLeft } from 'lucide-react'
import { useState } from 'react'
import { api } from '../../api.js'
import { hoyLocal } from '../../formato.js'
import Boton from '../Boton.jsx'
import Campo from '../Campo.jsx'
import CamposAutorizacion from '../CamposAutorizacion.jsx'
import Mensaje from '../Mensaje.jsx'
import PanelLateral, { ConPanel } from '../PanelLateral.jsx'
import ResumenEncargo from './ResumenEncargo.jsx'
import { revisarCliente } from './validar.js'

export default function PasoDatos({ carrito, cliente, onCliente, autorizacion, onAutorizacion, errorInicial, onEditar, onContinuar }) {
  const [errores, setErrores] = useState({})
  const [error, setError] = useState(errorInicial)
  const [revisando, setRevisando] = useState(false)

  const cambiar = (campo) => (e) => {
    onCliente({ ...cliente, [campo]: e.target.value })
    setErrores({ ...errores, [campo]: undefined })
  }

  const continuar = async () => {
    const nuevos = revisarCliente(cliente, autorizacion)
    setErrores(nuevos)
    setError('')
    if (Object.keys(nuevos).length > 0) return
    setRevisando(true)
    try {
      const respuesta = await api.post('/api/encargos/autorizar', { autorizacion })
      onContinuar(respuesta.administrador)
    } catch (e) {
      setError(e.message)
      if (e.estado === 403) onAutorizacion({ ...autorizacion, contrasena: '' })
      setRevisando(false)
    }
  }

  return (
    <ConPanel
      panel={
        <PanelLateral
          titulo="Resumen"
          accion={
            <div className="flex flex-col gap-2">
              <Mensaje tipo="error">{error}</Mensaje>
              <Boton tamano="grande" onClick={continuar} cargando={revisando}>
                Continuar al cobro
              </Boton>
            </div>
          }
        >
          <ResumenEncargo carrito={carrito} />
          <Boton variante="suave" icono={ArrowLeft} className="shrink-0 self-start" onClick={onEditar} disabled={revisando}>
            Editar
          </Boton>
        </PanelLateral>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Campo etiqueta="Nombre de quien recoge" id="nombre" maxLength={80} autoComplete="off" className="sm:col-span-2"
               value={cliente.nombre} onChange={cambiar('nombre')} error={errores.nombre} />
        <Campo etiqueta="Teléfono" id="telefono" type="tel" inputMode="numeric" maxLength={10} autoComplete="off"
               className="sm:col-span-2" value={cliente.telefono} onChange={cambiar('telefono')} error={errores.telefono} />
        <Campo etiqueta="Fecha de entrega" id="fecha" type="date" min={hoyLocal()}
               value={cliente.fecha} onChange={cambiar('fecha')} error={errores.fecha} />
        <Campo etiqueta="Hora" id="hora" type="time" value={cliente.hora} onChange={cambiar('hora')} error={errores.hora} />
      </div>
      <h2 className="text-grande font-extrabold">Autorización del administrador</h2>
      <CamposAutorizacion valor={autorizacion} onCambiar={onAutorizacion} deshabilitado={revisando} />
      <Mensaje tipo="error">{errores.autorizacion}</Mensaje>
    </ConPanel>
  )
}
