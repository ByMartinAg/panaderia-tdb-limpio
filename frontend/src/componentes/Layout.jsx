/*
  Marco de la aplicación con el menú del rol (sale de modulos.js).

  Desde 900 px: barra lateral chocolate fija de 88 px con la concha arriba,
  un botón de 76 x 58 px por módulo (icono y nombre corto) y Salir hasta abajo.
  Abajo de 900 px: barra superior de 64 px con el botón Menú y el título del
  módulo; el menú se abre a pantalla completa.
*/
import { LogOut, Menu, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useSesion } from '../contexto/SesionContext.jsx'
import { moduloDeRuta, modulosDelRol, NOMBRES_ROL } from '../modulos.js'

export default function Layout() {
  const { empleado, config, salir } = useSesion()
  const [menuAbierto, setMenuAbierto] = useState(false)
  const navegar = useNavigate()
  const { pathname } = useLocation()
  const modulos = modulosDelRol(empleado.rol)
  const titulo = moduloDeRuta(pathname)?.titulo ?? config.nombre_panaderia

  // El menú de celular se cierra al cambiar de página o con Esc
  useEffect(() => setMenuAbierto(false), [pathname])
  useEffect(() => {
    if (!menuAbierto) return undefined
    const alPresionar = (evento) => evento.key === 'Escape' && setMenuAbierto(false)
    window.addEventListener('keydown', alPresionar)
    return () => window.removeEventListener('keydown', alPresionar)
  }, [menuAbierto])

  const cerrarSesion = async () => {
    await salir()
    navegar('/login', { replace: true })
  }

  return (
    <div className="min-h-dvh">
      {/* ---------- Barra lateral (desde 900 px) ---------- */}
      <aside className="no-imprimir sobre-chocolate fixed inset-y-0 left-0 z-40 hidden w-barra flex-col items-center gap-3 bg-chocolate py-3 amplio:flex">
        <span className="flex size-13 shrink-0 items-center justify-center rounded-full bg-vainilla" title={config.nombre_panaderia}>
          <img src="/dibujos/concha.svg" alt="" className="w-9" />
        </span>

        <nav aria-label="Menú principal" className="flex flex-col gap-0.5">
          {modulos.map(({ ruta, corto, titulo: nombre, Icono }) => (
            <NavLink
              key={ruta}
              to={ruta}
              title={nombre}
              className={({ isActive }) =>
                `flex h-14.5 w-19 flex-col items-center justify-center gap-1 rounded-menu text-menu font-semibold ${
                  isActive ? 'bg-primario text-primario-texto' : 'text-cacao hover:bg-texto-suave/40'
                }`
              }
            >
              <Icono size={22} aria-hidden="true" />
              {corto}
            </NavLink>
          ))}
        </nav>

        <button
          type="button"
          onClick={cerrarSesion}
          className="mt-auto flex h-14.5 w-19 shrink-0 flex-col items-center justify-center gap-1 rounded-menu text-menu font-semibold text-cacao hover:bg-texto-suave/40"
        >
          <LogOut size={22} aria-hidden="true" />
          Salir
        </button>
      </aside>

      {/* ---------- Barra superior (abajo de 900 px) ---------- */}
      <header className="no-imprimir sobre-chocolate sticky top-0 z-40 flex h-barra-movil items-center gap-2 bg-chocolate px-2 text-vainilla amplio:hidden">
        <button
          type="button"
          aria-expanded={menuAbierto}
          aria-controls="menu-celular"
          onClick={() => setMenuAbierto(true)}
          className="inline-flex min-h-tactil min-w-tactil items-center justify-center gap-2 rounded-menu px-3 font-bold hover:bg-texto-suave/40"
        >
          <Menu size={24} aria-hidden="true" />
          Menú
        </button>
        <span className="truncate text-panel font-extrabold">{titulo}</span>
      </header>

      {/* ---------- Menú a pantalla completa (celular) ---------- */}
      {menuAbierto && (
        <div
          id="menu-celular"
          role="dialog"
          aria-modal="true"
          aria-label="Menú principal"
          className="no-imprimir sobre-chocolate fixed inset-0 z-50 flex flex-col gap-4 overflow-y-auto bg-chocolate p-2 pb-6 text-cacao amplio:hidden"
        >
          <div className="flex h-barra-movil shrink-0 items-center justify-between gap-2 pl-3">
            <div className="min-w-0">
              <p className="truncate font-bold text-vainilla">{empleado.nombre}</p>
              <p className="text-etiqueta">{NOMBRES_ROL[empleado.rol]}</p>
            </div>
            <button
              type="button"
              onClick={() => setMenuAbierto(false)}
              className="inline-flex min-h-tactil min-w-tactil items-center justify-center gap-2 rounded-menu px-3 font-bold text-vainilla hover:bg-texto-suave/40"
            >
              <X size={24} aria-hidden="true" />
              Cerrar
            </button>
          </div>

          <nav className="flex flex-col gap-1">
            {modulos.map(({ ruta, titulo: nombre, Icono }) => (
              <NavLink
                key={ruta}
                to={ruta}
                onClick={() => setMenuAbierto(false)}
                className={({ isActive }) =>
                  `flex h-opcion-menu items-center gap-4 rounded-menu px-5 text-grande font-bold ${
                    isActive ? 'bg-primario text-primario-texto' : 'hover:bg-texto-suave/40'
                  }`
                }
              >
                <Icono size={24} aria-hidden="true" />
                {nombre}
              </NavLink>
            ))}
          </nav>

          <button
            type="button"
            onClick={cerrarSesion}
            className="mt-auto flex h-opcion-menu shrink-0 items-center gap-4 rounded-menu px-5 text-grande font-bold hover:bg-texto-suave/40"
          >
            <LogOut size={24} aria-hidden="true" />
            Salir
          </button>
        </div>
      )}

      <main className="flex min-w-0 flex-col gap-5 p-4 sm:p-6 amplio:ml-barra amplio:p-8">
        <Outlet />
      </main>
    </div>
  )
}
