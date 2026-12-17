/*
  Registrar producción (CU-13, RN-10, RN-15): producto, piezas, para quién es
  e insumos usados. Todo se manda en una sola petición; si un insumo no
  alcanza (RN-12, 409) el servidor no guarda nada y aquí se conserva lo capturado.
  En la pantalla solo se revisa lo básico; lo demás lo valida el servidor.
*/
import { useRef, useState } from 'react'
import { api } from '../../api.js'
import { cantidad, fecha } from '../../formato.js'
import Boton from '../Boton.jsx'
import Campo from '../Campo.jsx'
import DibujoCuadro from '../catalogo/DibujoCuadro.jsx'
import Contador from '../Contador.jsx'
import Encabezado from '../Encabezado.jsx'
import Mensaje from '../Mensaje.jsx'
import PanelLateral, { ConPanel } from '../PanelLateral.jsx'
import useBorrador from '../useBorrador.js'
import ElegirInsumo from './ElegirInsumo.jsx'
import RenglonInsumo from './RenglonInsumo.jsx'
import usePantallaAmplia from './usePantallaAmplia.js'

const VACIA = { id_producto: null, piezas: 0, id_encargo: '', insumos: [] } // insumos: [{ id_insumo, cantidad }]

// Mayor que 0 y hasta 3 decimales, como la acepta el servidor
const cantidadValida = (texto) => /^\d+(\.\d{1,3})?$/.test(texto) && Number(texto) > 0

