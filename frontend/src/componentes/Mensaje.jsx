/*
  Mensaje para el usuario: éxito, error, aviso o información.

  <Mensaje tipo="error">{error}</Mensaje>
  <Mensaje tipo="exito">Venta guardada.</Mensaje>

  Si no hay contenido no muestra nada, así se puede dejar siempre en la página.
*/
const TIPOS = {
  exito: 'bg-exito-fondo text-exito',
  error: 'bg-error-fondo text-error',
  aviso: 'bg-aviso-fondo text-aviso',
  info: 'bg-info-fondo text-info',
}

export default function Mensaje({ tipo = 'info', children, className = '' }) {
  if (!children) return null
  return (
    <div
      role={tipo === 'error' ? 'alert' : 'status'}
      className={`rounded-mensaje px-4 py-3 font-semibold ${TIPOS[tipo]} ${className}`}
    >
      {children}
    </div>
  )
}
