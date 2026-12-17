// Reporte con filtro Desde / Hasta. Al abrir muestra el día de hoy.
import { useRef, useState } from 'react'
import { hoyLocal } from '../../formato.js'
import FiltroPeriodo from '../FiltroPeriodo.jsx'
import Reporte from './Reporte.jsx'

export default function ReportePorPeriodo({ base, ...resto }) {
  const [periodo, setPeriodo] = useState(() => ({ desde: hoyLocal(), hasta: hoyLocal() }))
  const recargar = useRef(null)
  const [guardarRecarga] = useState(() => (funcion) => {
    recargar.current = funcion
  })

  const ver = (nuevo) => {
    if (nuevo.desde === periodo.desde && nuevo.hasta === periodo.hasta) recargar.current?.()
    else setPeriodo(nuevo)
  }

  return (
    <div className="flex flex-col gap-4">
      <FiltroPeriodo onVer={ver} />
      <Reporte {...resto} periodo={periodo} alCargar={guardarRecarga}
               ruta={`${base}?desde=${periodo.desde}&hasta=${periodo.hasta}`} />
    </div>
  )
}
