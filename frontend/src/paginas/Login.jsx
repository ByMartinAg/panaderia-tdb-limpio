/*
  Inicio de sesión (CU-01). Si los datos no coinciden, el servidor responde
  "Usuario o contraseña incorrectos." sin decir cuál dato falló.

  Mitad izquierda chocolate con cuernito, concha y dona y el nombre de la
  panadería; mitad derecha con el formulario. En celular, una arriba de la otra.
*/
import { useState } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import Boton from '../componentes/Boton.jsx'
import Campo from '../componentes/Campo.jsx'
import Mensaje from '../componentes/Mensaje.jsx'
import { useSesion } from '../contexto/SesionContext.jsx'

const PANES = [
  { nombre: 'cuernito', fondo: 'bg-vainilla' },
  { nombre: 'concha', fondo: 'bg-rosa-claro' },
  { nombre: 'dona', fondo: 'bg-cacao' },
]

export default function Login() {
  const { empleado, config, entrar, cargando } = useSesion()
  const [usuario, setUsuario] = useState('')
  const [contrasena, setContrasena] = useState('')
  const [error, setError] = useState('')
  const [enviando, setEnviando] = useState(false)
  const navegar = useNavigate()
  const ubicacion = useLocation()

  if (!cargando && empleado) {
    return <Navigate to="/" replace />
  }

  const enviar = async (evento) => {
    evento.preventDefault()
    if (!usuario.trim() || !contrasena) {
      setError('Escribe tu usuario y tu contraseña.')
      return
    }
    setEnviando(true)
    setError('')
    try {
      await entrar(usuario.trim().toLowerCase(), contrasena)
      navegar(ubicacion.state?.desde ?? '/', { replace: true })
    } catch (e) {
      setError(e.message)
      setContrasena('')
    } finally {
      setEnviando(false)
    }
  }

  return (
    <main className="flex min-h-dvh flex-col amplio:flex-row">
      <section className="sobre-chocolate flex flex-col items-center justify-center gap-6 bg-chocolate px-6 py-10 text-center amplio:w-1/2 amplio:py-6">
        <div className="flex items-end justify-center gap-3 sm:gap-5" aria-hidden="true">
          {PANES.map(({ nombre, fondo }, indice) => (
            <span
              key={nombre}
              className={`flex items-center justify-center rounded-full ${fondo} ${
                indice === 1 ? 'size-24 sm:size-36' : 'size-18 sm:size-28'
              }`}
            >
              <img src={`/dibujos/${nombre}.svg`} alt="" className="w-3/4" />
            </span>
          ))}
        </div>
        <p className="text-marca font-extrabold text-vainilla">{config.nombre_panaderia}</p>
      </section>

      <section className="flex flex-1 items-center justify-center bg-fondo px-4 py-10">
        <form onSubmit={enviar} className="flex w-full max-w-formulario flex-col gap-5">
          <h1 className="text-titulo font-extrabold">Inicia sesión</h1>
          <Campo
            etiqueta="Usuario"
            id="usuario"
            autoComplete="username"
            autoCapitalize="none"
            autoFocus
            value={usuario}
            onChange={(e) => setUsuario(e.target.value)}
          />
          <Campo
            etiqueta="Contraseña"
            id="contrasena"
            type="password"
            autoComplete="current-password"
            value={contrasena}
            onChange={(e) => setContrasena(e.target.value)}
          />
          <Mensaje tipo="error">{error}</Mensaje>
          <Boton type="submit" tamano="grande" cargando={enviando} className="w-full">
            Entrar
          </Boton>
        </form>
      </section>
    </main>
  )
}
