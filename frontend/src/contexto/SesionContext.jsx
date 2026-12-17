/*
  Sesión del empleado (CU-01) y configuración de la panadería.

  En cualquier componente:
    const { empleado, config, entrar, salir } = useSesion()
    empleado -> { id_empleado, nombre, rol, usuario } o null
*/
import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import {
  avisarAlPerderSesion,
  cerrarSesion,
  iniciarSesion,
  obtenerConfiguracion,
  obtenerSesion,
} from '../api.js'

const SesionContext = createContext(null)

export function SesionProvider({ children }) {
  const [empleado, setEmpleado] = useState(null)
  const [config, setConfig] = useState({ nombre_panaderia: 'Panadería' })
  const [cargando, setCargando] = useState(true)

  // Al abrir la app: nombre de la panadería y sesión que ya exista
  useEffect(() => {
    avisarAlPerderSesion(() => setEmpleado(null))
    Promise.allSettled([obtenerConfiguracion(), obtenerSesion()]).then(([conf, sesion]) => {
      if (conf.status === 'fulfilled') setConfig(conf.value)
      if (sesion.status === 'fulfilled') setEmpleado(sesion.value.empleado)
      setCargando(false)
    })
  }, [])

  const entrar = useCallback(async (usuario, contrasena) => {
    const respuesta = await iniciarSesion(usuario, contrasena)
    setEmpleado(respuesta.empleado)
    return respuesta.empleado
  }, [])

  const salir = useCallback(async () => {
    try {
      await cerrarSesion()
    } finally {
      setEmpleado(null)
    }
  }, [])

  return (
    <SesionContext.Provider value={{ empleado, config, cargando, entrar, salir }}>
      {children}
    </SesionContext.Provider>
  )
}

export function useSesion() {
  return useContext(SesionContext)
}
