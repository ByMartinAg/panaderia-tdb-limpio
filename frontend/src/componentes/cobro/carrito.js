/*
  Carrito de venta y de encargo: lista de { id_producto, nombre, precio,
  categoria, cantidad }. El total de aquí es solo para la pantalla: el que vale
  lo calcula el servidor con los precios de PRODUCTO (RN-07).
*/
import { aCentavos } from '../../formato.js'

export function agregar(carrito, producto) {
  if (!carrito.some((p) => p.id_producto === producto.id_producto)) {
    return [...carrito, { ...producto, cantidad: 1 }]
  }
  return carrito.map((p) => (p.id_producto === producto.id_producto ? { ...p, cantidad: p.cantidad + 1 } : p))
}

// Con 0 piezas el producto se quita
export function cambiarCantidad(carrito, idProducto, cantidad) {
  return carrito
    .map((p) => (p.id_producto === idProducto ? { ...p, cantidad } : p))
    .filter((p) => p.cantidad > 0)
}

export const piezas = (carrito) => carrito.reduce((suma, p) => suma + p.cantidad, 0)

export const totalCentavos = (carrito) => carrito.reduce((suma, p) => suma + aCentavos(p.precio) * p.cantidad, 0)

export const textoPiezas = (n) => `${n} ${n === 1 ? 'pieza' : 'piezas'}`

// Lo único que se manda al servidor de cada producto
export const paraEnviar = (carrito) => carrito.map(({ id_producto, cantidad }) => ({ id_producto, cantidad }))
