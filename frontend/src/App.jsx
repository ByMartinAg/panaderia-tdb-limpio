/*
  Rutas de la aplicación. Las de los módulos y los reportes salen de
  modulos.js, así que ya están conectadas al menú y protegidas por rol.

  "/" lleva al primer módulo del rol (Turno para cajero y administrador,
  Producción para panadero). "/reportes" lleva al primer reporte.
*/
import { Navigate, Outlet, Route, Routes } from 'react-router-dom'
import Encabezado from './componentes/Encabezado.jsx'
import Layout from './componentes/Layout.jsx'
import PestanasReportes from './componentes/PestanasReportes.jsx'
import RutaProtegida from './componentes/RutaProtegida.jsx'
import { useSesion } from './contexto/SesionContext.jsx'
import { MODULOS, modulosDelRol, REPORTES } from './modulos.js'
import EncargoNuevo from './paginas/EncargoNuevo.jsx'
import Login from './paginas/Login.jsx'
import NoEncontrada from './paginas/NoEncontrada.jsx'
import VentasTurno from './paginas/VentasTurno.jsx'

const rolesDe = (ruta) => MODULOS.find((modulo) => modulo.ruta === ruta).roles

// Pantallas que se abren desde un módulo y no tienen su propio botón en el menú
const SUBPAGINAS = [
  { ruta: '/ventas/turno', roles: rolesDe('/ventas'), Pagina: VentasTurno },
  // El panadero ve los encargos, pero no los registra
  { ruta: '/encargos/nuevo', roles: rolesDe('/ventas'), Pagina: EncargoNuevo },
]

function IrAlPrimerModulo() {
  const { empleado } = useSesion()
  const [primero] = modulosDelRol(empleado.rol)
  return <Navigate to={primero.ruta} replace />
}

// Encabezado y pestañas comunes; abajo va el reporte elegido
function SeccionReportes() {
  return (
    <>
      <Encabezado titulo="Reportes" />
      <PestanasReportes />
      <Outlet />
    </>
  )
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route
        element={
          <RutaProtegida>
            <Layout />
          </RutaProtegida>
        }
      >
        <Route index element={<IrAlPrimerModulo />} />
        {[...MODULOS.filter((modulo) => modulo.Pagina), ...SUBPAGINAS].map(({ ruta, roles, Pagina }) => (
          <Route
            key={ruta}
            path={ruta}
            element={
              <RutaProtegida roles={roles}>
                <Pagina />
              </RutaProtegida>
            }
          />
        ))}
        <Route
          path="/reportes"
          element={
            <RutaProtegida roles={rolesDe('/reportes')}>
              <SeccionReportes />
            </RutaProtegida>
          }
        >
          <Route index element={<Navigate to={REPORTES[0].ruta} replace />} />
          {REPORTES.map(({ ruta, Pagina }) => (
            <Route key={ruta} path={ruta} element={<Pagina />} />
          ))}
        </Route>
        <Route path="*" element={<NoEncontrada />} />
      </Route>
    </Routes>
  )
}
