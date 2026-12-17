/*
  Estado vacío: dibujo en un círculo blanco de 170 px, título, texto y acción opcional.

  <EstadoVacio
    dibujo="concha"
    titulo="No hay turno abierto"
    texto="Abre un turno para empezar a vender."
    accion={<Boton onClick={abrir}>Abrir turno</Boton>}
  />
*/
import Dibujo from './Dibujo.jsx'

export default function EstadoVacio({ dibujo = 'concha', titulo, texto, accion }) {
  return (
    <div className="flex flex-col items-center gap-3 px-4 py-10 text-center">
      <span className="mb-2 flex h-vacio w-vacio items-center justify-center rounded-full bg-superficie">
        <Dibujo nombre={dibujo} conFondo={false} tamano={110} />
      </span>
      {titulo && <h2 className="text-panel font-extrabold">{titulo}</h2>}
      {texto && <p className="max-w-sm text-texto-suave">{texto}</p>}
      {accion && <div className="mt-2">{accion}</div>}
    </div>
  )
}
