/*
  Filtro de periodo para los reportes: Desde, Hasta y Ver reporte.

  <FiltroPeriodo onVer={({ desde, hasta }) => setRuta(`/api/reportes-admin/ventas?desde=${desde}&hasta=${hasta}`)}
                 cargando={cargando} />

  Empieza en hoy (hoyLocal). Si Desde es mayor que Hasta no llama a onVer y
  muestra: "La fecha inicial no puede ser mayor que la final." El servidor
  también lo valida.
*/
import { useState } from 'react'
import { hoyLocal } from '../formato.js'
import Boton from './Boton.jsx'
import Campo from './Campo.jsx'

export default function FiltroPeriodo({ onVer, desdeInicial, hastaInicial, cargando = false }) {
  const [desde, setDesde] = useState(desdeInicial ?? hoyLocal())
  const [hasta, setHasta] = useState(hastaInicial ?? hoyLocal())
  const [error, setError] = useState('')

  const ver = (evento) => {
    evento.preventDefault()
    if (!desde || !hasta) {
      setError('Elige las dos fechas.')
      return
    }
    // AAAA-MM-DD se puede comparar como texto
    if (desde > hasta) {
      setError('La fecha inicial no puede ser mayor que la final.')
      return
    }
    setError('')
    onVer({ desde, hasta })
  }

  return (
    <form onSubmit={ver} className="no-imprimir flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-start">
      <Campo etiqueta="Desde" id="filtro-desde" type="date" value={desde} onChange={(e) => setDesde(e.target.value)}
             error={error} className="sm:w-48" />
      <Campo etiqueta="Hasta" id="filtro-hasta" type="date" value={hasta} onChange={(e) => setHasta(e.target.value)}
             className="sm:w-48" />
      <Boton type="submit" cargando={cargando} className="sm:mt-6.5">
        Ver reporte
      </Boton>
    </form>
  )
}
