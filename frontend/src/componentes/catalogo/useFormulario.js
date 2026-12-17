/*
  Lo común de los formularios de Catálogo, Insumos y Empleados: valores,
  errores de campos vacíos, mensaje del servidor y bloqueo mientras guarda.

  const { valores, campo, errores, error, guardando, enviar } = useFormulario({ nombre: '' })
  <Campo etiqueta="Nombre" id="nombre" {...campo('nombre')} error={errores.nombre} />
*/
import { useRef, useState } from 'react'

export default function useFormulario(inicial) {
  const [valores, setValores] = useState(inicial)
  const [errores, setErrores] = useState({})
  const [error, setError] = useState('')
  const [guardando, setGuardando] = useState(false)
  const ocupado = useRef(false) // frena un doble clic antes de que el botón se bloquee

  const cambiar = (nombre, valor) => setValores((antes) => ({ ...antes, [nombre]: valor }))
  const campo = (nombre) => ({ value: valores[nombre], onChange: (e) => cambiar(nombre, e.target.value) })

  // obligatorios: { nombreDelCampo: 'Escribe el nombre.' }. Lo demás lo valida el servidor.
  const enviar = async (obligatorios, guardar) => {
    if (ocupado.current) return
    const faltan = Object.fromEntries(
      Object.entries(obligatorios).filter(([nombre]) => !String(valores[nombre]).trim()),
    )
    setErrores(faltan)
    setError('')
    if (Object.keys(faltan).length > 0) return
    ocupado.current = true
    setGuardando(true)
    try {
      await guardar()
    } catch (e) {
      setError(e.message)
      ocupado.current = false
      setGuardando(false)
    }
  }

  return { valores, cambiar, campo, errores, error, guardando, enviar }
}
