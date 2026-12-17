/*
  Encabezado de cada pantalla: título a la izquierda; a la derecha, nombre del
  empleado, etiqueta de estado y acciones opcionales.

  <Encabezado
    titulo="Turno de caja"
    estado={<Etiqueta tipo="exito">Turno abierto</Etiqueta>}
    acciones={<Boton variante="secundario">Ventas del turno</Boton>}
  />

  En celular el título ya está en la barra superior (Layout), así que aquí no se repite.
*/
import { useSesion } from '../contexto/SesionContext.jsx'

export default function Encabezado({ titulo, estado, acciones }) {
  const { empleado } = useSesion()

  return (
    <header className="no-imprimir flex flex-wrap items-center justify-between gap-3">
      <h1 className="hidden text-titulo font-extrabold amplio:block">{titulo}</h1>
      <div className="flex flex-wrap items-center gap-3 amplio:ml-auto">
        {empleado && <span className="text-chico font-semibold text-texto-suave">{empleado.nombre}</span>}
        {estado}
        {acciones}
      </div>
    </header>
  )
}
