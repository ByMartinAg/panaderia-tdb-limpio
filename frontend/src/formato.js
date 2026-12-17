/*
  Formato de datos para la pantalla. Lo usan todas las páginas.

  La API manda el dinero como texto con 2 decimales ("1610.00"), las
  cantidades de insumo con 3 ("22.600") y las fechas sin zona horaria
  ("2026-10-05T07:00:00"), que se leen como hora de la panadería.

    dinero("1610.00")              -> "$1,610.00"
    dinero("-10.00")               -> "-$10.00"
    cantidad("22.600", "kg")       -> "22.600 kg"
    fecha("2026-10-05T07:00:00")   -> "5 oct 2026"
    hora("2026-10-05T07:00:00")    -> "7:00"
    fechaHora("2026-10-05T20:00:00") -> "5 oct, 20:00"
    hoyLocal()                     -> "2026-12-15" (fecha de la computadora)

  Para sumar dinero (carritos, totales) se usan centavos enteros, nunca
  decimales: 0.10 + 0.20 da 0.30000000000000004, pero 10 + 20 da 30.
    const total = carrito.reduce((suma, p) => suma + aCentavos(p.precio) * p.cantidad, 0)
    dinero(deCentavos(total))
*/

const FORMATO_DINERO = new Intl.NumberFormat('es-MX', {
  style: 'currency',
  currency: 'MXN',
  currencyDisplay: 'narrowSymbol',
})

const FORMATO_CANTIDAD = new Intl.NumberFormat('es-MX', {
  minimumFractionDigits: 3,
  maximumFractionDigits: 3,
})

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']

const vacio = (valor) => valor === null || valor === undefined || valor === ''

// "1610.00" o 1610 -> 161000. Si el valor no es un número, da NaN.
export function aCentavos(valor) {
  if (vacio(valor)) return NaN
  return Math.round(Number(valor) * 100)
}

// 161000 -> "1610.00" (texto, como lo espera el servidor)
export function deCentavos(centavos) {
  return (centavos / 100).toFixed(2)
}

// "1610.00" -> "$1,610.00"; "-10.00" -> "-$10.00"
export function dinero(valor) {
  if (vacio(valor) || Number.isNaN(Number(valor))) return ''
  return FORMATO_DINERO.format(aCentavos(valor) / 100)
}

// "22.600" -> "22.600"; con unidad: "22.600 kg"
export function cantidad(valor, unidad = '') {
  if (vacio(valor) || Number.isNaN(Number(valor))) return ''
  const texto = FORMATO_CANTIDAD.format(Number(valor))
  return unidad ? `${texto} ${unidad}` : texto
}

// Lee "2026-10-05T07:00:00" o "2026-10-05" como fecha local, sin zona horaria
function leerFecha(texto) {
  if (vacio(texto)) return null
  const partes = String(texto).match(/^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2}))?/)
  if (!partes) return null
  const [, anio, mes, dia, horas = '0', minutos = '0'] = partes
  return { anio: Number(anio), mes: Number(mes), dia: Number(dia), horas: Number(horas), minutos }
}

// "2026-10-05T07:00:00" -> "5 oct 2026"
export function fecha(texto) {
  const f = leerFecha(texto)
  return f ? `${f.dia} ${MESES[f.mes - 1]} ${f.anio}` : ''
}

// "2026-10-05T07:00:00" -> "7:00" (24 horas)
export function hora(texto) {
  const f = leerFecha(texto)
  return f ? `${f.horas}:${f.minutos}` : ''
}

// "2026-10-05T20:00:00" -> "5 oct, 20:00"
export function fechaHora(texto) {
  const f = leerFecha(texto)
  return f ? `${f.dia} ${MESES[f.mes - 1]}, ${f.horas}:${f.minutos}` : ''
}

// Fecha de hoy como AAAA-MM-DD con la hora de la computadora.
// No se usa toISOString(): da la fecha en UTC y por la noche ya es el día siguiente.
export function hoyLocal(ahora = new Date()) {
  const anio = ahora.getFullYear()
  const mes = String(ahora.getMonth() + 1).padStart(2, '0')
  const dia = String(ahora.getDate()).padStart(2, '0')
  return `${anio}-${mes}-${dia}`
}
