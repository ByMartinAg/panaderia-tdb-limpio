/*
  Lista única de módulos: de aquí salen el menú y las rutas (App.jsx).

  "roles" debe coincidir con ROLES del blueprint en backend/rutas/<modulo>.py.
  Esconder el botón no basta: el servidor también revisa el rol.
  "corto" es el nombre que cabe en la barra lateral (12 px, 76 px de ancho).

  Para trabajar un módulo, su dueño solo edita su página en src/paginas/;
  este archivo ya no necesita cambios (lo mantiene Martin).
*/
import {
  ChartColumn,
  ChefHat,
  ClipboardList,
  Croissant,
  ListChecks,
  ShoppingBasket,
  Users,
  Wallet,
  Wheat,
} from 'lucide-react'
import Catalogo from './paginas/Catalogo.jsx'
import Conteo from './paginas/Conteo.jsx'
import Empleados from './paginas/Empleados.jsx'
import Encargos from './paginas/Encargos.jsx'
import Insumos from './paginas/Insumos.jsx'
import Produccion from './paginas/Produccion.jsx'
import Turnos from './paginas/Turnos.jsx'
import Ventas from './paginas/Ventas.jsx'
import Cancelaciones from './paginas/reportes/Cancelaciones.jsx'
import CorteCaja from './paginas/reportes/CorteCaja.jsx'
import CotejoPan from './paginas/reportes/CotejoPan.jsx'
import EncargosPendientes from './paginas/reportes/EncargosPendientes.jsx'
import Inventario from './paginas/reportes/Inventario.jsx'
import MasVendidos from './paginas/reportes/MasVendidos.jsx'
import VentasPeriodo from './paginas/reportes/VentasPeriodo.jsx'

// En el orden del menú
export const MODULOS = [
  {
    ruta: '/turnos',
    titulo: 'Turno de caja',
    corto: 'Turno',
    Icono: Wallet,
    roles: ['cajero', 'administrador'],
    dueno: 'Martin',
    Pagina: Turnos,
  },
  {
    ruta: '/ventas',
    titulo: 'Ventas',
    corto: 'Ventas',
    Icono: ShoppingBasket,
    roles: ['cajero', 'administrador'],
    dueno: 'Martin',
    Pagina: Ventas,
  },
  {
    ruta: '/encargos',
    titulo: 'Encargos',
    corto: 'Encargos',
    Icono: ClipboardList,
    roles: ['cajero', 'administrador', 'panadero'],
    dueno: 'Martin',
    Pagina: Encargos,
  },
  {
    ruta: '/produccion',
    titulo: 'Producción',
    corto: 'Producción',
    Icono: ChefHat,
    roles: ['panadero', 'administrador'],
    dueno: 'Fernando',
    Pagina: Produccion,
  },
  {
    ruta: '/conteo',
    titulo: 'Conteo de cierre',
    corto: 'Conteo',
    Icono: ListChecks,
    roles: ['panadero', 'administrador'],
    dueno: 'Fernando',
    Pagina: Conteo,
  },
  {
    ruta: '/insumos',
    titulo: 'Insumos',
    corto: 'Insumos',
    Icono: Wheat,
    roles: ['administrador'],
    dueno: 'Fernando',
    Pagina: Insumos,
  },
  {
    ruta: '/catalogo',
    titulo: 'Catálogo',
    corto: 'Catálogo',
    Icono: Croissant,
    roles: ['administrador'],
    dueno: 'Fernando',
    Pagina: Catalogo,
  },
  {
    ruta: '/empleados',
    titulo: 'Empleados',
    corto: 'Empleados',
    Icono: Users,
    roles: ['administrador'],
    dueno: 'Fernando',
    Pagina: Empleados,
  },
  {
    // Una sola entrada con los 7 reportes en pestañas (REPORTES, abajo)
    ruta: '/reportes',
    titulo: 'Reportes',
    corto: 'Reportes',
    Icono: ChartColumn,
    roles: ['administrador'],
    dueno: 'Martin y Fernando',
  },
]

// Los 7 reportes, en el orden de las pestañas. Rutas bajo /reportes/.
// Su servidor sigue en /api/reportes-caja (Martin) y /api/reportes-admin (Fernando).
export const REPORTES = [
  { ruta: 'corte-caja', titulo: 'Corte de caja', dueno: 'Martin', Pagina: CorteCaja },
  { ruta: 'cancelaciones', titulo: 'Cancelaciones', dueno: 'Martin', Pagina: Cancelaciones },
  { ruta: 'encargos-pendientes', titulo: 'Encargos pendientes', dueno: 'Martin', Pagina: EncargosPendientes },
  { ruta: 'ventas', titulo: 'Ventas', dueno: 'Fernando', Pagina: VentasPeriodo },
  { ruta: 'mas-vendidos', titulo: 'Más vendidos', dueno: 'Fernando', Pagina: MasVendidos },
  { ruta: 'cotejo-pan', titulo: 'Cotejo de pan', dueno: 'Fernando', Pagina: CotejoPan },
  { ruta: 'inventario', titulo: 'Inventario', dueno: 'Fernando', Pagina: Inventario },
]

// El panadero empieza por su trabajo: Producción, Conteo y Encargos
const ORDEN_PANADERO = ['/produccion', '/conteo', '/encargos']

export function modulosDelRol(rol) {
  const permitidos = MODULOS.filter((modulo) => modulo.roles.includes(rol))
  if (rol !== 'panadero') return permitidos
  return ORDEN_PANADERO.map((ruta) => permitidos.find((modulo) => modulo.ruta === ruta)).filter(Boolean)
}

// Módulo al que pertenece una dirección ("/reportes/cancelaciones" -> Reportes)
export function moduloDeRuta(ruta) {
  return MODULOS.find((modulo) => ruta === modulo.ruta || ruta.startsWith(`${modulo.ruta}/`))
}

export const NOMBRES_ROL = {
  administrador: 'Administrador',
  cajero: 'Cajero',
  panadero: 'Panadero',
}
