/*
  Reporte: Encargos pendientes (CU-16). Sin filtro de periodo.
  Dueño: Martin. Solo el dueño modifica este archivo.
  Servidor: backend/rutas/reportes_caja.py (rutas bajo /api/reportes-caja).
*/
import Reporte from '../../componentes/reportes/Reporte.jsx'
import { dinero, fechaHora } from '../../formato.js'

const COLUMNAS = [
  { clave: 'folio', titulo: 'Folio' },
  { clave: 'fecha_entrega', titulo: 'Entrega', formato: fechaHora },
  { clave: 'cliente', titulo: 'Cliente' },
  { clave: 'telefono', titulo: 'Teléfono' },
  { clave: 'productos', titulo: 'Productos' },
  { clave: 'total', titulo: 'Pagado', alinear: 'derecha', formato: dinero },
]

export default function EncargosPendientes() {
  return (
    <div className="flex flex-col gap-4">
      <Reporte ruta="/api/reportes-caja/encargos-pendientes" lista="encargos" titulo="Encargos pendientes" columnas={COLUMNAS}
               vacio="No hay encargos pendientes." />
    </div>
  )
}
