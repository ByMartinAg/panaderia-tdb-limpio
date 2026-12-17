/*
  Piezas de las pantallas de lista: botones de fila del diseño (píldora gris),
  tarjeta de celular y botón "Nuevo" fijo abajo en celular.
*/
import Boton from '../Boton.jsx'

// El "!" hace que ganen a los colores de la variante "suave" del Boton
export const BOTON_GRIS = 'bg-fondo!'
export const BOTON_ROSA = 'bg-fondo! text-primario!'
export const BOTON_ROJO = 'bg-fondo! text-error!'

export function BotonesEditarEliminar({ onEditar, onEliminar }) {
  return (
    <div className="flex justify-end gap-2">
      <Boton variante="suave" className={BOTON_GRIS} onClick={onEditar}>
        Editar
      </Boton>
      <Boton variante="suave" className={BOTON_ROJO} onClick={onEliminar}>
        Eliminar
      </Boton>
    </div>
  )
}

export function Tarjeta({ children }) {
  return <li className="flex flex-col gap-3 rounded-tarjeta border border-borde bg-superficie p-4">{children}</li>
}

export function NuevoEnCelular({ children, onClick }) {
  return (
    <div className="no-imprimir fixed inset-x-0 bottom-0 z-30 border-t border-borde bg-superficie p-3 amplio:hidden">
      <Boton tamano="grande" className="w-full" onClick={onClick}>
        {children}
      </Boton>
    </div>
  )
}
