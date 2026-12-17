// Encargo guardado: folio, cambio a entregar y comprobante de 80 mm
import { Printer } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { dinero, fechaHora } from '../../formato.js'
import Boton from '../Boton.jsx'
import LineasProductos from '../cobro/LineasProductos.jsx'
import Dato from '../Dato.jsx'
import HojaImprimible, { imprimir, LineaHoja } from '../HojaImprimible.jsx'
import Mensaje from '../Mensaje.jsx'
import PanelLateral, { ConPanel } from '../PanelLateral.jsx'

function Datos({ comprobante }) {
  return (
    <>
      <LineaHoja etiqueta="Cliente" valor={comprobante.cliente} />
      <LineaHoja etiqueta="Teléfono" valor={comprobante.telefono} />
      <LineaHoja etiqueta="Entrega" valor={fechaHora(comprobante.fecha_entrega)} />
      <div className="mt-2 border-t border-borde pt-2">
        <LineasProductos productos={comprobante.productos} />
      </div>
      <LineaHoja etiqueta="Total pagado" valor={dinero(comprobante.total)} destacado />
    </>
  )
}

export default function EncargoRegistrado({ comprobante }) {
  const navegar = useNavigate()
  return (
    <ConPanel
      panel={
        <PanelLateral
          titulo="Cambio"
          accion={
            <div className="flex flex-col gap-2">
              <Boton variante="secundario" icono={Printer} onClick={imprimir}>
                Imprimir comprobante
              </Boton>
              <Boton tamano="grande" onClick={() => navegar('/encargos')}>
                Ver pendientes
              </Boton>
            </div>
          }
        >
          <Dato titulo="Entrega de cambio" valor={dinero(comprobante.cambio)} tipo="exito" />
          <div>
            <LineaHoja etiqueta="Total" valor={dinero(comprobante.total)} />
            <LineaHoja etiqueta="Recibido" valor={dinero(comprobante.recibido)} />
          </div>
        </PanelLateral>
      }
    >
      <Mensaje tipo="exito">Encargo registrado. Folio {comprobante.folio}</Mensaje>
      <div className="rounded-tarjeta border border-borde bg-superficie p-5">
        <Datos comprobante={comprobante} />
      </div>
      <HojaImprimible tipo="ticket" titulo={`Encargo ${comprobante.folio}`} soloImpresion>
        <Datos comprobante={comprobante} />
        <p className="mt-3 text-center font-bold">Presenta este comprobante para recoger</p>
      </HojaImprimible>
    </ConPanel>
  )
}
