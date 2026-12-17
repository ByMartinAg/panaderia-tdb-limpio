/*
  Alta y edición de un empleado (CU-02). empleado null = nuevo.
  Al editar, la contraseña vacía conserva la actual (lo decide el servidor).
*/
import { api } from '../../api.js'
import { NOMBRES_ROL } from '../../modulos.js'
import Campo from '../Campo.jsx'
import PanelFormulario from '../catalogo/PanelFormulario.jsx'
import useFormulario from '../catalogo/useFormulario.js'

export default function FormularioEmpleado({ empleado, onGuardado, onCerrar }) {
  const { valores, campo, errores, error, guardando, enviar } = useFormulario({
    nombre: empleado?.nombre ?? '',
    ap_paterno: empleado?.ap_paterno ?? '',
    ap_materno: empleado?.ap_materno ?? '',
    rol: empleado?.rol ?? '',
    telefono: empleado?.telefono ?? '',
    usuario: empleado?.usuario ?? '',
    contrasena: '',
  })

  const guardar = () =>
    enviar(
      {
        nombre: 'Escribe el nombre.',
        ap_paterno: 'Escribe el apellido paterno.',
        rol: 'Elige un rol.',
        usuario: 'Escribe el usuario.',
        ...(!empleado && { contrasena: 'Escribe la contraseña.' }),
      },
      async () => {
        if (empleado) await api.put(`/api/empleados/${empleado.id_empleado}`, valores)
        else await api.post('/api/empleados', valores)
        onGuardado('Empleado guardado.')
      },
    )

  return (
    <PanelFormulario
      titulo={empleado ? 'Editar empleado' : 'Nuevo empleado'}
      textoBoton={empleado ? 'Guardar cambios' : 'Guardar'}
      guardando={guardando}
      error={error}
      onGuardar={guardar}
      onCerrar={onCerrar}
    >
      <Campo etiqueta="Nombre" id="nombre" autoComplete="off" {...campo('nombre')} error={errores.nombre} />
      <div className="grid grid-cols-2 items-start gap-3">
        <Campo etiqueta="Apellido paterno" id="ap_paterno" autoComplete="off" {...campo('ap_paterno')} error={errores.ap_paterno} />
        <Campo etiqueta="Apellido materno" id="ap_materno" autoComplete="off" placeholder="Opcional" {...campo('ap_materno')} />
      </div>
      <Campo etiqueta="Rol" id="rol" como="select" {...campo('rol')} error={errores.rol}>
        <option value="">Elige un rol</option>
        {Object.entries(NOMBRES_ROL).map(([valor, texto]) => (
          <option key={valor} value={valor}>
            {texto}
          </option>
        ))}
      </Campo>
      <Campo etiqueta="Teléfono" id="telefono" inputMode="numeric" autoComplete="off" placeholder="Opcional, 10 dígitos" {...campo('telefono')} />
      <Campo etiqueta="Usuario" id="usuario" autoComplete="off" autoCapitalize="none" {...campo('usuario')} error={errores.usuario} />
      <Campo
        etiqueta="Contraseña"
        id="contrasena"
        type="password"
        autoComplete="new-password"
        placeholder={empleado ? 'Nueva contraseña' : undefined}
        ayuda={empleado ? 'Déjala vacía para conservar la actual.' : undefined}
        {...campo('contrasena')}
        error={errores.contrasena}
      />
    </PanelFormulario>
  )
}
