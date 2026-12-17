/*
  Dibujo de un producto sobre un círculo del color de su categoría.

  <Dibujo nombre="Concha" categoria="Pan dulce" />
  <Dibujo nombre="Rol de canela" categoria="Pan dulce" tamano={72} />  (sin SVG propio: usa concha)
  <Dibujo nombre="concha" conFondo={false} />                          (solo el dibujo)

  Busca public/dibujos/<nombre en minúsculas, sin acentos y con guiones>.svg.
  Si no existe usa el de la categoría: Pan salado, bolillo; Pan dulce, concha;
  Pasteles, pastel-tres-leches; otra, concha. La lista está en src/dibujos.js.
  Es decorativo (alt vacío): el nombre del producto siempre va escrito al lado.
*/
import { buscarDibujo } from '../dibujos.js'

export default function Dibujo({ nombre, categoria, tamano = 64, conFondo = true, className = '' }) {
  const { ruta, fondo } = buscarDibujo(nombre, categoria)

  if (!conFondo) {
    return <img src={ruta} alt="" width={tamano} height={tamano} className={`object-contain ${className}`} />
  }

  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-full ${fondo} ${className}`}
      style={{ width: tamano, height: tamano }}
    >
      <img src={ruta} alt="" className="h-3/4 w-3/4 object-contain" />
    </span>
  )
}
