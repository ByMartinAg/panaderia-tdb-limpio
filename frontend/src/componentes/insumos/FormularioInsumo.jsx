/* Alta y edición de un insumo (CU-11). La existencia no se captura: solo la cambian los movimientos. */
import { api } from '../../api.js'
import Campo from '../Campo.jsx'
import PanelFormulario from '../catalogo/PanelFormulario.jsx'
import useFormulario from '../catalogo/useFormulario.js'

const UNIDADES = [
  ['kg', 'kg (kilogramos)'],
  ['g', 'g (gramos)'],
  ['l', 'l (litros)'],
  ['ml', 'ml (mililitros)'],
  ['pz', 'pz (piezas)'],
]

export default function FormularioInsumo({ insumo, onGuardado, onCerrar }) {
  const { valores, campo, errores, error, guardando, enviar } = useFormulario({
    nombre: insumo?.nombre ?? '',
    unidad: insumo?.unidad ?? '',
  })

  const guardar = () =>
    enviar({ nombre: 'Escribe el nombre.', unidad: 'Elige una unidad.' }, async () => {
      if (insumo) await api.put(`/api/insumos/${insumo.id_insumo}`, valores)
      else await api.post('/api/insumos', valores)
      onGuardado('Insumo guardado.')
    })

  return (
    <PanelFormulario
      titulo={insumo ? 'Editar insumo' : 'Nuevo insumo'}
      textoBoton={insumo ? 'Guardar cambios' : 'Guardar'}
      guardando={guardando}
      error={error}
      onGuardar={guardar}
      onCerrar={onCerrar}
    >
      <Campo etiqueta="Nombre" id="nombre" autoComplete="off" {...campo('nombre')} error={errores.nombre} />
      <Campo etiqueta="Unidad de medida" id="unidad" como="select" {...campo('unidad')} error={errores.unidad}>
        <option value="">Elige una unidad</option>
        {UNIDADES.map(([valor, texto]) => (
          <option key={valor} value={valor}>
            {texto}
          </option>
        ))}
      </Campo>
      {!insumo && (
        <p className="text-etiqueta text-texto-suave">
          Empieza en 0. La existencia sube al registrar una compra.
        </p>
      )}
    </PanelFormulario>
  )
}
