/*
  Insumos (CU-11, CU-12): existencias, compras, ajustes e historial.
  Dueño: Fernando. Solo el dueño modifica este archivo.
  Servidor: backend/rutas/insumos.py (rutas bajo /api/insumos).
*/
import { useState } from 'react'
import { api } from '../api.js'
import Boton from '../componentes/Boton.jsx'
import ConfirmarEliminar from '../componentes/catalogo/ConfirmarEliminar.jsx'
import { BOTON_GRIS, BOTON_ROJO, BOTON_ROSA, NuevoEnCelular, Tarjeta } from '../componentes/catalogo/listas.jsx'
import Encabezado from '../componentes/Encabezado.jsx'
import EstadoVacio from '../componentes/EstadoVacio.jsx'
import FormularioInsumo from '../componentes/insumos/FormularioInsumo.jsx'
import FormularioMovimiento from '../componentes/insumos/FormularioMovimiento.jsx'
import Historial from '../componentes/insumos/Historial.jsx'
import Mensaje from '../componentes/Mensaje.jsx'
import { ConPanel } from '../componentes/PanelLateral.jsx'
import Tabla from '../componentes/Tabla.jsx'
import { cantidad } from '../formato.js'
import useCarga from '../useCarga.js'

export default function Insumos() {
  const [panel, setPanel] = useState(null) // { tipo: 'insumo' | 'movimiento', id } (id null = nuevo)
  const [historial, setHistorial] = useState(null) // id del insumo
  const [porEliminar, setPorEliminar] = useState(null)
  const [aviso, setAviso] = useState(null) // { tipo, texto }
  const { datos, error, recargar } = useCarga('/api/insumos')
  const insumos = datos?.insumos
  // Se busca por id para que la existencia del panel sea la última cargada
  const elegido = insumos?.find((i) => i.id_insumo === panel?.id) ?? null

  const abrir = (tipo, id = null) => {
    setAviso(null)
    setPanel({ tipo, id })
  }
  const verHistorial = (id) => {
    setAviso(null)
    setHistorial(id)
  }
  const pedirEliminar = (insumo) => {
    setAviso(null)
    setPorEliminar(insumo)
  }
  const guardado = (texto) => {
    setPanel(null)
    setAviso({ tipo: 'exito', texto })
    recargar()
  }

  if (historial) {
    return (
      <Historial
        idInsumo={historial}
        onVolver={() => {
          setHistorial(null)
          recargar()
        }}
      />
    )
  }

  const acciones = (insumo, clase = 'flex flex-wrap justify-end gap-2') => (
    <div className={clase}>
      <Boton variante="suave" className={BOTON_ROSA} onClick={() => abrir('movimiento', insumo.id_insumo)}>
        Movimiento
      </Boton>
      <Boton variante="suave" className={BOTON_GRIS} onClick={() => verHistorial(insumo.id_insumo)}>
        Historial
      </Boton>
      <Boton variante="suave" className={BOTON_GRIS} onClick={() => abrir('insumo', insumo.id_insumo)}>
        Editar
      </Boton>
      <Boton variante="suave" className={BOTON_ROJO} onClick={() => pedirEliminar(insumo)}>
        Eliminar
      </Boton>
    </div>
  )

  const columnas = [
    { clave: 'nombre', titulo: 'Insumo' },
    { clave: 'unidad', titulo: 'Unidad' },
    {
      clave: 'existencia',
      titulo: 'Existencia',
      alinear: 'derecha',
      formato: (v) => <b className="tabular-nums">{cantidad(v)}</b>,
    },
    ...(panel
      ? []
      : [{ clave: 'acciones', titulo: '', alinear: 'derecha', formato: (_, fila) => acciones(fila) }]),
  ]

  let contenido
  if (error) contenido = <Mensaje tipo="error">{error}</Mensaje>
  else if (!insumos) contenido = <p className="text-texto-suave">Cargando…</p>
  else if (insumos.length === 0) contenido = <EstadoVacio dibujo="bolillo" titulo="Todavía no hay insumos" />
  else {
    contenido = (
      <>
        <div className="hidden amplio:block">
          <Tabla columnas={columnas} filas={insumos} claveFila="id_insumo" />
        </div>
        <ul className="flex flex-col gap-3 amplio:hidden">
          {insumos.map((i) => (
            <Tarjeta key={i.id_insumo}>
              <div className="flex items-center justify-between gap-3">
                <p className="min-w-0 font-bold break-words">{i.nombre}</p>
                <p className="font-extrabold whitespace-nowrap tabular-nums">{cantidad(i.existencia, i.unidad)}</p>
              </div>
              {acciones(i, 'grid grid-cols-2 gap-2')}
            </Tarjeta>
          ))}
        </ul>
      </>
    )
  }

  let formulario = null
  if (panel?.tipo === 'insumo' && (panel.id === null || elegido)) {
    formulario = (
      <FormularioInsumo
        key={panel.id ?? 'nuevo'}
        insumo={elegido}
        onGuardado={guardado}
        onCerrar={() => setPanel(null)}
      />
    )
  } else if (panel?.tipo === 'movimiento' && elegido) {
    formulario = (
      <FormularioMovimiento
        key={panel.id}
        insumo={elegido}
        onGuardado={guardado}
        onRechazado={recargar}
        onCerrar={() => setPanel(null)}
      />
    )
  }

  return (
    <section className="flex flex-col gap-5">
      <ConPanel panel={formulario}>
        <div className={panel ? 'hidden amplio:contents' : 'contents'}>
          <Encabezado
            titulo="Insumos"
            acciones={
              !panel && (
                <div className="hidden amplio:block">
                  <Boton onClick={() => abrir('insumo')}>Nuevo insumo</Boton>
                </div>
              )
            }
          />
          {aviso && <Mensaje tipo={aviso.tipo}>{aviso.texto}</Mensaje>}
          <div className={panel ? '' : 'pb-20 amplio:pb-0'}>{contenido}</div>
        </div>
      </ConPanel>

      {!panel && <NuevoEnCelular onClick={() => abrir('insumo')}>Nuevo insumo</NuevoEnCelular>}

      {porEliminar && (
        <ConfirmarEliminar
          titulo={`Eliminar ${porEliminar.nombre}`}
          texto="Esta acción no se puede deshacer."
          onEliminar={() => api.eliminar(`/api/insumos/${porEliminar.id_insumo}`)}
          onEliminado={() => {
            setAviso({ tipo: 'exito', texto: 'Insumo eliminado.' })
            recargar()
          }}
          onRechazado={(texto) => setAviso({ tipo: 'error', texto })}
          onCerrar={() => setPorEliminar(null)}
        />
      )}
    </section>
  )
}
