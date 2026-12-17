/*
  Venta de mostrador (CU-05).
  Dueño: Martin. Solo el dueño modifica este archivo.
  Servidor: backend/rutas/ventas.py (rutas bajo /api/ventas).

  Abajo de 900 px se ven los productos o la venta (verVenta), no las dos cosas.
*/
import { ReceiptText } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { api } from '../api.js'
import Boton from '../componentes/Boton.jsx'
import { agregar, paraEnviar, piezas, textoPiezas, totalCentavos } from '../componentes/cobro/carrito.js'
import PanelSinTurno from '../componentes/cobro/PanelSinTurno.jsx'
import PanelVenta from '../componentes/cobro/PanelVenta.jsx'
import SelectorProductos from '../componentes/cobro/SelectorProductos.jsx'
import useBorrador from '../componentes/useBorrador.js'
import VentaGuardada from '../componentes/cobro/VentaGuardada.jsx'
import Encabezado from '../componentes/Encabezado.jsx'
import Etiqueta from '../componentes/Etiqueta.jsx'
import { ConPanel } from '../componentes/PanelLateral.jsx'
import { deCentavos, dinero } from '../formato.js'
import useCarga from '../useCarga.js'

export default function Ventas() {
  const navegar = useNavigate()
  const { datos, recargar } = useCarga('/api/turnos/actual')
  const [carrito, setCarrito] = useBorrador('venta', [])
  const [pagando, setPagando] = useState(false)
  const [recibido, setRecibido] = useState('')
  const [cobrando, setCobrando] = useState(false)
  const [error, setError] = useState('')
  const [ticket, setTicket] = useState(null)
  const [verVenta, setVerVenta] = useState(false)
  const sinTurno = datos !== null && datos.turno === null

  const nuevaVenta = () => {
    setTicket(null)
    setVerVenta(false)
  }

  const cambiarCarrito = (nuevo) => {
    setCarrito(nuevo)
    setError('')
    if (nuevo.length === 0) {
      setPagando(false)
      setRecibido('')
      setVerVenta(false)
    }
  }

  // Tocar un pan después de cobrar empieza la siguiente venta
  const agregarProducto = (producto) => {
    setTicket(null)
    cambiarCarrito(agregar(carrito, producto))
  }

  const cambiarPaso = (aPagar) => {
    setPagando(aPagar)
    setRecibido('')
    setError('')
  }

  const confirmar = async () => {
    setCobrando(true)
    setError('')
    try {
      const respuesta = await api.post('/api/ventas', { productos: paraEnviar(carrito), recibido })
      setTicket(respuesta.ticket)
      cambiarCarrito([])
      setVerVenta(true)
    } catch (e) {
      // No se reintenta solo: el cajero decide
      setError(e.message)
      if (e.estado === 409) recargar() // el turno se cerró mientras tanto
    } finally {
      setCobrando(false)
    }
  }

  let panel
  if (ticket) {
    panel = <VentaGuardada ticket={ticket} onNueva={nuevaVenta} />
  } else if (sinTurno) {
    panel = <PanelSinTurno titulo="Venta actual" texto="Abre un turno para vender" error={error} />
  } else {
    panel = (
      <PanelVenta
        carrito={carrito} onCarrito={cambiarCarrito} pagando={pagando} onPagar={cambiarPaso}
        recibido={recibido} onRecibido={setRecibido} cobrando={cobrando} error={error}
        onConfirmar={confirmar} onAgregarMas={() => setVerVenta(false)}
      />
    )
  }
  const panelEnCelular = verVenta || sinTurno

  return (
    <section className="flex flex-col gap-5">
      <Encabezado
        titulo="Ventas"
        estado={datos && <Etiqueta tipo={sinTurno ? 'neutra' : 'exito'}>{sinTurno ? 'Sin turno abierto' : 'Turno abierto'}</Etiqueta>}
        acciones={
          <Boton variante="secundario" icono={ReceiptText} onClick={() => navegar('/ventas/turno')}>
            Ventas del turno
          </Boton>
        }
      />
      <ConPanel panel={<div className={panelEnCelular ? 'contents' : 'hidden amplio:contents'}>{panel}</div>}>
        <div className={panelEnCelular ? 'hidden amplio:block' : 'pb-20 amplio:pb-0'}>
          <SelectorProductos carrito={carrito} onAgregar={agregarProducto} deshabilitado={cobrando} />
        </div>
      </ConPanel>

      {!panelEnCelular && carrito.length > 0 && (
        <div className="no-imprimir fixed inset-x-0 bottom-0 z-30 border-t border-borde bg-superficie p-3 amplio:hidden">
          <Boton tamano="grande" className="w-full" onClick={() => setVerVenta(true)}>
            {textoPiezas(piezas(carrito))}, {dinero(deCentavos(totalCentavos(carrito)))}, Ver venta
          </Boton>
        </div>
      )}
    </section>
  )
}
