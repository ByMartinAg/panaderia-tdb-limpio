/*
  Pestañas de los 7 reportes (lista REPORTES de modulos.js).
  Píldoras de 48 px; la activa en chocolate. En celular es una lista
  desplegable "Reporte". Lo pone App.jsx arriba de cada reporte.
*/
import { NavLink, useLocation, useNavigate } from 'react-router-dom'
import { REPORTES } from '../modulos.js'

export default function PestanasReportes() {
  const navegar = useNavigate()
  const { pathname } = useLocation()
  const activo = REPORTES.find((reporte) => pathname.endsWith(`/reportes/${reporte.ruta}`))

  return (
    <div className="no-imprimir">
      {/* Celular y tablet angosta: lista desplegable */}
      <div className="flex flex-col gap-1.5 sm:hidden">
        <label htmlFor="reporte-elegido" className="text-etiqueta font-semibold">
          Reporte
        </label>
        <select
          id="reporte-elegido"
          value={activo?.ruta ?? ''}
          onChange={(evento) => navegar(`/reportes/${evento.target.value}`)}
          className="min-h-campo w-full rounded-campo border border-borde bg-superficie px-4 font-semibold"
        >
          {REPORTES.map((reporte) => (
            <option key={reporte.ruta} value={reporte.ruta}>
              {reporte.titulo}
            </option>
          ))}
        </select>
      </div>

      {/* Desde 640 px: pestañas en píldora */}
      <nav aria-label="Reportes" className="hidden flex-wrap gap-2 sm:flex">
        {REPORTES.map((reporte) => (
          <NavLink
            key={reporte.ruta}
            to={`/reportes/${reporte.ruta}`}
            className={({ isActive }) =>
              `inline-flex min-h-tactil items-center rounded-boton px-5 font-bold whitespace-nowrap ${
                isActive ? 'bg-chocolate text-vainilla' : 'bg-superficie text-chocolate hover:bg-cacao'
              }`
            }
          >
            {reporte.titulo}
          </NavLink>
        ))}
      </nav>
    </div>
  )
}
