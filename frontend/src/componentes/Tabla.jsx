/*
  Tabla de datos en tarjeta blanca. Si no hay filas muestra un mensaje en
  lugar de una tabla vacía.

  <Tabla
    columnas={[
      { clave: 'nombre', titulo: 'Producto' },
      { clave: 'precio', titulo: 'Precio', alinear: 'derecha', formato: dinero },
    ]}
    filas={productos}
    claveFila="id_producto"
    vacio="Todavía no hay productos."
  />

  "formato" recibe (valor, fila) y devuelve lo que se muestra (texto o JSX).
  Abajo de 640 px cada fila se ve como tarjeta (estilos.css); al imprimir
  siempre sale como tabla.
*/
import Mensaje from './Mensaje.jsx'

const ALINEAR = { izquierda: 'text-left', derecha: 'text-right', centro: 'text-center' }

export default function Tabla({ columnas, filas, claveFila, vacio = 'No hay datos para mostrar.' }) {
  if (!filas || filas.length === 0) {
    return <Mensaje tipo="info">{vacio}</Mensaje>
  }

  return (
    <div className="overflow-x-auto rounded-tarjeta border border-borde bg-superficie">
      <table className="tabla-adaptable w-full border-collapse">
        <thead>
          <tr>
            {columnas.map((columna) => (
              <th
                key={columna.clave}
                scope="col"
                className={`px-4 py-3 text-etiqueta font-semibold text-texto-suave ${ALINEAR[columna.alinear ?? 'izquierda']}`}
              >
                {columna.titulo}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {filas.map((fila, indice) => (
            <tr key={claveFila ? fila[claveFila] : indice} className="border-t border-borde">
              {columnas.map((columna) => (
                <td
                  key={columna.clave}
                  data-titulo={columna.titulo}
                  className={`px-4 py-3 ${ALINEAR[columna.alinear ?? 'izquierda']}`}
                >
                  {columna.formato ? columna.formato(fila[columna.clave], fila) : fila[columna.clave]}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
