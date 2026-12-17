/*
  Turno abierto: datos y cierre (CU-10). RN-03: cierra quien lo abrió o un
  administrador; el servidor lo vuelve a revisar.
*/
import { ReceiptText, ShoppingBasket } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { api } from '../../api.js'
import { useSesion } from '../../contexto/SesionContext.jsx'
import { dinero, fecha, hora } from '../../formato.js'
import Boton from '../Boton.jsx'
import Dato from '../Dato.jsx'
import Mensaje from '../Mensaje.jsx'
import PanelLateral, { ConPanel } from '../PanelLateral.jsx'
import PanelMonto from './PanelMonto.jsx'

export default function TurnoAbierto({ turno, onCerrado, onActualizar }) {
  const { empleado } = useSesion()
  const navegar = useNavigate()
  const [cerrando, setCerrando] = useState(false)
  const esPropio = turno.id_empleado === empleado.id_empleado
  const esAdmin = empleado.rol === 'administrador'

  const cerrar = async (monto) => {
    const { corte } = await api.post(`/api/turnos/${turno.id_turno}/cerrar`, { fondo_final: monto })
    onCerrado(corte)
  }

  let panel
  if (!esPropio && !esAdmin) {
    panel = (
      <PanelLateral titulo="Al terminar el día">
        <Mensaje tipo="info">Solo {turno.cajero}, que abrió el turno, o un administrador pueden cerrarlo.</Mensaje>
      </PanelLateral>
    )
  } else if (cerrando) {
    panel = (
      <PanelMonto
        titulo="Cerrar turno"
        etiqueta="Fondo final"
        ayuda="Cuenta todo el efectivo del cajón, incluido el fondo inicial."
        textoBoton="Cerrar turno"
        mensajeVacio="Escribe el fondo final."
        onGuardar={cerrar}
        onVolver={() => setCerrando(false)}
        onActualizar={onActualizar}
      />
    )
  } else {
    panel = (
      <PanelLateral
        titulo="Al terminar el día"
        accion={
          <Boton tamano="grande" className="w-full" onClick={() => setCerrando(true)}>
            Contar y cerrar turno
          </Boton>
        }
      >
        <p className="text-texto-suave">Cuenta el efectivo del cajón y ciérralo para ver el corte.</p>
      </PanelLateral>
    )
  }

  return (
    <ConPanel panel={panel}>
      {!esPropio && esAdmin && (
        <Mensaje tipo="aviso">
          Este turno lo abrió {turno.cajero}. Si lo cierras, la diferencia queda a su nombre.
        </Mensaje>
      )}
      <div>
        <h2 className="text-panel font-extrabold">{turno.cajero}</h2>
        <p className="text-texto-suave">
          Abrió el {fecha(turno.fecha_apertura)} a las {hora(turno.fecha_apertura)}
        </p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Dato titulo="Fondo inicial" valor={dinero(turno.fondo_inicial)} />
        <Dato titulo="Ventas" valor={turno.num_ventas} />
        <Dato titulo="Total vendido" valor={dinero(turno.total_ventas)} className="sm:col-span-2" />
      </div>
      <div className="flex flex-wrap gap-3">
        <Boton tamano="grande" icono={ShoppingBasket} onClick={() => navegar('/ventas')}>
          Ir a cobrar
        </Boton>
        <Boton tamano="grande" variante="secundario" icono={ReceiptText} onClick={() => navegar('/ventas/turno')}>
          Ver ventas del turno
        </Boton>
      </div>
    </ConPanel>
  )
}
