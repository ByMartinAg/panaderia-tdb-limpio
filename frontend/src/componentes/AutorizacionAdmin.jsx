/*
  Autorización de administrador en una ventana (cancelar ventas o encargos).

  <AutorizacionAdmin
    abierta={pidiendo}
    titulo="Cancelar venta"
    textoBoton="Cancelar venta"
    varianteBoton="peligro"
    motivo="Venta 18 por $28.00"
    onAutorizar={async (autorizacion) => {
      await api.post(`/api/ventas/${id}/cancelar`, { autorizacion })
    }}
    onCancelar={() => setPidiendo(false)}
  />

  "titulo", "textoBoton" y "varianteBoton" son opcionales
  ("Autorización de administrador", "Autorizar" y "primario").
  Este componente NO decide si las credenciales son válidas: las manda el
  módulo junto con la operación y el servidor las revisa en esa misma
  petición (auth.verificar_administrador). Si onAutorizar lanza un error
  (por ejemplo, 403 por contraseña mala), se muestra aquí, la ventana sigue
  abierta y la sesión no se cierra. Para usar los campos dentro de una
  página, sin ventana, está CamposAutorizacion.
*/
import { useState } from 'react'
import Boton from './Boton.jsx'
import CamposAutorizacion from './CamposAutorizacion.jsx'
import Mensaje from './Mensaje.jsx'
import Ventana from './Ventana.jsx'

const VACIA = { usuario: '', contrasena: '' }

export default function AutorizacionAdmin({
  abierta,
  motivo,
  onAutorizar,
  onCancelar,
  titulo = 'Autorización de administrador',
  textoBoton = 'Autorizar',
  varianteBoton = 'primario',
}) {
  const [autorizacion, setAutorizacion] = useState(VACIA)
  const [error, setError] = useState('')
  const [enviando, setEnviando] = useState(false)

  const limpiar = () => {
    setAutorizacion(VACIA)
    setError('')
  }

  const cancelar = () => {
    if (enviando) return
    limpiar()
    onCancelar?.()
  }

  const autorizar = async (evento) => {
    evento.preventDefault()
    if (!autorizacion.usuario.trim() || !autorizacion.contrasena) {
      setError('Escribe el usuario y la contraseña del administrador.')
      return
    }
    setEnviando(true)
    setError('')
    try {
      await onAutorizar({ usuario: autorizacion.usuario.trim().toLowerCase(), contrasena: autorizacion.contrasena })
      limpiar()
    } catch (e) {
      setError(e.message)
      setAutorizacion((actual) => ({ ...actual, contrasena: '' }))
    } finally {
      setEnviando(false)
    }
  }

  return (
    <Ventana abierta={abierta} titulo={titulo} onCerrar={cancelar}>
      <form onSubmit={autorizar} className="flex flex-col gap-4">
        {motivo && <p className="text-texto-suave">{motivo}</p>}
        <CamposAutorizacion valor={autorizacion} onCambiar={setAutorizacion} deshabilitado={enviando} />
        <Mensaje tipo="error">{error}</Mensaje>
        <div className="flex flex-wrap justify-end gap-2">
          <Boton variante="secundario" onClick={cancelar} disabled={enviando}>
            Regresar
          </Boton>
          <Boton type="submit" variante={varianteBoton} cargando={enviando}>
            {textoBoton}
          </Boton>
        </div>
      </form>
    </Ventana>
  )
}
