/*
  Ventana para elegir un insumo con su existencia (CU-13).
  Los que ya están en la producción no aparecen, para no repetirlos.
*/
import { cantidad } from '../../formato.js'
import Boton from '../Boton.jsx'
import Ventana from '../Ventana.jsx'

export default function ElegirInsumo({ insumos, onElegir, onCerrar }) {
  return (
    <Ventana
      abierta
      titulo="Agregar insumo"
      onCerrar={onCerrar}
      acciones={
        <Boton variante="secundario" tamano="grande" className="w-full" onClick={onCerrar}>
          Volver
        </Boton>
      }
    >
      {insumos.length === 0 ? (
        <p className="text-texto-suave">Ya agregaste todos los insumos.</p>
      ) : (
        <>
          <div className="flex justify-between border-b border-borde px-4 pb-2 text-etiqueta font-semibold text-texto-suave">
            <span>Insumo</span>
            <span>Existencia</span>
          </div>
          <ul>
            {insumos.map((i) => (
              <li key={i.id_insumo} className="border-b border-borde">
                <button
                  type="button"
                  onClick={() => onElegir(i)}
                  className="flex min-h-tactil w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-fondo"
                >
                  <span className="min-w-0 break-words">{i.nombre}</span>
                  <b className="whitespace-nowrap tabular-nums">{cantidad(i.existencia, i.unidad)}</b>
                </button>
              </li>
            ))}
          </ul>
          <p className="pt-3 text-chico text-texto-suave">Los que ya agregaste no aparecen aquí.</p>
        </>
      )}
    </Ventana>
  )
}
