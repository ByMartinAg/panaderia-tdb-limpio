/*
  Dibujos de pan disponibles en public/dibujos/ (un SVG por nombre).
  Es la única lista: si se agrega un SVG, se agrega aquí su nombre.
  Así la pantalla nunca pide un archivo que no existe.
*/
export const DIBUJOS = [
  'baguette',
  'bolillo',
  'concha',
  'cuernito',
  'dona',
  'empanada',
  'oreja',
  'pastel-de-chocolate',
  'pastel-tres-leches',
  'polvoron',
  'rebanada-de-pastel',
  'telera',
]

// Dibujo y fondo de cada categoría, para productos sin dibujo propio
const POR_CATEGORIA = {
  'pan-salado': { dibujo: 'bolillo', fondo: 'bg-vainilla' },
  'pan-dulce': { dibujo: 'concha', fondo: 'bg-rosa-claro' },
  pasteles: { dibujo: 'pastel-tres-leches', fondo: 'bg-cacao' },
}
const OTRA_CATEGORIA = { dibujo: 'concha', fondo: 'bg-rosa-claro' }

// "Pastel tres leches" -> "pastel-tres-leches"; "Polvorón" -> "polvoron"
export function aNombreArchivo(texto = '') {
  return String(texto)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

// Devuelve la ruta del SVG y la clase del fondo para un producto
export function buscarDibujo(nombre, categoria) {
  const deCategoria = POR_CATEGORIA[aNombreArchivo(categoria)] ?? OTRA_CATEGORIA
  const propio = aNombreArchivo(nombre)
  const dibujo = DIBUJOS.includes(propio) ? propio : deCategoria.dibujo
  return { ruta: `/dibujos/${dibujo}.svg`, fondo: deCategoria.fondo }
}
