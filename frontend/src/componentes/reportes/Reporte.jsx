/*
  Base de los reportes (CU-16): carga, aviso sin datos, tabla e
  impresión en hoja carta. Sin datos no se imprime.

  <Reporte ruta="/api/..." lista="cortes" titulo="Corte de caja" periodo={periodo}
           columnas={columnas} claveFila={...} arriba={(filas) => ...} abajo={...} />

  Opcionales:
    arriba(filas)             sale en pantalla y en papel
    abajo                     nota bajo la tabla, en pantalla y en papel
    pantalla(filas, datos)    reemplaza a la tabla solo en pantalla
    pie(datos)                sale solo en papel, al final
*/
import { Printer } from 'lucide-react'
import { useEffect } from 'react'
import { useSesion } from '../../contexto/SesionContext.jsx'
import { fecha } from '../../formato.js'
import useCarga from '../../useCarga.js'
import Boton from '../Boton.jsx'
import HojaImprimible, { imprimir } from '../HojaImprimible.jsx'
import Mensaje from '../Mensaje.jsx'
import Tabla from '../Tabla.jsx'

export default function Reporte({ ruta, lista, titulo, periodo, columnas, claveFila, arriba, abajo, alCargar, pantalla, pie, vacio = 'No hay datos en este periodo' }) {
  const { empleado } = useSesion()
  const { datos, cargando, error, recargar } = useCarga(ruta)
  const filas = datos?.[lista] ?? []
  const subtitulo = periodo ? `Del ${fecha(periodo.desde)} al ${fecha(periodo.hasta)}` : 'Todos los pendientes'

  // La página pide volver a cargar al presionar otra vez "Ver reporte"
  useEffect(() => alCargar?.(recargar), [alCargar, recargar])

  if (error) return <Mensaje tipo="error">{error}</Mensaje>
  if (!datos) return <p className="text-texto-suave">{cargando ? 'Cargando…' : ''}</p>
  if (filas.length === 0) return <Mensaje tipo="info">{vacio}</Mensaje>

  const conClave = filas.map((f, i) => ({ ...f, clave: i }))

  return (
    <>
      <Boton variante="secundario" icono={Printer} className="no-imprimir self-start" onClick={imprimir}>
        Imprimir
      </Boton>
      {arriba?.(filas)}
      {pantalla ? pantalla(conClave, datos) : <Tabla columnas={columnas} filas={conClave} claveFila={claveFila ?? 'clave'} />}
      {abajo}
      <HojaImprimible tipo="reporte" titulo={titulo} subtitulo={`${subtitulo}. Imprimió ${empleado.nombre}`} soloImpresion>
        {arriba?.(filas)}
        {/* En papel no van los botones de la tabla */}
        <Tabla columnas={columnas.filter((c) => c.clave !== 'acciones')} filas={conClave} claveFila="clave" />
        {abajo}
        {pie?.(datos)}
      </HojaImprimible>
    </>
  )
}
