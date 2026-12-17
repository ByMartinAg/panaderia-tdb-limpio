/*
  Panel lateral: tarjeta blanca de 324 px a la derecha, con título, contenido
  y una acción fija abajo (por ejemplo, el carrito y el botón Cobrar).
  Abajo de 900 px va debajo del contenido.

  <ConPanel
    panel={
      <PanelLateral titulo="Venta actual" accion={<Boton tamano="grande" className="w-full">Cobrar</Boton>}>
        ...carrito...
      </PanelLateral>
    }
  >
    ...productos...
  </ConPanel>

  ConPanel acomoda el contenido y el panel; así ninguna página escribe ese diseño.
*/
export function ConPanel({ panel, children }) {
  return (
    <div className="flex flex-col gap-6 amplio:flex-row amplio:items-start">
      <div className="flex min-w-0 flex-1 flex-col gap-4">{children}</div>
      {panel}
    </div>
  )
}

export default function PanelLateral({ titulo, accion, children }) {
  return (
    <aside className="flex w-full flex-col rounded-panel border border-borde bg-superficie amplio:sticky amplio:top-6 amplio:max-h-[calc(100dvh-7.5rem)] amplio:w-panel amplio:shrink-0">
      {titulo && <h2 className="px-5 pt-5 pb-3 text-panel font-extrabold">{titulo}</h2>}
      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-5 pb-4">{children}</div>
      {accion && <div className="border-t border-borde p-4">{accion}</div>}
    </aside>
  )
}
