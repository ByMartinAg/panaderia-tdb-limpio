/*
  Empleados (CU-02): lista, alta, edición, eliminación y cambio de contraseña.
  Dueño: Fernando. Solo el dueño modifica este archivo.
  Servidor: backend/rutas/empleados.py (rutas bajo /api/empleados).
*/
import { useState } from 'react'
import { api } from '../api.js'
import Boton from '../componentes/Boton.jsx'
import ConfirmarEliminar from '../componentes/catalogo/ConfirmarEliminar.jsx'
import { BOTON_GRIS, BOTON_ROJO, BotonesEditarEliminar, NuevoEnCelular, Tarjeta } from '../componentes/catalogo/listas.jsx'
import FormularioEmpleado from '../componentes/empleados/FormularioEmpleado.jsx'
import Encabezado from '../componentes/Encabezado.jsx'
import EstadoVacio from '../componentes/EstadoVacio.jsx'
import Etiqueta from '../componentes/Etiqueta.jsx'
import Mensaje from '../componentes/Mensaje.jsx'
import { ConPanel } from '../componentes/PanelLateral.jsx'
import Tabla from '../componentes/Tabla.jsx'
import { NOMBRES_ROL } from '../modulos.js'
import useCarga from '../useCarga.js'

// Colores del diseño; el "!" gana al color neutro de Etiqueta
const COLOR_ROL = {
  administrador: 'bg-rosa-claro! text-primario!',
  cajero: 'bg-exito-fondo! text-exito!',
  panadero: 'bg-vainilla! text-texto!',
}

const EtiquetaRol = ({ rol }) => <Etiqueta className={COLOR_ROL[rol]}>{NOMBRES_ROL[rol]}</Etiqueta>

const nombreCompleto = (e) => [e.nombre, e.ap_paterno, e.ap_materno].filter(Boolean).join(' ')

export default function Empleados() {
  const [panel, setPanel] = useState(null) // { item } abierto; item null = nuevo
  const [porEliminar, setPorEliminar] = useState(null)
  const [aviso, setAviso] = useState(null) // { tipo, texto }
  const { datos, error, recargar } = useCarga('/api/empleados')
  const empleados = datos?.empleados

  const abrir = (item) => {
    setAviso(null)
    setPanel({ item })
  }
  const pedirEliminar = (item) => {
    setAviso(null)
    setPorEliminar(item)
  }
  const guardado = (texto) => {
    setPanel(null)
    setAviso({ tipo: 'exito', texto })
    recargar()
  }

  const columnas = [
    { clave: 'nombre', titulo: 'Nombre', formato: (_, e) => nombreCompleto(e) },
    { clave: 'usuario', titulo: 'Usuario' },
    { clave: 'rol', titulo: 'Rol', formato: (rol) => <EtiquetaRol rol={rol} /> },
    // Con el panel abierto la tabla es más angosta: sin teléfono ni botones
    ...(panel
      ? []
      : [
          { clave: 'telefono', titulo: 'Teléfono', formato: (v) => v || 'Sin teléfono' },
          {
            clave: 'acciones',
            titulo: '',
            alinear: 'derecha',
            formato: (_, e) => (
              <BotonesEditarEliminar onEditar={() => abrir(e)} onEliminar={() => pedirEliminar(e)} />
            ),
          },
        ]),
  ]

  let contenido
  if (error) contenido = <Mensaje tipo="error">{error}</Mensaje>
  else if (!empleados) contenido = <p className="text-texto-suave">Cargando…</p>
  else if (empleados.length === 0) contenido = <EstadoVacio dibujo="concha" titulo="Todavía no hay empleados" />
  else {
    contenido = (
      <>
        <div className="hidden amplio:block">
          <Tabla columnas={columnas} filas={empleados} claveFila="id_empleado" />
        </div>
        <ul className="flex flex-col gap-3 amplio:hidden">
          {empleados.map((e) => (
            <Tarjeta key={e.id_empleado}>
              <div className="flex items-start justify-between gap-3">
                <p className="min-w-0 font-bold break-words">{nombreCompleto(e)}</p>
                <EtiquetaRol rol={e.rol} />
              </div>
              <p className="text-texto-suave">Usuario {e.usuario}</p>
              <div className="grid grid-cols-2 gap-2">
                <Boton variante="suave" className={BOTON_GRIS} onClick={() => abrir(e)}>
                  Editar
                </Boton>
                <Boton variante="suave" className={BOTON_ROJO} onClick={() => pedirEliminar(e)}>
                  Eliminar
                </Boton>
              </div>
            </Tarjeta>
          ))}
        </ul>
      </>
    )
  }

  const formulario = panel && (
    <FormularioEmpleado
      key={panel.item?.id_empleado ?? 'nuevo'}
      empleado={panel.item}
      onGuardado={guardado}
      onCerrar={() => setPanel(null)}
    />
  )

  return (
    <section className="flex flex-col gap-5">
      <ConPanel panel={formulario}>
        <div className={panel ? 'hidden amplio:contents' : 'contents'}>
          <Encabezado
            titulo="Empleados"
            acciones={
              !panel && (
                <div className="hidden amplio:block">
                  <Boton onClick={() => abrir(null)}>Nuevo empleado</Boton>
                </div>
              )
            }
          />
          {aviso && <Mensaje tipo={aviso.tipo}>{aviso.texto}</Mensaje>}
          <div className={panel ? '' : 'pb-20 amplio:pb-0'}>{contenido}</div>
        </div>
      </ConPanel>

      {!panel && <NuevoEnCelular onClick={() => abrir(null)}>Nuevo empleado</NuevoEnCelular>}

      {porEliminar && (
        <ConfirmarEliminar
          titulo={`Eliminar a ${nombreCompleto(porEliminar)}`}
          texto="Ya no podrá iniciar sesión. Esta acción no se puede deshacer."
          onEliminar={() => api.eliminar(`/api/empleados/${porEliminar.id_empleado}`)}
          onEliminado={() => {
            setAviso({ tipo: 'exito', texto: 'Empleado eliminado.' })
            recargar()
          }}
          onRechazado={(texto) => setAviso({ tipo: 'error', texto })}
          onCerrar={() => setPorEliminar(null)}
        />
      )}
    </section>
  )
}
