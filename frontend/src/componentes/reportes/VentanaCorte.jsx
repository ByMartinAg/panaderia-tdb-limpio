// Detalle completo de un corte, con el mismo componente de Turno de caja.
// Con la ventana abierta solo se imprime su hoja, no el reporte de atrás.
import { Printer } from 'lucide-react'
import useCarga from '../../useCarga.js'
import Boton from '../Boton.jsx'
import CorteTurno, { DetalleCorte, HojaCorte } from '../CorteTurno.jsx'
import { imprimir } from '../HojaImprimible.jsx'
import Mensaje from '../Mensaje.jsx'
import Ventana from '../Ventana.jsx'

export default function VentanaCorte({ idTurno, onCerrar }) {
  const { datos, error } = useCarga(idTurno ? `/api/turnos/${idTurno}/corte` : null)
  return (
    <Ventana
      abierta={idTurno !== null}
      titulo={`Corte del turno ${idTurno}`}
      onCerrar={onCerrar}
      acciones={datos && <Boton icono={Printer} onClick={imprimir}>Imprimir corte</Boton>}
    >
      <Mensaje tipo="error">{error}</Mensaje>
      {datos && (
        <div className="flex flex-col gap-4">
          <DetalleCorte corte={datos.corte} />
          <CorteTurno corte={datos.corte} />
          <HojaCorte corte={datos.corte} />
        </div>
      )}
      {!datos && !error && <p className="text-texto-suave">Cargando…</p>}
    </Ventana>
  )
}
