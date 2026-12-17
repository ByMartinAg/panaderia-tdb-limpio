// Paso 3: se cobra el total y se manda todo junto (CU-07)
import { totalCentavos } from '../cobro/carrito.js'
import PagoEfectivo, { alcanza, CambioPago } from '../cobro/PagoEfectivo.jsx'
import Boton from '../Boton.jsx'
import Mensaje from '../Mensaje.jsx'
import PanelLateral, { ConPanel } from '../PanelLateral.jsx'
import ResumenEncargo from './ResumenEncargo.jsx'

export default function PasoCobro({ carrito, cliente, autorizo, recibido, onRecibido, guardando, error, onVolver, onCobrar }) {
  const total = totalCentavos(carrito)
  return (
    <ConPanel
      panel={
        <PanelLateral
          titulo="Cobro"
          accion={
            <div className="flex flex-col gap-2">
              <Mensaje tipo="error">{error}</Mensaje>
              <CambioPago total={total} recibido={recibido} />
              <Boton tamano="grande" onClick={onCobrar} cargando={guardando} disabled={!alcanza(recibido, total)}>
                Cobrar y registrar
              </Boton>
            </div>
          }
        >
          <PagoEfectivo total={total} recibido={recibido} onRecibido={onRecibido} onVolver={onVolver} deshabilitado={guardando} />
        </PanelLateral>
      }
    >
      <h2 className="text-panel font-extrabold">Resumen del encargo</h2>
      <div className="rounded-tarjeta border border-borde bg-superficie p-5">
        <ResumenEncargo carrito={carrito} cliente={cliente} autorizo={autorizo} />
      </div>
    </ConPanel>
  )
}
