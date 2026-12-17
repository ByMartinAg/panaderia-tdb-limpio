/*
  Ventas del turno abierto: reimprimir el ticket (CU-05) y cancelar con
  autorización de administrador (CU-06).
  Dueño: Martin. Servidor: backend/rutas/ventas.py.

  RN-08: solo se cancela una venta completada del turno abierto. La que paga un
  encargo se cancela desde Encargos. El servidor lo vuelve a revisar.
*/
import { ArrowLeft, Ban, ReceiptText } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { api } from '../api.js'
import AutorizacionAdmin from '../componentes/AutorizacionAdmin.jsx'
import Boton from '../componentes/Boton.jsx'
import VentanaTicket from '../componentes/cobro/VentanaTicket.jsx'
import Dato from '../componentes/Dato.jsx'
import Encabezado from '../componentes/Encabezado.jsx'
import EstadoVacio from '../componentes/EstadoVacio.jsx'
import Etiqueta from '../componentes/Etiqueta.jsx'
import Mensaje from '../componentes/Mensaje.jsx'
import Tabla from '../componentes/Tabla.jsx'
import { aCentavos, deCentavos, dinero, hora } from '../formato.js'
import useCarga from '../useCarga.js'

function EstadoVenta({ venta }) {
  if (venta.estado === 'cancelada') return <Etiqueta tipo="error">Cancelada</Etiqueta>
  if (venta.paga_encargo) return <Etiqueta>Encargo {venta.id_encargo}</Etiqueta>
  return <Etiqueta tipo="exito">Completada</Etiqueta>
}

export default function VentasTurno() {
  const navegar = useNavigate()
  const { datos, error, recargar } = useCarga('/api/ventas/turno-actual')
  const [verFolio, setVerFolio] = useState(null)
  const [cancelando, setCancelando] = useState(null) // venta que se va a cancelar
  const [aviso, setAviso] = useState('')
  const ventas = datos?.ventas ?? []
  const completadas = ventas.filter((v) => v.estado === 'completada')
  const vendido = completadas.reduce((suma, v) => suma + aCentavos(v.total), 0)

  const cancelar = async (autorizacion) => {
    await api.post(`/api/ventas/${cancelando.folio}/cancelar`, { autorizacion })
    setAviso(`Venta ${cancelando.folio} cancelada.`)
    setCancelando(null)
    recargar()
  }

  const columnas = [
    { clave: 'folio', titulo: 'Folio' },
    { clave: 'fecha', titulo: 'Hora', formato: hora },
    { clave: 'cobro', titulo: 'Cobró' },
    { clave: 'total', titulo: 'Total', alinear: 'derecha', formato: dinero },
    { clave: 'estado', titulo: 'Estado', formato: (_, venta) => <EstadoVenta venta={venta} /> },
    {
      clave: 'acciones',
      titulo: 'Acciones',
      alinear: 'derecha',
      formato: (_, venta) => (
        <div className="flex flex-wrap justify-end gap-2">
          <Boton variante="suave" icono={ReceiptText} onClick={() => setVerFolio(venta.folio)}>
            Ticket
          </Boton>
          {venta.estado === 'completada' && !venta.paga_encargo && (
            <Boton variante="suave" icono={Ban} onClick={() => setCancelando(venta)}>
              Cancelar
            </Boton>
          )}
        </div>
      ),
    },
  ]

  let contenido
  if (error) contenido = <Mensaje tipo="error">{error}</Mensaje>
  else if (!datos) contenido = <p className="text-texto-suave">Cargando…</p>
  else if (ventas.length === 0) contenido = <EstadoVacio dibujo="concha" titulo="Todavía no hay ventas en este turno" />
  else {
    contenido = (
      <>
        <div className="grid gap-3 sm:grid-cols-3">
          <Dato titulo="Completadas" valor={completadas.length} />
          <Dato titulo="Total vendido" valor={dinero(deCentavos(vendido))} />
          <Dato titulo="Canceladas" valor={ventas.length - completadas.length} />
        </div>
        <Tabla columnas={columnas} filas={ventas} claveFila="folio" />
        {ventas.some((v) => v.paga_encargo) && (
          <p className="text-chico text-texto-suave">La venta de un encargo se cancela desde Encargos.</p>
        )}
      </>
    )
  }

  return (
    <section className="flex flex-col gap-5">
      <Encabezado titulo="Ventas del turno" />
      <Boton variante="secundario" icono={ArrowLeft} className="self-start" onClick={() => navegar('/ventas')}>
        Volver a cobrar
      </Boton>
      <Mensaje tipo="exito">{aviso}</Mensaje>
      {contenido}
      <VentanaTicket folio={verFolio} onCerrar={() => setVerFolio(null)} />
      <AutorizacionAdmin
        abierta={cancelando !== null}
        titulo="Cancelar venta"
        textoBoton="Cancelar venta"
        varianteBoton="peligro"
        motivo={cancelando &&
          `Un administrador debe autorizar. La venta de ${dinero(cancelando.total)} deja de contar en el corte y no se puede recuperar.`}
        onAutorizar={cancelar}
        onCancelar={() => setCancelando(null)}
      />
    </section>
  )
}
