/*
  Como useState, pero lo capturado no se pierde al ir a otra pantalla (por
  ejemplo, a abrir un turno) y regresar. Vive solo en memoria y es de cada
  empleado. Aquí nunca se guardan contraseñas.

  const [carrito, setCarrito] = useBorrador('venta', [])
*/
import { useState } from 'react'
import { useSesion } from '../contexto/SesionContext.jsx'

const guardados = {}

export default function useBorrador(nombre, inicial) {
  const { empleado } = useSesion()
  const clave = `${nombre}-${empleado.id_empleado}`
  const [valor, setValor] = useState(guardados[clave] ?? inicial)
  const cambiar = (nuevo) => {
    guardados[clave] = nuevo
    setValor(nuevo)
  }
  return [valor, cambiar]
}
