/*
  Alta y edición de un producto (CU-03). producto null = nuevo.
  En celular la tarjeta solo tiene "Editar", así que aquí va también "Eliminar".
*/
import { api } from '../../api.js'
import Boton from '../Boton.jsx'
import Campo from '../Campo.jsx'
import DibujoCuadro from './DibujoCuadro.jsx'
import { BOTON_ROJO } from './listas.jsx'
import PanelFormulario from './PanelFormulario.jsx'
import useFormulario from './useFormulario.js'

export default function FormularioProducto({ producto, categorias, onGuardado, onCerrar, onEliminar }) {
  const { valores, campo, errores, error, guardando, enviar } = useFormulario({
    nombre: producto?.nombre ?? '',
    id_categoria: producto?.id_categoria ?? '',
    precio: producto?.precio ?? '',
  })
  const categoria = categorias.find((c) => c.id_categoria === Number(valores.id_categoria))

  const guardar = () =>
    enviar(
      { nombre: 'Escribe el nombre.', id_categoria: 'Elige una categoría.', precio: 'Escribe el precio.' },
      async () => {
        const datos = { ...valores, id_categoria: Number(valores.id_categoria) }
        if (producto) await api.put(`/api/catalogo/productos/${producto.id_producto}`, datos)
        else await api.post('/api/catalogo/productos', datos)
        onGuardado('Producto guardado.')
      },
    )

  return (
    <PanelFormulario
      titulo={producto ? 'Editar producto' : 'Nuevo producto'}
      textoBoton={producto ? 'Guardar cambios' : 'Guardar'}
      guardando={guardando}
      error={error}
      onGuardar={guardar}
      onCerrar={onCerrar}
    >
      <DibujoCuadro nombre={valores.nombre} categoria={categoria?.nombre} tamano={104} className="h-36 rounded-tarjeta" />
      <Campo etiqueta="Nombre" id="nombre" autoComplete="off" {...campo('nombre')} error={errores.nombre} />
      <Campo etiqueta="Categoría" id="id_categoria" como="select" {...campo('id_categoria')} error={errores.id_categoria}>
        <option value="">Elige una categoría</option>
        {categorias.map((c) => (
          <option key={c.id_categoria} value={c.id_categoria}>
            {c.nombre}
          </option>
        ))}
      </Campo>
      <Campo
        etiqueta="Precio"
        id="precio"
        inputMode="decimal"
        autoComplete="off"
        {...campo('precio')}
        error={errores.precio}
        ayuda={producto ? 'El precio nuevo se usa en las próximas ventas. Las anteriores no cambian.' : undefined}
      />
      {producto && (
        <Boton variante="suave" className={`amplio:hidden ${BOTON_ROJO}`} onClick={onEliminar}>
          Eliminar producto
        </Boton>
      )}
    </PanelFormulario>
  )
}
