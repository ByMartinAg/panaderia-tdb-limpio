/*
  Historial de compras y ajustes de un insumo (CU-12). El consumo en producción
  no es un movimiento: sale en el reporte de inventario.
*/
import { cantidad, fechaHora } from '../../formato.js'
import useCarga from '../../useCarga.js'
import Boton from '../Boton.jsx'
import Dato from '../Dato.jsx'
import Encabezado from '../Encabezado.jsx'
import EstadoVacio from '../EstadoVacio.jsx'
import Etiqueta from '../Etiqueta.jsx'
import Mensaje from '../Mensaje.jsx'
import Tabla from '../Tabla.jsx'
import { aMilesimas, deMilesimas } from './milesimas.js'

export default function Historial({ idInsumo, onVolver }) {
  const { datos, error } = useCarga(`/api/insumos/${idInsumo}/movimientos`)
  const insumo = datos?.insumo
  const movimientos = datos?.movimientos ?? []
  const titulo = insumo ? `Historial de ${insumo.nombre.toLowerCase()}` : 'Historial'

  const total = (tipo) =>
    cantidad(
      deMilesimas(movimientos.filter((m) => m.tipo === tipo).reduce((suma, m) => suma + aMilesimas(m.cantidad), 0)),
      insumo.unidad,
    )

  const columnas = [
    { clave: 'fecha', titulo: 'Fecha', formato: fechaHora },
    {
      clave: 'tipo',
      titulo: 'Tipo',
      formato: (tipo) =>
        tipo === 'compra' ? <Etiqueta tipo="exito">Compra</Etiqueta> : <Etiqueta tipo="error">Ajuste</Etiqueta>,
    },
    {
      clave: 'cantidad',
      titulo: 'Cantidad',
      alinear: 'derecha',
      formato: (valor, m) => (
        <b className="whitespace-nowrap tabular-nums">
          {m.tipo === 'compra' ? '+' : '-'}
          {cantidad(valor, insumo.unidad)}
        </b>
      ),
    },
    { clave: 'motivo', titulo: 'Motivo' },
    { clave: 'empleado', titulo: 'Capturó' },
  ]

  return (
    <section className="flex flex-col gap-5">
      <Encabezado
        titulo={titulo}
        acciones={
          <Boton variante="suave" onClick={onVolver}>
            Volver a insumos
          </Boton>
        }
      />
      {/* En celular el Encabezado no muestra el título y la barra solo dice "Insumos" */}
      <h2 className="text-panel font-extrabold amplio:hidden">{titulo}</h2>
      <Mensaje tipo="error">{error}</Mensaje>
      {!datos && !error && <p className="text-texto-suave">Cargando…</p>}
      {insumo && (
        <>
          <div className="grid gap-3 sm:grid-cols-3">
            <Dato titulo="Existencia" valor={cantidad(insumo.existencia, insumo.unidad)} />
            <Dato titulo="Compras" valor={total('compra')} />
            <Dato titulo="Ajustes" valor={total('ajuste')} />
          </div>
          {movimientos.length === 0 ? (
            <EstadoVacio dibujo="bolillo" titulo="Todavía no hay movimientos" />
          ) : (
            <Tabla columnas={columnas} filas={movimientos} claveFila="id_movimiento" />
          )}
          <p className="text-chico text-texto-suave">
            El consumo en producción no aparece aquí: está en el reporte de inventario.
          </p>
        </>
      )}
    </section>
  )
}
