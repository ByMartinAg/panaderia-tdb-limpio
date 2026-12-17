/* Dibujo del producto en un cuadro del color de su categoría. */
import { buscarDibujo } from '../../dibujos.js'
import Dibujo from '../Dibujo.jsx'

export default function DibujoCuadro({ nombre, categoria, tamano, className }) {
  const { fondo } = buscarDibujo(nombre, categoria)
  return (
    <span className={`flex shrink-0 items-center justify-center ${fondo} ${className}`}>
      <Dibujo nombre={nombre} categoria={categoria} conFondo={false} tamano={tamano} />
    </span>
  )
}
