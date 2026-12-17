import { Link } from 'react-router-dom'
import EstadoVacio from '../componentes/EstadoVacio.jsx'

export default function NoEncontrada() {
  return (
    <EstadoVacio
      dibujo="dona"
      titulo="Esta página no existe"
      texto="Revisa la dirección o regresa a tu primer módulo."
      accion={
        <Link
          to="/"
          className="inline-flex min-h-tactil items-center rounded-boton bg-primario px-5 font-bold text-primario-texto hover:bg-primario-oscuro"
        >
          Volver al inicio
        </Link>
      }
    />
  )
}
