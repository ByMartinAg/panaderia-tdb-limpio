/*
  Panel de la venta actual y del pago (CU-05). Recibe el estado de Ventas.jsx.
*/
import { Plus } from 'lucide-react'
import { deCentavos, dinero } from '../../formato.js'
import Boton from '../Boton.jsx'
import { LineaHoja } from '../HojaImprimible.jsx'
import Mensaje from '../Mensaje.jsx'
import PanelLateral from '../PanelLateral.jsx'
import Carrito from './Carrito.jsx'
import { piezas, totalCentavos } from './carrito.js'
import PagoEfectivo, { alcanza, CambioPago } from './PagoEfectivo.jsx'

export default function PanelVenta({ carrito, onCarrito, pagando, onPagar, recibido, onRecibido, cobrando, error, onConfirmar, onAgregarMas }) {
  const total = totalCentavos(carrito)
  // Solo en celular: regresa a los productos
  const agregarMas = (
    <Boton variante="suave" icono={Plus} className="shrink-0 amplio:hidden" onClick={onAgregarMas} disabled={cobrando}>
      Agregar más productos
    </Boton>
  )

  if (pagando && carrito.length > 0) {
    return (
      <PanelLateral
        titulo="Cobro"
        accion={
          <div className="flex flex-col gap-2">
            <Mensaje tipo="error">{error}</Mensaje>
            <CambioPago total={total} recibido={recibido} />
            <Boton tamano="grande" onClick={onConfirmar} cargando={cobrando} disabled={!alcanza(recibido, total)}>
              Confirmar cobro
            </Boton>
          </div>
        }
      >
        {agregarMas}
        <PagoEfectivo total={total} recibido={recibido} onRecibido={onRecibido}
                      onVolver={() => onPagar(false)} deshabilitado={cobrando} />
      </PanelLateral>
    )
  }

  return (
    <PanelLateral
      titulo="Venta actual"
      accion={
        carrito.length > 0 && (
          <div className="flex flex-col gap-1">
            <LineaHoja etiqueta="Piezas" valor={piezas(carrito)} />
            <LineaHoja etiqueta="Total" valor={dinero(deCentavos(total))} destacado />
            <Boton tamano="grande" className="mt-2" onClick={() => onPagar(true)}>
              Cobrar {dinero(deCentavos(total))}
            </Boton>
          </div>
        )
      }
    >
      {agregarMas}
      <Mensaje tipo="error">{error}</Mensaje>
      {carrito.length === 0 ? (
        <p className="py-6 text-center text-texto-suave">Toca un pan para empezar</p>
      ) : (
        <Carrito carrito={carrito} onCambiar={onCarrito} />
      )}
    </PanelLateral>
  )
}
