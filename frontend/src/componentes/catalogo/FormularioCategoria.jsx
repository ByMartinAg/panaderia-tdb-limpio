/* Alta y edición de una categoría (CU-03). categoria null = nueva. */
import { api } from '../../api.js'
import Campo from '../Campo.jsx'
import PanelFormulario from './PanelFormulario.jsx'
import useFormulario from './useFormulario.js'

export default function FormularioCategoria({ categoria, onGuardado, onCerrar }) {
  const { valores, campo, errores, error, guardando, enviar } = useFormulario({
    nombre: categoria?.nombre ?? '',
  })

  const guardar = () =>
    enviar({ nombre: 'Escribe el nombre.' }, async () => {
      if (categoria) await api.put(`/api/catalogo/categorias/${categoria.id_categoria}`, valores)
      else await api.post('/api/catalogo/categorias', valores)
      onGuardado('Categoría guardada.')
    })

  return (
    <PanelFormulario
      titulo={categoria ? 'Editar categoría' : 'Nueva categoría'}
      textoBoton={categoria ? 'Guardar cambios' : 'Guardar'}
      guardando={guardando}
      error={error}
      onGuardar={guardar}
      onCerrar={onCerrar}
    >
      <Campo etiqueta="Nombre" id="nombre" autoComplete="off" {...campo('nombre')} error={errores.nombre} />
    </PanelFormulario>
  )
}
