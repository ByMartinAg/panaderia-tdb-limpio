/*
  Panel lateral con formulario: título, Cerrar, campos y botón de guardar abajo.
  En celular ocupa el lugar de la lista.
*/
import { useEffect, useId } from 'react'
import Boton from '../Boton.jsx'
import Mensaje from '../Mensaje.jsx'
import PanelLateral from '../PanelLateral.jsx'

export default function PanelFormulario({ titulo, textoBoton, guardando, error, onGuardar, onCerrar, children }) {
  const id = useId()

  // En celular el formulario empieza desde arriba aunque la lista estuviera desplazada
  // Con llaves: scrollTo puede regresar una promesa y el efecto no debe devolverla
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [])

  const enviar = (evento) => {
    evento.preventDefault()
    onGuardar()
  }

  return (
    <PanelLateral
      accion={
        <Boton type="submit" form={id} tamano="grande" className="w-full" cargando={guardando}>
          {textoBoton}
        </Boton>
      }
    >
      <div className="flex items-center justify-between gap-2 pt-5">
        <h2 className="min-w-0 text-panel font-extrabold break-words">{titulo}</h2>
        <Boton variante="suave" className="shrink-0 text-texto-suave!" onClick={onCerrar}>
          Cerrar
        </Boton>
      </div>
      <form id={id} noValidate onSubmit={enviar} className="flex flex-col gap-3">
        <Mensaje tipo="error">{error}</Mensaje>
        {children}
      </form>
    </PanelLateral>
  )
}
