/*
  Catálogo (CU-03): categorías y productos con su precio.
  Dueño: Fernando. Solo el dueño modifica este archivo.
  Servidor: backend/rutas/catalogo.py (rutas bajo /api/catalogo).

  Con el panel abierto la tabla se ve sin botones; en celular el panel
  ocupa el lugar de la lista.
*/
import { useState } from 'react'
import { api } from '../api.js'
import Boton from '../componentes/Boton.jsx'
import Campo from '../componentes/Campo.jsx'
import ConfirmarEliminar from '../componentes/catalogo/ConfirmarEliminar.jsx'
import DibujoCuadro from '../componentes/catalogo/DibujoCuadro.jsx'
import FormularioCategoria from '../componentes/catalogo/FormularioCategoria.jsx'
import FormularioProducto from '../componentes/catalogo/FormularioProducto.jsx'
import { BOTON_GRIS, BotonesEditarEliminar, NuevoEnCelular, Tarjeta } from '../componentes/catalogo/listas.jsx'
import Encabezado from '../componentes/Encabezado.jsx'
import EstadoVacio from '../componentes/EstadoVacio.jsx'
import Mensaje from '../componentes/Mensaje.jsx'
import { ConPanel } from '../componentes/PanelLateral.jsx'
import Tabla from '../componentes/Tabla.jsx'
import { dinero } from '../formato.js'
import useCarga from '../useCarga.js'

const clasePestana = (activa) =>
  `min-h-tactil rounded-boton px-5 font-bold ${
    activa ? 'bg-chocolate text-vainilla' : 'bg-superficie text-chocolate hover:bg-cacao'
  }`

