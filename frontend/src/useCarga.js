/*
  Carga datos del servidor al abrir una página.

    const { datos, cargando, error, recargar } = useCarga('/api/insumos')

    if (cargando) return <p>Cargando…</p>
    if (error) return <Mensaje tipo="error">{error}</Mensaje>
    ...
    await api.post('/api/insumos', nuevo)
    recargar()

  Si la ruta cambia (por ejemplo, con un filtro), vuelve a cargar.
  Con ruta null no pide nada (útil hasta que el usuario elige algo).
*/
import { useCallback, useEffect, useRef, useState } from 'react'
import { api } from './api.js'

export default function useCarga(ruta) {
  const [datos, setDatos] = useState(null)
  const [cargando, setCargando] = useState(Boolean(ruta))
  const [error, setError] = useState('')
  const [vuelta, setVuelta] = useState(0)
  const rutaAnterior = useRef(ruta)

  useEffect(() => {
    // Con otra ruta no se dejan a la vista los datos de la anterior.
    // Con recargar() sí se quedan mientras llegan los nuevos (no parpadea).
    if (rutaAnterior.current !== ruta) {
      rutaAnterior.current = ruta
      setDatos(null)
    }
    if (!ruta) {
      setError('')
      setCargando(false)
      return undefined
    }
    // Si la página se cierra o la ruta cambia antes de responder, se ignora la respuesta vieja
    let vigente = true
    setCargando(true)
    setError('')
    api
      .get(ruta)
      .then((respuesta) => {
        if (vigente) setDatos(respuesta)
      })
      .catch((e) => {
        if (vigente) {
          setDatos(null)
          setError(e.message)
        }
      })
      .finally(() => {
        if (vigente) setCargando(false)
      })
    return () => {
      vigente = false
    }
  }, [ruta, vuelta])

  const recargar = useCallback(() => setVuelta((n) => n + 1), [])

  return { datos, cargando, error, recargar }
}
