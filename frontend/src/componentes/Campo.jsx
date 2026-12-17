/*
  Campo de formulario: etiqueta arriba, control de 50 px y debajo la ayuda o el error.

  <Campo etiqueta="Fondo inicial" id="fondo" inputMode="decimal"
         value={fondo} onChange={(e) => setFondo(e.target.value)}
         ayuda="Dinero con el que abre la caja" error={errores.fondo} />

  Con como="select" se usa una lista: pasar las <option> como children.
  Con como="textarea" se usa un texto largo.
  Con error, el borde se vuelve de 2 px y color de error.
*/
export default function Campo({ etiqueta, id, error, ayuda, como = 'input', className = '', children, ...resto }) {
  const Control = como
  const idAyuda = ayuda ? `${id}-ayuda` : undefined
  const idError = error ? `${id}-error` : undefined

  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      {etiqueta && (
        <label htmlFor={id} className="text-etiqueta font-semibold">
          {etiqueta}
        </label>
      )}
      <Control
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={[idAyuda, idError].filter(Boolean).join(' ') || undefined}
        className={`min-h-campo w-full rounded-campo bg-superficie px-4 text-texto ${
          como === 'textarea' ? 'py-3' : ''
        } ${error ? 'border-2 border-error' : 'border border-borde'} focus:border-primario`}
        {...resto}
      >
        {children}
      </Control>
      {ayuda && (
        <p id={idAyuda} className="text-etiqueta text-texto-suave">
          {ayuda}
        </p>
      )}
      {error && (
        <p id={idError} className="text-etiqueta font-semibold text-error">
          {error}
        </p>
      )}
    </div>
  )
}
