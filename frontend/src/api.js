/*
  ÚNICO lugar donde la pantalla llama al servidor.

  Uso en una página:
    import { api, ErrorApi } from '../api.js'

    const datos = await api.get('/api/turnos/estado')
    await api.post('/api/ventas', { productos: [...] })

  Si el servidor responde con error, se lanza ErrorApi con el mensaje claro
  que mandó Flask ({ "error": "..." }), listo para mostrarlo con <Mensaje>.
*/

export class ErrorApi extends Error {
  constructor(mensaje, estado) {
    super(mensaje)
    this.name = 'ErrorApi'
    this.estado = estado // código HTTP: 400, 401, 403, 409, 500... (0 = sin conexión)
  }
}

// La sesión avisa aquí cuando el servidor responde 401 (sesión vencida)
let alPerderSesion = null
export function avisarAlPerderSesion(funcion) {
  alPerderSesion = funcion
}

async function pedir(metodo, ruta, datos) {
  const opciones = { method: metodo, credentials: 'same-origin', headers: {} }
  if (datos !== undefined) {
    opciones.headers['Content-Type'] = 'application/json'
    opciones.body = JSON.stringify(datos)
  }

  let respuesta
  try {
    respuesta = await fetch(ruta, opciones)
  } catch {
    throw new ErrorApi('No hay conexión con el servidor. Revisa la red e intenta de nuevo.', 0)
  }

  const cuerpo = await respuesta.json().catch(() => ({}))

  if (!respuesta.ok) {
    if (respuesta.status === 401 && !ruta.startsWith('/api/auth/') && alPerderSesion) {
      alPerderSesion()
    }
    throw new ErrorApi(cuerpo.error || 'Ocurrió un error inesperado.', respuesta.status)
  }
  return cuerpo
}

export const api = {
  get: (ruta) => pedir('GET', ruta),
  post: (ruta, datos = {}) => pedir('POST', ruta, datos),
  put: (ruta, datos = {}) => pedir('PUT', ruta, datos),
  eliminar: (ruta) => pedir('DELETE', ruta),
}

// ----- Sesión (CU-01) -----
export const obtenerConfiguracion = () => api.get('/api/config')
export const obtenerSesion = () => api.get('/api/auth/sesion')
export const iniciarSesion = (usuario, contrasena) =>
  api.post('/api/auth/login', { usuario, contrasena })
export const cerrarSesion = () => api.post('/api/auth/logout')
