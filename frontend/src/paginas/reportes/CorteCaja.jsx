/*
  Reporte: Corte de caja (CU-16, RN-04).
  Dueño: Martin. Solo el dueño modifica este archivo.
  Servidor: backend/rutas/reportes_caja.py (rutas bajo /api/reportes-caja).
  Las pestañas y el encabezado de Reportes ya los pone App.jsx.
*/
import { Eye } from 'lucide-react'
import { useState } from 'react'
import Boton from '../../componentes/Boton.jsx'
import Mensaje from '../../componentes/Mensaje.jsx'
import ReportePorPeriodo from '../../componentes/reportes/ReportePorPeriodo.jsx'
import VentanaCorte from '../../componentes/reportes/VentanaCorte.jsx'
import { aCentavos, deCentavos, dinero, fechaHora } from '../../formato.js'

const conDiferencia = (corte) => aCentavos(corte.diferencia) !== 0

// "1 turno cerró con diferencia: falta $10.00 en el turno 1."
function avisoDiferencias(cortes) {
  const malos = cortes.filter(conDiferencia)
  if (malos.length === 0) return null
  const detalle = malos.map((c) => {
    const centavos = aCentavos(c.diferencia)
    return `${centavos < 0 ? 'falta' : 'sobra'} ${dinero(deCentavos(Math.abs(centavos)))} en el turno ${c.id_turno}`
  })
  const sujeto = malos.length === 1 ? '1 turno cerró' : `${malos.length} turnos cerraron`
  return <Mensaje tipo="aviso" className="mb-3">{`${sujeto} con diferencia: ${detalle.join(', ')}.`}</Mensaje>
}

export default function CorteCaja() {
  const [viendo, setViendo] = useState(null)
  const columnas = [
    { clave: 'id_turno', titulo: 'Turno' },
    { clave: 'cajero', titulo: 'Cajero' },
    { clave: 'fecha_cierre', titulo: 'Cierre', formato: fechaHora },
    { clave: 'total_ventas', titulo: 'Ventas', alinear: 'derecha', formato: dinero },
    { clave: 'efectivo_esperado', titulo: 'Esperado', alinear: 'derecha', formato: dinero },
    { clave: 'fondo_final', titulo: 'Contado', alinear: 'derecha', formato: dinero },
    {
      clave: 'diferencia',
      titulo: 'Diferencia',
      alinear: 'derecha',
      formato: (valor, corte) => <span className={conDiferencia(corte) ? 'font-bold text-error' : ''}>{dinero(valor)}</span>,
    },
    {
      clave: 'acciones',
      titulo: 'Detalle',
      alinear: 'derecha',
      formato: (_, corte) => (
        <Boton variante="suave" icono={Eye} onClick={() => setViendo(corte.id_turno)}>
          Ver
        </Boton>
      ),
    },
  ]
  return (
    <>
      <ReportePorPeriodo base="/api/reportes-caja/cortes" lista="cortes" titulo="Corte de caja"
                         columnas={columnas} arriba={avisoDiferencias} />
      <VentanaCorte idTurno={viendo} onCerrar={() => setViendo(null)} />
    </>
  )
}
