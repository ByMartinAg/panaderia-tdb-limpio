/*
  Confirmación antes de guardar el conteo de cierre (RN-16: uno por día, no se cambia).
  Mientras guarda no se puede cerrar, para que el resultado no se pierda.
*/
import Boton from '../Boton.jsx'
import Ventana from '../Ventana.jsx'

export default function ConfirmarConteo({ productos, piezas, guardando, onGuardar, onCerrar }) {
  const cerrar = () => !guardando && onCerrar()

  return (
    <Ventana
      abierta
      titulo="Guardar el conteo de hoy"
      onCerrar={cerrar}
      acciones={
        <>
          <Boton variante="secundario" tamano="grande" className="flex-1" onClick={cerrar} disabled={guardando}>
            Revisar
          </Boton>
          <Boton tamano="grande" className="flex-1" cargando={guardando} onClick={onGuardar}>
            Guardar conteo
          </Boton>
        </>
      }
    >
      <p className="text-texto-suave">
        Se guardan los {productos} {productos === 1 ? 'producto' : 'productos'} con {piezas}{' '}
        {piezas === 1 ? 'pieza sobrante' : 'piezas sobrantes'}. Solo hay un conteo por día y no se puede cambiar.
      </p>
    </Ventana>
  )
}
