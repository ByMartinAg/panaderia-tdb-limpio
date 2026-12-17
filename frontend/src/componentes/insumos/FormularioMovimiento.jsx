/*
  Compra (RN-13, suma) o ajuste (RN-14, resta) de un insumo (CU-12).
  El ajuste mayor que la existencia lo rechaza el servidor (RN-12).
*/
import { api } from '../../api.js'
import { cantidad } from '../../formato.js'
import Campo from '../Campo.jsx'
import PanelFormulario from '../catalogo/PanelFormulario.jsx'
import useFormulario from '../catalogo/useFormulario.js'
import { aMilesimas, deMilesimas } from './milesimas.js'

const claseTipo = (activo) =>
  `min-h-tactil flex-1 rounded-boton font-bold ${activo ? 'bg-chocolate text-vainilla' : 'text-chocolate hover:bg-cacao'}`

export default function FormularioMovimiento({ insumo, onGuardado, onRechazado, onCerrar }) {
  const { valores, cambiar, campo, errores, error, guardando, enviar } = useFormulario({
    tipo: 'compra',
    cantidad: '',
    motivo: '',
  })
  const esAjuste = valores.tipo === 'ajuste'

  // Vista previa: solo si la cantidad es válida y no deja la existencia negativa
  const escrita = String(valores.cantidad).trim()
  const valida = /^\d+(\.\d{1,3})?$/.test(escrita) && Number(escrita) > 0
  const quedara = aMilesimas(insumo.existencia) + (esAjuste ? -1 : 1) * aMilesimas(escrita)
  const mostrarQuedara = valida && quedara >= 0

  const guardar = () =>
    enviar(
      {
        cantidad: 'Escribe la cantidad.',
        ...(esAjuste && { motivo: 'Escribe el motivo del ajuste.' }),
      },
      async () => {
        try {
          await api.post(`/api/insumos/${insumo.id_insumo}/movimientos`, {
            tipo: valores.tipo,
            cantidad: escrita,
            motivo: esAjuste ? valores.motivo : '',
          })
        } catch (e) {
          onRechazado() // la existencia pudo cambiar (por ejemplo, con una producción)
          throw e
        }
        onGuardado(esAjuste ? 'Ajuste registrado.' : 'Compra registrada.')
      },
    )

  return (
    <PanelFormulario
      titulo={insumo.nombre}
      textoBoton={esAjuste ? 'Registrar ajuste' : 'Registrar compra'}
      guardando={guardando}
      error={error}
      onGuardar={guardar}
      onCerrar={onCerrar}
    >
      <div className="flex gap-1 rounded-boton bg-fondo p-1" role="group" aria-label="Tipo de movimiento">
        {[
          ['compra', 'Compra'],
          ['ajuste', 'Ajuste'],
        ].map(([tipo, texto]) => (
          <button
            key={tipo}
            type="button"
            aria-pressed={valores.tipo === tipo}
            className={claseTipo(valores.tipo === tipo)}
            onClick={() => cambiar('tipo', tipo)}
          >
            {texto}
          </button>
        ))}
      </div>
      <Campo
        etiqueta={`Cantidad en ${insumo.unidad}${esAjuste ? ' que se perdió' : ''}`}
        id="cantidad"
        inputMode="decimal"
        autoComplete="off"
        {...campo('cantidad')}
        error={errores.cantidad}
      />
      {esAjuste && (
        <Campo
          etiqueta="Motivo"
          id="motivo"
          autoComplete="off"
          placeholder="Por ejemplo: bolsa dañada"
          {...campo('motivo')}
          error={errores.motivo}
        />
      )}
      <dl className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-1 rounded-mensaje bg-fondo p-4">
        <dt>Existencia actual</dt>
        <dd className="text-right font-extrabold tabular-nums">{cantidad(insumo.existencia, insumo.unidad)}</dd>
        {mostrarQuedara && (
          <>
            <dt>Quedará en</dt>
            <dd className="text-right font-extrabold tabular-nums">{cantidad(deMilesimas(quedara), insumo.unidad)}</dd>
          </>
        )}
      </dl>
    </PanelFormulario>
  )
}
