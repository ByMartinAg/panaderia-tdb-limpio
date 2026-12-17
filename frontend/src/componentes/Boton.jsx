/*
  Botón táctil en forma de píldora (mínimo 48 x 48 px).

  <Boton onClick={guardar} cargando={guardando}>Guardar</Boton>
  <Boton variante="secundario">Cancelar</Boton>
  <Boton variante="peligro">Cancelar venta</Boton>
  <Boton variante="suave" icono={Printer}>Imprimir</Boton>
  <Boton tamano="grande" className="w-full">Cobrar</Boton>   (56 px de alto)

  Variantes: primario (rosa), secundario (blanco con borde chocolate),
  peligro (naranja de error) y suave (blanco sin borde).
  "icono" recibe un icono de lucide-react y siempre va con texto.
  Mientras "cargando" es true el botón se bloquea, para no duplicar registros.
*/
const VARIANTES = {
  primario: 'bg-primario text-primario-texto hover:bg-primario-oscuro',
  secundario: 'bg-superficie text-chocolate border-2 border-chocolate hover:bg-cacao',
  peligro: 'bg-error text-primario-texto hover:opacity-90',
  suave: 'bg-superficie text-chocolate hover:bg-rosa-claro',
}

const TAMANOS = {
  normal: 'min-h-tactil px-5 text-cuerpo',
  grande: 'min-h-tactil-grande px-6 text-grande',
}

export default function Boton({
  children,
  variante = 'primario',
  tamano = 'normal',
  icono: Icono,
  cargando = false,
  disabled = false,
  type = 'button',
  className = '',
  ...resto
}) {
  return (
    <button
      type={type}
      disabled={disabled || cargando}
      className={`inline-flex min-w-tactil items-center justify-center gap-2 rounded-boton font-bold transition-colors disabled:opacity-50 ${VARIANTES[variante]} ${TAMANOS[tamano]} ${className}`}
      {...resto}
    >
      {Icono && !cargando && <Icono size={20} aria-hidden="true" />}
      {cargando ? 'Procesando…' : children}
    </button>
  )
}
