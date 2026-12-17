/*
  Producción (CU-13): lista de producciones de un día y registro de una nueva.
  Dueño: Fernando. Solo el dueño modifica este archivo.
  Servidor: backend/rutas/produccion.py (rutas bajo /api/produccion).
  Roles: panadero y administrador (el servidor responde 403 a los demás).
*/
import { useState } from 'react'
import Boton from '../componentes/Boton.jsx'
import Campo from '../componentes/Campo.jsx'
import DibujoCuadro from '../componentes/catalogo/DibujoCuadro.jsx'
import { NuevoEnCelular, Tarjeta } from '../componentes/catalogo/listas.jsx'
import Dato from '../componentes/Dato.jsx'
import Encabezado from '../componentes/Encabezado.jsx'
import EstadoVacio from '../componentes/EstadoVacio.jsx'
import Etiqueta from '../componentes/Etiqueta.jsx'
import Mensaje from '../componentes/Mensaje.jsx'
import NuevaProduccion from '../componentes/produccion/NuevaProduccion.jsx'
import Tabla from '../componentes/Tabla.jsx'
import { fecha, hora, hoyLocal } from '../formato.js'
import useCarga from '../useCarga.js'

// RN-15: sin encargo es pan de mostrador
const para = (p) => (p.id_encargo ? `Encargo ${p.id_encargo}` : 'Mostrador')
const textoPiezas = (n) => `${n} ${n === 1 ? 'pieza' : 'piezas'}`

export default function Produccion() {
  const [nueva, setNueva] = useState(false)
  const [dia, setDia] = useState('') // AAAA-MM-DD; '' = hoy según el servidor
  const [aviso, setAviso] = useState('')
  const lista = useCarga(`/api/produccion${dia ? `?fecha=${dia}` : ''}`)
  const opciones = useCarga('/api/produccion/opciones')

  const producciones = lista.datos?.producciones
  const esHoy = !dia || dia === hoyLocal()
  // El dibujo y su fondo salen de la categoría del producto
  const categoriaDe = (id) => opciones.datos?.productos.find((p) => p.id_producto === id)?.categoria

  const abrirNueva = () => {
    setAviso('')
    opciones.recargar() // existencias y encargos al día
    setNueva(true)
  }

  const guardada = (produccion) => {
    setNueva(false)
    setDia('')
    setAviso(
      `Producción guardada: ${textoPiezas(produccion.piezas)} de ${produccion.producto}. Los insumos ya se descontaron.`,
    )
    lista.recargar()
    opciones.recargar()
  }

  if (nueva) {
    if (opciones.error) return <Mensaje tipo="error">{opciones.error}</Mensaje>
    if (!opciones.datos) return <p className="text-texto-suave">Cargando…</p>
    return (
      <NuevaProduccion
        opciones={opciones.datos}
        onRechazada={opciones.recargar}
        onGuardada={guardada}
        onVolver={() => setNueva(false)}
      />
    )
  }

  const columnas = [
    { clave: 'fecha', titulo: 'Hora', formato: (v) => hora(v) },
    {
      clave: 'dibujo',
      titulo: '',
      formato: (_, p) => (
        <DibujoCuadro nombre={p.producto} categoria={categoriaDe(p.id_producto)} tamano={36} className="size-11 rounded-campo" />
      ),
    },
    { clave: 'producto', titulo: 'Producto' },
    { clave: 'piezas', titulo: 'Piezas', alinear: 'derecha', formato: (v) => <b className="tabular-nums">{v}</b> },
    { clave: 'para', titulo: 'Para', formato: (_, p) => <Etiqueta>{para(p)}</Etiqueta> },
    { clave: 'empleado', titulo: 'Horneó' },
  ]

  let contenido
  if (lista.error) contenido = <Mensaje tipo="error">{lista.error}</Mensaje>
  else if (!producciones) contenido = <p className="text-texto-suave">Cargando…</p>
  else if (producciones.length === 0) {
    contenido = (
      <EstadoVacio
        dibujo="baguette"
        titulo={esHoy ? 'Hoy no hay producción registrada' : 'Ese día no hubo producción registrada'}
        texto={esHoy ? 'Registra lo que salga del horno para que el cotejo de pan cuadre.' : undefined}
      />
    )
  } else {
    const sumar = (filas) => filas.reduce((total, p) => total + p.piezas, 0)
    contenido = (
      <>
        <div className="grid grid-cols-2 gap-3">
          <Dato titulo="Piezas para mostrador" valor={sumar(producciones.filter((p) => !p.id_encargo))} />
          <Dato titulo="Piezas para encargos" valor={sumar(producciones.filter((p) => p.id_encargo))} />
        </div>
        <div className="hidden amplio:block">
          <Tabla columnas={columnas} filas={producciones} claveFila="id_produccion" />
        </div>
        <ul className="flex flex-col gap-3 amplio:hidden">
          {producciones.map((p) => (
            <Tarjeta key={p.id_produccion}>
              <div className="flex items-center gap-3">
                <DibujoCuadro
                  nombre={p.producto}
                  categoria={categoriaDe(p.id_producto)}
                  tamano={44}
                  className="size-14 rounded-campo"
                />
                <div className="min-w-0 flex-1">
                  <p className="font-bold break-words">{p.producto}</p>
                  <p className="text-chico text-texto-suave">
                    {hora(p.fecha)} · {p.empleado}
                  </p>
                </div>
                <div className="flex flex-col items-end gap-1">
                  <b className="tabular-nums">{textoPiezas(p.piezas)}</b>
                  <Etiqueta>{para(p)}</Etiqueta>
                </div>
              </div>
            </Tarjeta>
          ))}
        </ul>
      </>
    )
  }

  return (
    <section className="flex flex-col gap-5 pb-20 amplio:pb-0">
      <Encabezado
        titulo={esHoy ? 'Producción de hoy' : `Producción del ${fecha(dia)}`}
        acciones={
          <div className="hidden amplio:block">
            <Boton onClick={abrirNueva}>Registrar producción</Boton>
          </div>
        }
      />
      <Mensaje tipo="exito">{aviso}</Mensaje>
      <Campo
        etiqueta="Día"
        id="dia"
        type="date"
        className="sm:max-w-xs"
        value={dia || lista.datos?.fecha || ''}
        onChange={(e) => {
          setAviso('')
          setDia(e.target.value)
        }}
      />
      {contenido}
      <NuevoEnCelular onClick={abrirNueva}>Registrar producción</NuevoEnCelular>
    </section>
  )
}
