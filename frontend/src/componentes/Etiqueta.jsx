/*
  Etiqueta de estado en forma de píldora.

  <Etiqueta tipo="exito">Turno abierto</Etiqueta>
  <Etiqueta tipo="error">Cancelada</Etiqueta>
  <Etiqueta>Pendiente</Etiqueta>          (neutra)
*/
const TIPOS = {
  exito: 'bg-exito-fondo text-exito',
  error: 'bg-error-fondo text-error',
  neutra: 'bg-cacao text-chocolate',
}

export default function Etiqueta({ tipo = 'neutra', children, className = '' }) {
  return (
    <span
      className={`inline-flex items-center rounded-boton px-3 py-1 text-etiqueta font-bold whitespace-nowrap ${TIPOS[tipo]} ${className}`}
    >
      {children}
    </span>
  )
}