export default function NuevaProduccion({ opciones, onRechazada, onGuardada, onVolver }) {
  const [captura, setCaptura] = useBorrador('produccion', VACIA)
  const [intentado, setIntentado] = useState(false) // tras el primer intento los errores se ven en vivo
  const [error, setError] = useState('')
  const [noAlcanzo, setNoAlcanzo] = useState(false) // tras un 409 se marcan los que no alcanzan
  const [eligiendo, setEligiendo] = useState(false)
  const [guardando, setGuardando] = useState(false)
  const ocupado = useRef(false) // frena un doble clic antes de que el botón se bloquee
  const amplia = usePantallaAmplia()

  const cambiar = (cambios) => setCaptura({ ...captura, ...cambios })
  const insumoDe = (id) => opciones.insumos.find((i) => i.id_insumo === id)
  const usados = captura.insumos.filter((u) => insumoDe(u.id_insumo)) // por si borraron un insumo
  const producto = opciones.productos.find((p) => p.id_producto === captura.id_producto)
  const encargo = opciones.encargos.find((e) => String(e.id_encargo) === captura.id_encargo)
  const libres = opciones.insumos.filter((i) => !usados.some((u) => u.id_insumo === i.id_insumo))

  const cambiarCantidad = (id, valor) =>
    cambiar({ insumos: usados.map((u) => (u.id_insumo === id ? { ...u, cantidad: valor } : u)) })
  const quitar = (id) => cambiar({ insumos: usados.filter((u) => u.id_insumo !== id) })
  const agregar = (insumo) => {
    cambiar({ insumos: [...usados, { id_insumo: insumo.id_insumo, cantidad: '' }] })
    setEligiendo(false)
  }

  // Error de cada renglón: el de la validación o, tras un 409, si no alcanza la existencia
  const errorDe = (u) => {
    if (errores[u.id_insumo]) return errores[u.id_insumo]
    const insumo = insumoDe(u.id_insumo)
    if (noAlcanzo && Number(u.cantidad) > Number(insumo.existencia)) {
      return `No alcanza: hay ${cantidad(insumo.existencia, insumo.unidad)}.`
    }
    return ''
  }

  const validar = () => {
    const faltan = {}
    if (!producto) faltan.producto = 'Elige el producto.'
    if (captura.piezas < 1) faltan.piezas = 'Las piezas deben ser mayores que 0.'
    if (usados.length === 0) faltan.insumos = 'Agrega al menos un insumo.'
    for (const u of usados) {
      const texto = String(u.cantidad).trim()
      if (!texto) faltan[u.id_insumo] = 'Escribe la cantidad.'
      else if (!cantidadValida(texto)) faltan[u.id_insumo] = 'Escribe una cantidad mayor que 0, con hasta 3 decimales.'
    }
    return faltan
  }

  const errores = intentado ? validar() : {}

  const guardar = async () => {
    if (ocupado.current) return
    const faltan = validar()
    setIntentado(true)
    setError('')
    setNoAlcanzo(false)
    if (Object.keys(faltan).length > 0) return
    ocupado.current = true
    setGuardando(true)
    try {
      const respuesta = await api.post('/api/produccion', {
        id_producto: captura.id_producto,
        piezas: captura.piezas,
        id_encargo: captura.id_encargo || null, // RN-15: vacío = mostrador
        insumos: usados.map((u) => ({ id_insumo: u.id_insumo, cantidad: String(u.cantidad).trim() })),
      })
      setCaptura(VACIA)
      onGuardada(respuesta.produccion)
    } catch (e) {
      // Si el servidor contestó, la transacción se deshizo completa (RNF-08)
      setError(e.estado >= 400 ? `${e.message} No se guardó nada.` : e.message)
      if (e.estado === 409) {
        setNoAlcanzo(true)
        onRechazada() // la existencia o los encargos pudieron cambiar
      }
      ocupado.current = false
      setGuardando(false)
    }
  }

  const hayErrores = Object.keys(errores).length > 0
  const aviso = error || (hayErrores ? 'Revisa los datos marcados en rojo.' : '')
  const botonGuardar = (
    <Boton tamano="grande" className="w-full" cargando={guardando} onClick={guardar}>
      Guardar producción
    </Boton>
  )

  return (
    <section className="flex flex-col gap-5 pb-40 amplio:pb-0">
      <ConPanel
        panel={
          <PanelLateral
            titulo="Insumos usados"
            accion={
              amplia && (
                <div className="flex flex-col gap-3">
                  <Mensaje tipo="error">{aviso}</Mensaje>
                  {botonGuardar}
                </div>
              )
            }
          >
            {usados.length === 0 && (
              <p className={errores.insumos ? 'font-semibold text-error' : 'text-texto-suave'}>
                Agrega al menos un insumo.
              </p>
            )}
            {usados.length > 0 && (
              <ul className="flex flex-col gap-3">
                {usados.map((u) => (
                  <RenglonInsumo
                    key={u.id_insumo}
                    insumo={insumoDe(u.id_insumo)}
                    valor={u.cantidad}
                    error={errorDe(u)}
                    onCambiar={(valor) => cambiarCantidad(u.id_insumo, valor)}
                    onQuitar={() => quitar(u.id_insumo)}
                    deshabilitado={guardando}
                  />
                ))}
              </ul>
            )}
            <Boton
              variante="secundario"
              tamano="grande"
              className="w-full"
              onClick={() => setEligiendo(true)}
              disabled={guardando || libres.length === 0}
            >
              Agregar insumo
            </Boton>
          </PanelLateral>
        }
      >
        <Encabezado
          titulo="Registrar producción"
          acciones={
            <Boton variante="suave" onClick={onVolver} disabled={guardando}>
              Producción de hoy
            </Boton>
          }
        />

        <div role="group" aria-label="Producto" className="grid grid-cols-3 gap-3 sm:grid-cols-4">
          {opciones.productos.map((p) => {
            const elegido = p.id_producto === captura.id_producto
            return (
              <button
                key={p.id_producto}
                type="button"
                aria-pressed={elegido}
                disabled={guardando}
                onClick={() => cambiar({ id_producto: p.id_producto })}
                className={`flex flex-col items-center gap-2 rounded-tarjeta border-2 bg-superficie p-2 text-center font-bold disabled:opacity-50 ${
                  elegido ? 'border-primario' : 'border-superficie'
                }`}
              >
                <DibujoCuadro nombre={p.nombre} categoria={p.categoria} tamano={64} className="h-20 w-full rounded-campo" />
                <span className="break-words">{p.nombre}</span>
              </button>
            )
          })}
        </div>
        {errores.producto && <p className="text-etiqueta font-semibold text-error">{errores.producto}</p>}

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-tarjeta bg-superficie p-4 sm:p-5">
          <div className="min-w-0">
            <p className="text-grande font-extrabold">Piezas horneadas</p>
            <p className="text-texto-suave">{producto ? producto.nombre : 'Elige primero un producto.'}</p>
            {errores.piezas && <p className="text-etiqueta font-semibold text-error">{errores.piezas}</p>}
          </div>
          <Contador
            etiqueta="Piezas horneadas"
            valor={captura.piezas}
            onCambiar={(piezas) => cambiar({ piezas })}
            minimo={0}
            maximo={999999}
            deshabilitado={guardando}
          />
        </div>

        <Campo
          etiqueta="¿Para quién es?"
          id="encargo"
          como="select"
          value={captura.id_encargo}
          onChange={(e) => cambiar({ id_encargo: e.target.value })}
          disabled={guardando}
          ayuda={
            encargo
              ? `Lleva ${encargo.productos.map((p) => `${p.cantidad} ${p.nombre}`).join(', ')}. Esta producción no cuenta en el cotejo de mostrador.`
              : 'Si es para un encargo pendiente, elígelo aquí.'
          }
        >
          <option value="">Mostrador</option>
          {opciones.encargos.map((e) => (
            <option key={e.id_encargo} value={String(e.id_encargo)}>
              Encargo {e.id_encargo}, {e.cliente}, {fecha(e.fecha_entrega)}
            </option>
          ))}
        </Campo>
      </ConPanel>

      {/* En celular el botón queda fijo abajo, con el error a la vista */}
      {!amplia && (
        <div className="fixed inset-x-0 bottom-0 z-30 flex flex-col gap-2 border-t border-borde bg-superficie p-3">
          <Mensaje tipo="error">{aviso}</Mensaje>
          {botonGuardar}
        </div>
      )}

      {eligiendo && <ElegirInsumo insumos={libres} onElegir={agregar} onCerrar={() => setEligiendo(false)} />}
    </section>
  )
}
