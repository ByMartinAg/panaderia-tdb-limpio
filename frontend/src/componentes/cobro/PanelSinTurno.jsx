// Sin turno abierto no se vende ni se registran encargos (RN-02)
import { useNavigate } from 'react-router-dom'
import Boton from '../Boton.jsx'
import Mensaje from '../Mensaje.jsx'
import PanelLateral from '../PanelLateral.jsx'

export default function PanelSinTurno({ titulo, texto, error }) {
  const navegar = useNavigate()
  return (
    <PanelLateral
      titulo={titulo}
      accion={
        <Boton tamano="grande" className="w-full" onClick={() => navegar('/turnos')}>
          Ir a Turno
        </Boton>
      }
    >
      <Mensaje tipo="error">{error}</Mensaje>
      <p className="font-bold">{texto}</p>
    </PanelLateral>
  )
}