export default function Catalogo() {
  const [pestana, setPestana] = useState('productos')
  const [filtro, setFiltro] = useState('') // id de categoría; '' = todas
  const [panel, setPanel] = useState(null) // { item } abierto; item null = nuevo
  const [porEliminar, setPorEliminar] = useState(null)
  const [aviso, setAviso] = useState(null) // { tipo, texto }
  const categorias = useCarga('/api/catalogo/categorias')
  const productos = useCarga(`/api/catalogo/productos${filtro ? `?categoria=${filtro}` : ''}`)

  const esProductos = pestana === 'productos'
  const lista = esProductos ? productos : categorias
  const filas = lista.datos?.[pestana]
  const listaCategorias = categorias.datos?.categorias ?? []
  const textoNuevo = esProductos ? 'Nuevo producto' : 'Nueva categoría'

  const abrir = (item) => {
    setAviso(null)
    setPanel({ item })
  }
  const pedirEliminar = (item) => {
    setAviso(null)
    setPorEliminar(item)
  }
  const recargar = () => {
    categorias.recargar()
    productos.recargar()
  }
  const guardado = (texto) => {
    setPanel(null)
    setAviso({ tipo: 'exito', texto })
    recargar()
  }
  const cambiarPestana = (nueva) => {
    setPestana(nueva)
    setPanel(null)
    setAviso(null)
  }

  const eliminado = () => {
    // Si se borró la categoría del filtro, se vuelve a "Todas"
    if (!esProductos && String(porEliminar.id_categoria) === filtro) setFiltro('')
    setPanel(null)
    setAviso({ tipo: 'exito', texto: esProductos ? 'Producto eliminado.' : 'Categoría eliminada.' })
    recargar()
  }

  const acciones = (item) => (
    <BotonesEditarEliminar onEditar={() => abrir(item)} onEliminar={() => pedirEliminar(item)} />
  )
  const columnaAcciones = panel
    ? []
    : [{ clave: 'acciones', titulo: '', alinear: 'derecha', formato: (_, fila) => acciones(fila) }]

  const columnasProducto = [
    {
      clave: 'dibujo',
      titulo: '',
      formato: (_, p) => (
        <DibujoCuadro nombre={p.nombre} categoria={p.categoria} tamano={36} className="size-11 rounded-campo" />
      ),
    },
    { clave: 'nombre', titulo: 'Producto' },
    { clave: 'categoria', titulo: 'Categoría' },
    { clave: 'precio', titulo: 'Precio', alinear: 'derecha', formato: (v) => <b className="tabular-nums">{dinero(v)}</b> },
    ...columnaAcciones,
  ]
  const columnasCategoria = [
    { clave: 'nombre', titulo: 'Categoría' },
    { clave: 'productos', titulo: 'Productos', alinear: 'derecha' },
    ...columnaAcciones,
  ]

  let contenido
  if (lista.error) contenido = <Mensaje tipo="error">{lista.error}</Mensaje>
  else if (!filas) contenido = <p className="text-texto-suave">Cargando…</p>
  else if (filas.length === 0) {
    contenido = esProductos ? (
      <EstadoVacio dibujo="concha" titulo={filtro ? 'No hay productos en esta categoría' : 'Todavía no hay productos'} />
    ) : (
      <EstadoVacio dibujo="bolillo" titulo="Todavía no hay categorías" />
    )
  } else {
    contenido = (
      <>
        <div className="hidden amplio:block">
          <Tabla
            columnas={esProductos ? columnasProducto : columnasCategoria}
            filas={filas}
            claveFila={esProductos ? 'id_producto' : 'id_categoria'}
          />
        </div>
        <ul className="flex flex-col gap-3 amplio:hidden">
          {esProductos
            ? filas.map((p) => (
                <Tarjeta key={p.id_producto}>
                  <div className="flex items-center gap-3">
                    <DibujoCuadro nombre={p.nombre} categoria={p.categoria} tamano={52} className="size-16 rounded-campo" />
                    <div className="min-w-0 flex-1">
                      <p className="font-bold break-words">{p.nombre}</p>
                      <p className="text-chico text-texto-suave">{p.categoria}</p>
                      <p className="font-extrabold tabular-nums">{dinero(p.precio)}</p>
                    </div>
                    <Boton variante="suave" className={BOTON_GRIS} onClick={() => abrir(p)}>
                      Editar
                    </Boton>
                  </div>
                </Tarjeta>
              ))
            : filas.map((c) => (
                <Tarjeta key={c.id_categoria}>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="font-bold">{c.nombre}</p>
                      <p className="text-chico text-texto-suave">
                        {c.productos} {c.productos === 1 ? 'producto' : 'productos'}
                      </p>
                    </div>
                    {acciones(c)}
                  </div>
                </Tarjeta>
              ))}
        </ul>
      </>
    )
  }

  let formulario = null
  if (panel) {
    formulario = esProductos ? (
      <FormularioProducto
        key={panel.item?.id_producto ?? 'nuevo'}
        producto={panel.item}
        categorias={listaCategorias}
        onGuardado={guardado}
        onCerrar={() => setPanel(null)}
        onEliminar={() => pedirEliminar(panel.item)}
      />
    ) : (
      <FormularioCategoria
        key={panel.item?.id_categoria ?? 'nueva'}
        categoria={panel.item}
        onGuardado={guardado}
        onCerrar={() => setPanel(null)}
      />
    )
  }

  return (
    <section className="flex flex-col gap-5">
      <ConPanel panel={formulario}>
        <div className={panel ? 'hidden amplio:contents' : 'contents'}>
          <Encabezado
            titulo="Catálogo"
            acciones={
              !panel && (
                <div className="hidden amplio:block">
                  <Boton onClick={() => abrir(null)}>{textoNuevo}</Boton>
                </div>
              )
            }
          />
          {aviso && <Mensaje tipo={aviso.tipo}>{aviso.texto}</Mensaje>}
          <div className="flex gap-2" role="group" aria-label="Sección del catálogo">
            <button type="button" aria-pressed={esProductos} className={clasePestana(esProductos)} onClick={() => cambiarPestana('productos')}>
              Productos
            </button>
            <button type="button" aria-pressed={!esProductos} className={clasePestana(!esProductos)} onClick={() => cambiarPestana('categorias')}>
              Categorías
            </button>
          </div>
          {esProductos && (
            <div className="hidden amplio:block">
              <Campo etiqueta="Categoría" id="filtro" como="select" value={filtro} onChange={(e) => setFiltro(e.target.value)}>
                <option value="">Todas</option>
                {listaCategorias.map((c) => (
                  <option key={c.id_categoria} value={c.id_categoria}>
                    {c.nombre}
                  </option>
                ))}
              </Campo>
            </div>
          )}
          <div className={panel ? '' : 'pb-20 amplio:pb-0'}>{contenido}</div>
        </div>
      </ConPanel>

      {!panel && <NuevoEnCelular onClick={() => abrir(null)}>{textoNuevo}</NuevoEnCelular>}

      {porEliminar && (
        <ConfirmarEliminar
          titulo={`Eliminar ${porEliminar.nombre}`}
          texto={
            esProductos
              ? 'Ya no aparecerá en la pantalla de cobro. Esta acción no se puede deshacer.'
              : 'Esta acción no se puede deshacer.'
          }
          onEliminar={() =>
            api.eliminar(
              esProductos
                ? `/api/catalogo/productos/${porEliminar.id_producto}`
                : `/api/catalogo/categorias/${porEliminar.id_categoria}`,
            )
          }
          onEliminado={eliminado}
          onRechazado={(texto) => {
            setPanel(null) // en celular el panel tapa la lista y su aviso
            setAviso({ tipo: 'error', texto })
          }}
          onCerrar={() => setPorEliminar(null)}
        />
      )}
    </section>
  )
}
