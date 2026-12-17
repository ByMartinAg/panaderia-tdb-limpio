/*
  Un producto del conteo de cierre (CU-14): dibujo, nombre y sobrante.
  Con onCambiar lleva un Contador; sin él solo muestra las piezas (conteo guardado).
*/
import Contador from '../Contador.jsx'
import DibujoCuadro from '../catalogo/DibujoCuadro.jsx'

export default function TarjetaConteo({ producto, valor, onCambiar, deshabilitado }) {
  return (
    <li className="flex items-center gap-4 rounded-tarjeta bg-superficie p-3">
      <DibujoCuadro
        nombre={producto.nombre}
        categoria={producto.categoria}
        tamano={60}
        className="h-24 w-20 rounded-campo sm:w-24"
      />
      <div className="flex min-w-0 flex-col gap-2">
        <p className="font-bold break-words">{producto.nombre}</p>
        {onCambiar ? (
          <Contador
            etiqueta={producto.nombre}
            valor={valor}
            onCambiar={onCambiar}
            minimo={0}
            maximo={999999}
            deshabilitado={deshabilitado}
          />
        ) : (
          <p className="text-dato font-extrabold tabular-nums">
            {valor} {valor === 1 ? 'pieza' : 'piezas'}
          </p>
        )}
      </div>
    </li>
  )
}
