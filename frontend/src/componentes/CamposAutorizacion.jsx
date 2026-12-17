/*
  Los dos campos de la autorización de administrador (usuario y contraseña).
  Es controlado desde fuera: la página guarda los valores.

  const [autorizacion, setAutorizacion] = useState({ usuario: '', contrasena: '' })
  <CamposAutorizacion valor={autorizacion} onCambiar={setAutorizacion} />
  ...
  await api.post('/api/encargos', { ...encargo, autorizacion })

  Lo usa AutorizacionAdmin dentro de una ventana, y Encargos directo en su página.
  El servidor revisa las credenciales en la misma petición (verificar_administrador).
*/
import Campo from './Campo.jsx'

export default function CamposAutorizacion({ valor, onCambiar, deshabilitado = false, prefijo = 'autorizacion' }) {
  const cambiar = (campo) => (evento) => onCambiar({ ...valor, [campo]: evento.target.value })

  return (
    <div className="flex flex-col gap-4">
      <Campo
        etiqueta="Usuario del administrador"
        id={`${prefijo}-usuario`}
        autoComplete="off"
        autoCapitalize="none"
        spellCheck={false}
        value={valor.usuario}
        onChange={cambiar('usuario')}
        disabled={deshabilitado}
      />
      <Campo
        etiqueta="Contraseña del administrador"
        id={`${prefijo}-contrasena`}
        type="password"
        autoComplete="off"
        value={valor.contrasena}
        onChange={cambiar('contrasena')}
        disabled={deshabilitado}
      />
    </div>
  )
}
