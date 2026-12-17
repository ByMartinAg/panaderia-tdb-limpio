/*
  Turno de caja (CU-04, CU-10).
  Dueño: Martin. Solo el dueño modifica este archivo.
  Servidor: backend/rutas/turnos.py (rutas bajo /api/turnos).
  RN-01: solo hay un turno abierto a la vez.
*/
import { Printer } from 'lucide-react'
import { useState } from 'react'
import { api } from '../api.js'
import Boton from '../componentes/Boton.jsx'
import CorteTurno, { DetalleCorte, HojaCorte } from '../componentes/CorteTurno.jsx'
import Encabezado from '../componentes/Encabezado.jsx'
import EstadoVacio from '../componentes/EstadoVacio.jsx'
import Etiqueta from '../componentes/Etiqueta.jsx'
import { imprimir } from '../componentes/HojaImprimible.jsx'
import Mensaje from '../componentes/Mensaje.jsx'
import PanelLateral, { ConPanel } from '../componentes/PanelLateral.jsx'
import PanelMonto from '../componentes/turno/PanelMonto.jsx'
import TurnoAbierto from '../componentes/turno/TurnoAbierto.jsx'
import useCarga from '../useCarga.js'

export default function Turnos() {
  const { datos, error, recargar } = useCarga('/api/turnos/actual')
  const [corte, setCorte] = useState(null) // corte del turno recién cerrado
  const turno = datos?.turno

  const abrir = async (monto) => {
    await api.post('/api/turnos', { fondo_inicial: monto })
    recargar()
  }

  const otroTurno = () => {
    setCorte(null)
    recargar()
  }

  let estado = null
  if (corte) estado = <Etiqueta>Turno cerrado</Etiqueta>
  else if (datos) estado = <Etiqueta tipo={turno ? 'exito' : 'neutra'}>{turno ? 'Turno abierto' : 'Sin turno abierto'}</Etiqueta>

  let contenido
  if (corte) {
    contenido = (
      <ConPanel
        panel={
          <PanelLateral
            titulo="Detalle"
            accion={
              <div className="flex flex-col gap-2">
                <Boton variante="secundario" icono={Printer} onClick={imprimir}>
                  Imprimir corte
                </Boton>
                <Boton onClick={otroTurno}>Abrir otro turno</Boton>
              </div>
            }
          >
            <DetalleCorte corte={corte} />
          </PanelLateral>
        }
      >
        <h2 className="text-panel font-extrabold">Corte del turno {corte.id_turno}</h2>
        <CorteTurno corte={corte} />
        <HojaCorte corte={corte} />
      </ConPanel>
    )
  } else if (error) {
    contenido = <Mensaje tipo="error">{error}</Mensaje>
  } else if (!datos) {
    contenido = <p className="text-texto-suave">Cargando…</p>
  } else if (turno) {
    contenido = <TurnoAbierto key={turno.id_turno} turno={turno} onCerrado={setCorte} onActualizar={recargar} />
  } else {
    contenido = (
      <ConPanel
        panel={
          <PanelMonto
            titulo="Abrir turno"
            etiqueta="Fondo inicial"
            textoBoton="Abrir turno"
            mensajeVacio="Escribe el fondo inicial."
            onGuardar={abrir}
            onActualizar={recargar}
          />
        }
      >
        <EstadoVacio
          dibujo="bolillo"
          titulo="Empieza el día abriendo tu turno"
          texto="Cuenta el efectivo con el que inicia la caja para dar cambio y escríbelo como fondo inicial."
        />
      </ConPanel>
    )
  }

  return (
    <section className="flex flex-col gap-5">
      <Encabezado titulo="Turno de caja" estado={estado} />
      {contenido}
    </section>
  )
}
