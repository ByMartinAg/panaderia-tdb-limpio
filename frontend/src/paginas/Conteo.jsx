/*
  Conteo de cierre (CU-14, RN-16): sobrante de cada producto al cierre del día.
  Dueño: Fernando. Solo el dueño modifica este archivo.
  Servidor: backend/rutas/conteo.py (rutas bajo /api/conteo).
  Roles: panadero y administrador (el servidor responde 403 a los demás).

  Todos los productos empiezan en 0 y se guardan juntos en una sola petición.
  Si ya hay conteo de hoy se muestra solo para leer; un segundo conteo lo
  rechaza el servidor (409).
*/
import { useRef, useState } from 'react'
import { api } from '../api.js'
import Boton from '../componentes/Boton.jsx'
import ConfirmarConteo from '../componentes/conteo/ConfirmarConteo.jsx'
import TarjetaConteo from '../componentes/conteo/TarjetaConteo.jsx'
import Encabezado from '../componentes/Encabezado.jsx'
import EstadoVacio from '../componentes/EstadoVacio.jsx'
import Mensaje from '../componentes/Mensaje.jsx'
import useBorrador from '../componentes/useBorrador.js'
import { fecha } from '../formato.js'
import useCarga from '../useCarga.js'

const textoPiezas = (n) => `${n} ${n === 1 ? 'pieza sobrante' : 'piezas sobrantes'}`

export default function Conteo() {
  const carga = useCarga('/api/conteo')
  const [guardado, setGuardado] = useState(null) // lo que respondió el servidor al guardar
  const datos = guardado ?? carga.datos
  const { error, recargar } = carga
  const [sobrantes, setSobrantes] = useBorrador('conteo', {}) // { id_producto: piezas }
  const [confirmando, setConfirmando] = useState(false)
  const [guardando, setGuardando] = useState(false)
  const [aviso, setAviso] = useState(null) // { tipo, texto }
  const ocupado = useRef(false) // frena un doble clic antes de que el botón se bloquee

  const productos = datos?.productos ?? []
  // Guardado: el sobrante del servidor; si no, el capturado (0 si no se ha tocado)
  const valorDe = (p) => (datos?.hecho ? p.sobrante : (sobrantes[p.id_producto] ?? 0))
  const total = productos.reduce((suma, p) => suma + valorDe(p), 0)

  const guardar = async () => {
    if (ocupado.current) return
    ocupado.current = true
    setGuardando(true)
    try {
      // El servidor responde con el conteo guardado: se muestra sin volver a pedirlo
      setGuardado(
        await api.post('/api/conteo', {
          productos: productos.map((p) => ({ id_producto: p.id_producto, sobrante: valorDe(p) })),
        }),
      )
      setSobrantes({})
      setAviso({ tipo: 'exito', texto: 'Conteo guardado.' })
    } catch (e) {
      // RN-16: ya había conteo de hoy; se carga el que quedó registrado
      const texto = e.estado === 409 ? `${e.message} No se guardó otro; este es el que quedó registrado.` : e.message
      setAviso({ tipo: 'error', texto })
      if (e.estado === 409) recargar()
    }
    ocupado.current = false
    setGuardando(false)
    setConfirmando(false)
    window.scrollTo(0, 0) // en celular el mensaje queda arriba
  }

  let contenido
  if (error) contenido = <Mensaje tipo="error">{error}</Mensaje>
  else if (!datos) contenido = <p className="text-texto-suave">Cargando…</p>
  else if (productos.length === 0) {
    contenido = <EstadoVacio dibujo="concha" titulo="Todavía no hay productos" texto="Sin productos no hay nada que contar." />
  } else {
    contenido = (
      <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {productos.map((p) => (
          <TarjetaConteo
            key={p.id_producto}
            producto={p}
            valor={valorDe(p)}
            deshabilitado={guardando}
            onCambiar={
              datos.hecho ? undefined : (n) => setSobrantes({ ...sobrantes, [p.id_producto]: n })
            }
          />
        ))}
      </ul>
    )
  }

  // Mensaje de arriba: el del último intento o, si ya está guardado, quién lo hizo
  let mensaje = aviso
  if (datos?.hecho && aviso?.tipo !== 'error') {
    const inicio = aviso ? 'Conteo guardado.' : 'El conteo de hoy ya está guardado.'
    mensaje = { tipo: 'exito', texto: `${inicio} Lo hizo ${datos.empleado} con ${textoPiezas(total)}.` }
  }
  const capturando = datos && !datos.hecho && productos.length > 0

  return (
    <section className={`flex flex-col gap-5 ${capturando ? 'pb-40 amplio:pb-0' : ''}`}>
      <Encabezado
        titulo="Conteo de cierre"
        estado={datos && <span className="text-chico font-bold">{fecha(datos.fecha)}</span>}
      />
      {mensaje && <Mensaje tipo={mensaje.tipo}>{mensaje.texto}</Mensaje>}
      {capturando && (
        <p className="text-texto-suave">Cuenta el pan que sobró. Los que no sobraron se quedan en 0.</p>
      )}
      {contenido}

      {capturando && (
        <>
          {/* Computadora: barra al final que se queda a la vista */}
          <div className="sticky bottom-6 hidden items-center justify-between gap-4 rounded-tarjeta border border-borde bg-superficie p-4 amplio:flex">
            <p className="text-grande font-extrabold tabular-nums">{textoPiezas(total)}</p>
            <Boton tamano="grande" onClick={() => setConfirmando(true)}>
              Guardar conteo
            </Boton>
          </div>
          {/* Celular: fija abajo */}
          <div className="fixed inset-x-0 bottom-0 z-30 flex flex-col gap-2 border-t border-borde bg-superficie p-3 amplio:hidden">
            <p className="flex items-center justify-between gap-3">
              <span>Piezas sobrantes</span>
              <b className="text-dato tabular-nums">{total}</b>
            </p>
            <Boton tamano="grande" className="w-full" onClick={() => setConfirmando(true)}>
              Guardar conteo
            </Boton>
          </div>
        </>
      )}

      {confirmando && (
        <ConfirmarConteo
          productos={productos.length}
          piezas={total}
          guardando={guardando}
          onGuardar={guardar}
          onCerrar={() => setConfirmando(false)}
        />
      )}
    </section>
  )
}
