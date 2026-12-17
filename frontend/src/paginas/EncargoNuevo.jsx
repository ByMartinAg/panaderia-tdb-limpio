/*
  Nuevo encargo en 3 pasos: productos, datos y cobro (CU-07).
  Dueño: Martin. Servidor: backend/rutas/encargos.py.

  Lo capturado se conserva al ir y venir entre pasos. La contraseña del
  administrador solo está en el estado de esta pantalla.
*/
import { ArrowLeft } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { api } from '../api.js'
import Boton from '../componentes/Boton.jsx'
import Carrito from '../componentes/cobro/Carrito.jsx'
import { agregar, paraEnviar, piezas, totalCentavos } from '../componentes/cobro/carrito.js'
import SelectorProductos from '../componentes/cobro/SelectorProductos.jsx'
import Encabezado from '../componentes/Encabezado.jsx'
import EncargoRegistrado from '../componentes/encargos/EncargoRegistrado.jsx'
import PasoCobro from '../componentes/encargos/PasoCobro.jsx'
import PasoDatos from '../componentes/encargos/PasoDatos.jsx'
import { CLIENTE_VACIO, fechaEntrega } from '../componentes/encargos/validar.js'
import EstadoVacio from '../componentes/EstadoVacio.jsx'
import Etiqueta from '../componentes/Etiqueta.jsx'
import { LineaHoja } from '../componentes/HojaImprimible.jsx'
import Mensaje from '../componentes/Mensaje.jsx'
import PanelLateral, { ConPanel } from '../componentes/PanelLateral.jsx'
import useBorrador from '../componentes/useBorrador.js'
import { deCentavos, dinero } from '../formato.js'
import useCarga from '../useCarga.js'

const SIN_AUTORIZACION = { usuario: '', contrasena: '' }
const TITULOS = ['Productos', 'Datos', 'Cobro']

export default function EncargoNuevo() {
  const navegar = useNavigate()
  const { datos, recargar } = useCarga('/api/turnos/actual')
  const [carrito, setCarrito] = useBorrador('encargo-carrito', [])
  const [cliente, setCliente] = useBorrador('encargo-cliente', CLIENTE_VACIO)
  const [autorizacion, setAutorizacion] = useState(SIN_AUTORIZACION)
  const [administrador, setAdministrador] = useState('')
  const [paso, setPaso] = useState(1)
  const [recibido, setRecibido] = useState('')
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState('')
  const [comprobante, setComprobante] = useState(null)

  const irAPaso = (numero) => {
    setPaso(numero)
    setRecibido('')
    setError('')
  }

  const registrar = async () => {
    setGuardando(true)
    setError('')
    try {
      const respuesta = await api.post('/api/encargos', {
        nombre_cliente: cliente.nombre,
        telefono: cliente.telefono.trim(),
        fecha_encargo: fechaEntrega(cliente),
        productos: paraEnviar(carrito),
        recibido,
        autorizacion,
      })
      setComprobante(respuesta.comprobante)
      setAutorizacion(SIN_AUTORIZACION)
      setCarrito([])
      setCliente(CLIENTE_VACIO)
    } catch (e) {
      // No se reintenta solo: el cajero decide
      setError(e.message)
      if (e.estado === 403) {
        setAutorizacion({ ...autorizacion, contrasena: '' })
        setPaso(2)
        setRecibido('')
      }
      if (e.estado === 409) recargar()
    } finally {
      setGuardando(false)
    }
  }

  let contenido
  if (comprobante) {
    contenido = <EncargoRegistrado comprobante={comprobante} />
  } else if (datos && datos.turno === null) {
    contenido = (
      <>
        <Mensaje tipo="error">{error}</Mensaje>
        <EstadoVacio titulo="Abre un turno para registrar encargos"
                     accion={<Boton onClick={() => navegar('/turnos')}>Ir a Turno</Boton>} />
      </>
    )
  } else if (!datos) {
    contenido = <p className="text-texto-suave">Cargando…</p>
  } else if (paso === 1 || carrito.length === 0) {
    contenido = (
      <ConPanel
        panel={
          <PanelLateral
            titulo="Encargo"
            accion={
              <div className="flex flex-col gap-1">
                <LineaHoja etiqueta="Piezas" valor={piezas(carrito)} />
                <LineaHoja etiqueta="Total" valor={dinero(deCentavos(totalCentavos(carrito)))} destacado />
                <Boton tamano="grande" className="mt-2" onClick={() => irAPaso(2)} disabled={carrito.length === 0}>
                  Continuar con los datos
                </Boton>
              </div>
            }
          >
            {carrito.length === 0 ? (
              <p className="py-6 text-center text-texto-suave">Toca un pan para empezar</p>
            ) : (
              <Carrito carrito={carrito} onCambiar={setCarrito} />
            )}
          </PanelLateral>
        }
      >
        <SelectorProductos carrito={carrito} onAgregar={(producto) => setCarrito(agregar(carrito, producto))} />
      </ConPanel>
    )
  } else if (paso === 2) {
    contenido = (
      <PasoDatos
        carrito={carrito} cliente={cliente} onCliente={setCliente}
        autorizacion={autorizacion} onAutorizacion={setAutorizacion} errorInicial={error}
        onEditar={() => irAPaso(1)}
        onContinuar={(nombre) => {
          setAdministrador(nombre)
          irAPaso(3)
        }}
      />
    )
  } else {
    contenido = (
      <PasoCobro
        carrito={carrito} cliente={cliente} autorizo={administrador} recibido={recibido} onRecibido={setRecibido}
        guardando={guardando} error={error} onVolver={() => irAPaso(2)} onCobrar={registrar}
      />
    )
  }

  return (
    <section className="flex flex-col gap-5">
      <Encabezado
        titulo="Nuevo encargo"
        estado={!comprobante && <Etiqueta>Paso {paso} de 3: {TITULOS[paso - 1]}</Etiqueta>}
        acciones={
          !comprobante && (
            <Boton variante="secundario" icono={ArrowLeft} onClick={() => navegar('/encargos')} disabled={guardando}>
              Pendientes
            </Boton>
          )
        }
      />
      {contenido}
    </section>
  )
}
