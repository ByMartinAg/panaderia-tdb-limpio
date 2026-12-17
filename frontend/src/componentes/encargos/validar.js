// Datos del cliente (RN-19). El servidor los vuelve a revisar.
import { hoyLocal } from '../../formato.js'

export const CLIENTE_VACIO = { nombre: '', telefono: '', fecha: '', hora: '' }

export const fechaEntrega = (cliente) => `${cliente.fecha}T${cliente.hora}`

// Devuelve { campo: mensaje } solo con los campos que tienen error
export function revisarCliente(cliente, autorizacion) {
  const errores = {}
  if (!cliente.nombre.trim()) errores.nombre = 'Escribe el nombre del cliente.'
  if (!/^[0-9]{10}$/.test(cliente.telefono.trim())) errores.telefono = 'Debe tener 10 dígitos.'
  if (!cliente.fecha) errores.fecha = 'Escribe la fecha de entrega.'
  else if (cliente.fecha < hoyLocal()) errores.fecha = 'La fecha ya pasó.'
  if (!cliente.hora) errores.hora = 'Escribe la hora de entrega.'
  else if (!errores.fecha) {
    const ahora = new Date()
    ahora.setSeconds(0, 0)
    if (new Date(fechaEntrega(cliente)) < ahora) errores.hora = 'La hora ya pasó.'
  }
  if (!autorizacion.usuario.trim() || !autorizacion.contrasena) {
    errores.autorizacion = 'Escribe el usuario y la contraseña del administrador.'
  }
  return errores
}
