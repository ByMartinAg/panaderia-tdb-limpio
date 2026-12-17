/*
  Encargos pendientes: buscar (CU-15), entregar (CU-08) y cancelar (CU-09).
  Dueño: Martin. Solo el dueño modifica este archivo.
  Servidor: backend/rutas/encargos.py (rutas bajo /api/encargos).

  El panadero solo ve la lista; el servidor también le niega lo demás.
*/
import { Ban, PackageCheck, Plus } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { api } from '../api.js'
import AutorizacionAdmin from '../componentes/AutorizacionAdmin.jsx'
import Boton from '../componentes/Boton.jsx'
import Campo from '../componentes/Campo.jsx'
import Encabezado from '../componentes/Encabezado.jsx'
import VentanaEntregar from '../componentes/encargos/VentanaEntregar.jsx'
import Etiqueta from '../componentes/Etiqueta.jsx'
import Mensaje from '../componentes/Mensaje.jsx'
import Tabla from '../componentes/Tabla.jsx'
import { useSesion } from '../contexto/SesionContext.jsx'
import { dinero, fechaHora, hoyLocal } from '../formato.js'
import useCarga from '../useCarga.js'

// Las fechas AAAA-MM-DDTHH:MM se pueden comparar como texto
function yaPaso(fechaEntrega) {
  const ahora = new Date()
  const dosCifras = (n) => String(n).padStart(2, '0')
  return fechaEntrega.slice(0, 16) < `${hoyLocal(ahora)}T${dosCifras(ahora.getHours())}:${dosCifras(ahora.getMinutes())}`
}

function motivoCancelar(encargo) {
  return encargo.turno_abierto
    ? `Su venta de ${dinero(encargo.total)} también se cancela y deja de contar en el corte.`
    : 'El turno en que se cobró ya cerró: la venta y el corte no cambian. Si devuelves el dinero, es fuera del sistema.'
}

export default function Encargos() {
  const { empleado } = useSesion()
  const navegar = useNavigate()
  const puedeOperar = empleado.rol !== 'panadero'
  const [texto, setTexto] = useState('')
  const [buscar, setBuscar] = useState('')
  const [entregando, setEntregando] = useState(null)
  const [cancelando, setCancelando] = useState(null)
  const [aviso, setAviso] = useState('')
  const { datos, error, recargar } = useCarga(`/api/encargos/pendientes?buscar=${encodeURIComponent(buscar)}`)

  // Espera a que se termine de escribir antes de buscar
  useEffect(() => {
    const espera = setTimeout(() => setBuscar(texto.trim()), 400)
    return () => clearTimeout(espera)
  }, [texto])

  const entregado = () => {
    setAviso(`Encargo ${entregando.folio} entregado.`)
    setEntregando(null)
    recargar()
  }

  const cancelar = async (autorizacion) => {
    const respuesta = await api.post(`/api/encargos/${cancelando.folio}/cancelar`, { autorizacion })
    setAviso(
      `Encargo ${cancelando.folio} cancelado${respuesta.venta_cancelada ? ' junto con su venta' : '; su venta no cambió'}.`,
    )
    setCancelando(null)
    recargar()
  }

  const columnas = [
    { clave: 'folio', titulo: 'Folio' },
    {
      clave: 'cliente',
      titulo: 'Cliente y teléfono',
      formato: (cliente, e) => (
        <div>
          <p className="font-bold">{cliente}</p>
          <p className="text-chico text-texto-suave">{e.telefono}</p>
        </div>
      ),
    },
    { clave: 'productos', titulo: 'Productos' },
    {
      clave: 'fecha_entrega',
      titulo: 'Entrega',
      formato: (valor) => (
        <div>
          <p>{fechaHora(valor)}</p>
          {yaPaso(valor) && <Etiqueta tipo="error">Atrasado</Etiqueta>}
        </div>
      ),
    },
    { clave: 'total', titulo: 'Pagado', alinear: 'derecha', formato: dinero },
  ]
  if (puedeOperar) {
    columnas.push({
      clave: 'acciones',
      titulo: 'Acciones',
      alinear: 'derecha',
      formato: (_, encargo) => (
        <div className="flex flex-col items-end gap-2">
          <Boton variante="secundario" icono={PackageCheck} onClick={() => setEntregando(encargo)}>
            Entregar
          </Boton>
          <Boton variante="suave" icono={Ban} onClick={() => setCancelando(encargo)}>
            Cancelar
          </Boton>
        </div>
      ),
    })
  }

  return (
    <section className="flex flex-col gap-5">
      <Encabezado
        titulo="Encargos"
        acciones={puedeOperar && <Boton icono={Plus} onClick={() => navegar('/encargos/nuevo')}>Nuevo encargo</Boton>}
      />
      <Campo etiqueta="Buscar por folio o nombre" id="buscar-encargo" type="search" maxLength={80}
             value={texto} onChange={(e) => setTexto(e.target.value)} className="sm:max-w-ventana" />
      <Mensaje tipo="exito">{aviso}</Mensaje>
      <Mensaje tipo="error">{error}</Mensaje>
      {!datos && !error && <p className="text-texto-suave">Cargando…</p>}
      {datos && (
        <Tabla columnas={columnas} filas={datos.encargos} claveFila="folio"
               vacio={buscar ? 'No hay encargos pendientes con ese dato' : 'No hay encargos pendientes.'} />
      )}
      <VentanaEntregar encargo={entregando} onEntregado={entregado} onCerrar={() => setEntregando(null)} />
      <AutorizacionAdmin
        abierta={cancelando !== null}
        titulo="Cancelar encargo"
        textoBoton="Cancelar encargo"
        varianteBoton="peligro"
        motivo={cancelando && motivoCancelar(cancelando)}
        onAutorizar={cancelar}
        onCancelar={() => setCancelando(null)}
      />
    </section>
  )
}
