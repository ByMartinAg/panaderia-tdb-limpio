/*
  Protege una ruta de la pantalla:
  * sin sesión  -> manda al inicio de sesión
  * rol sin permiso -> muestra un aviso (el servidor también lo rechaza)
*/
import { Navigate, useLocation } from 'react-router-dom'
import { useSesion } from '../contexto/SesionContext.jsx'
import Mensaje from './Mensaje.jsx'

export default function RutaProtegida({ roles, children }) {
  const { empleado, cargando } = useSesion()
  const ubicacion = useLocation()

  if (cargando) {
    return <p className="p-6 text-texto-suave">Cargando…</p>
  }

  if (!empleado) {
    return <Navigate to="/login" replace state={{ desde: ubicacion.pathname }} />
  }

  if (roles && !roles.includes(empleado.rol)) {
    return <Mensaje tipo="error">No tienes permiso para entrar a esta sección.</Mensaje>
  }

  return children
}
