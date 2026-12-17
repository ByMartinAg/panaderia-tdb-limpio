# Plan de actividades

Entrega: jueves 17 dic 2026. Meta: terminar el miércoles 16.

## Herramientas

- **Notion:** base de trabajo y plan de actividades.
- **Google Docs:** redacción del documento del proyecto.
- **Figma:** diseño de las pantallas.
- **GitHub:** repositorio del código, con una rama por módulo.
- **SQL Developer:** ejecución de los scripts de la base de datos.
- **Sistema:** Oracle AI Database 26ai Free, Python con Flask y python-oracledb, React con Vite y Tailwind CSS.

## Diseño de pantallas

- **Diseño en Figma:** archivo «Panaderia». La página «Martin» tiene M1 a M4 y el acceso; la página «Fernando», F1 a F6. Cada módulo está en su sección, con sus vistas normales, vacías, de error y de celular.
- Martin llevó el diseño.
- **Estilo:** colores de concha (rosa, vainilla y chocolate), letra Figtree y dibujos de pan propios. Todo va dentro de la aplicación, sin internet. Un producto sin dibujo usa el de su categoría.
- **Reportes:** el menú del administrador tiene una sola entrada con los 7 en pestañas. Las pestañas son un componente compartido; los 3 reportes de caja quedaron a cargo de Martin y los 4 de administración a cargo de Fernando, cada uno en sus archivos.
- **Encargos:** se registran en tres pasos: productos, datos con autorización y cobro. Nada se guarda hasta el último, y el servidor revisa otra vez la autorización.
- **Ventas del turno:** se abre con un botón en la pantalla de cobro, en tablet y celular. De ahí salen el ticket y la cancelación.
- Orden en que se diseñaron los modelos:
  1. Cobro: definió colores, letra, botones y tarjetas para todo lo demás.
  2. Pantalla modelo de "lista con formulario": sirvió para empleados, catálogo e insumos.
  3. Turno y corte de caja.
  4. Producción y conteo.
  5. Encargos.
  6. Pantalla modelo de reporte y hoja imprimible: sirvió para los 7 reportes y los comprobantes.
- Cada diseño muestra también el estado vacío y un mensaje de error.
- En código se usó Tailwind CSS con los colores y tamaños definidos en Figma.

## Reparto de módulos

| Martin: caja y ventas | Fernando: administración y producción |
| --- | --- |
| Esqueleto, scripts de la base de datos e inicio de sesión (CU-01) | Empleados (CU-02) |
| Turno de caja: abrir, cerrar y corte (CU-04, CU-10) | Categorías y productos (CU-03) |
| Venta táctil con ticket y cancelación (CU-05, CU-06) | Insumos y sus movimientos (CU-11, CU-12) |
| Encargos: registrar, entregar, cancelar y consultar pendientes (CU-07, CU-08, CU-09, CU-15) | Producción con descuento de insumos (CU-13) |
| Diseño de pantallas en Figma | Conteo de cierre por producto (CU-14) |
| Reportes: corte de caja, cancelaciones y encargos pendientes (CU-16) | Reportes: ventas por periodo, productos más vendidos, cotejo de pan e inventario (CU-16) |

## Orden de trabajo

### 1. Arranque

El trabajo inició con el esqueleto y el diseño de pantallas, porque los demás módulos dependen de ellos.

| Martin | Fernando, mientras tanto |
| --- | --- |
| Esqueleto, scripts y login (M0) | Preparar su computadora: Python, Node, Git y Oracle |
| Diseño de cobro y de la pantalla modelo | Terminar la justificación y revisar las fuentes |

### 2. Módulos

Con el esqueleto en `main`, cada desarrollador siguió su columna sin esperar al otro.

| Orden | Martin | Fernando |
| --- | --- | --- |
| 1 | M1. Turno de caja y corte | F1. Empleados |
| 2 | M2. Ventas | F2. Categorías y productos |
| 3 | M3. Encargos | F3. Insumos y movimientos |
| 4 | M4. Reportes de caja | F4. Producción |
| 5 |  | F5. Conteo de cierre |
| 6 |  | F6. Reportes de administración |

- **Orden obligatorio:** turno, ventas y encargos debían hacerse en ese orden, e insumos antes que producción.

### 3. Cierre

El cierre se planeó para hacerse entre los dos desarrolladores:

1. Prueba completa y correcciones.
2. Capturas que falten.
3. Unir los dos Word, numerar figuras y escribir conclusiones.
4. Revisión final contra la rúbrica y PDF.
5. Limpiar las bases de datos para presentar.

## Qué debe cumplir cada módulo

- Cumple sus casos de uso en computadora y en tablet o celular.
- Valida los datos en la pantalla y en el servidor, y muestra un mensaje claro si algo falla.
- El servidor revisa el rol. No basta con esconder el botón.
- Las consultas usan parámetros, nunca texto pegado.
- Si guarda en varias tablas, se guarda todo o no se guarda nada.
- El empleado que se registra es el de la sesión; no lo manda la pantalla.
- El botón de guardar se bloquea mientras procesa, para no duplicar registros.
- Está en `main`, con su entrada en la bitácora.
- Tiene capturas en `docs/capturas` para el documento.

## Objetivos específicos

1. Diseñar la base de datos del sistema a partir de los requerimientos del negocio, pasando por el modelo conceptual, el modelo relacional y el modelo físico en Oracle.
2. Registrar cada venta de mostrador desde una pantalla táctil o una computadora, con sus productos, cantidades, precios, total y el empleado que la cobró.
3. Controlar el efectivo por turno de caja, comparando el dinero contado contra el esperado y registrando la diferencia a nombre del cajero.
4. Registrar la producción de pan junto con los insumos consumidos y mantener la existencia de cada insumo con su historial de compras y ajustes.
5. Cotejar diariamente, por producto, el pan producido contra el vendido y el contado al cierre, para detectar faltantes y medir el pan sobrante.
6. Registrar encargos de productos del catálogo, autorizados por el administrador y cobrados completos al momento de pedirlos.
7. Registrar qué empleado cobra o cancela cada venta, y quién autoriza, entrega o cancela cada encargo.
8. Generar comprobantes para el cliente y reportes imprimibles para el administrador.

## Detalle de los módulos

Cada ficha dice qué debe tener el módulo y cómo se comprueba. Las reglas completas (RN) están en [base.md](base.md).

### Martin

<details>
<summary><strong>M0. Esqueleto, base de datos e inicio de sesión</strong></summary>

**Casos de uso:** CU-01 · **Objetivo específico:** 1

**Debe tener**

- Los 5 scripts SQL revisados y ejecutados en las dos computadoras.
- Servidor conectado a Oracle, login, cierre de sesión y permisos por rol.
- Menú según el rol y una página vacía por módulo, ya conectada.
- Componentes compartidos: botón, campo, tabla, ventana, mensaje, hoja imprimible y autorización de administrador (usuario y contraseña), que usan ventas y encargos.
- README para instalar todo en Windows.

**Se comprueba con**

- `04_pruebas.sql` marca OK en todos los casos.
- Los tres roles entran y ven solo su menú.
- Una contraseña incorrecta muestra un mensaje sin decir cuál dato falló.
- Un cajero que pide una ruta de administrador recibe un rechazo del servidor.
- La app abre desde la tablet o el celular en la misma red.

</details>

<details>
<summary><strong>M1. Turno de caja y corte</strong></summary>

**Casos de uso:** CU-04, CU-10 · **Reglas:** RN-01 a RN-05 · **Objetivo específico:** 3

**Debe tener**

- Abrir turno con fondo inicial.
- Ver el turno abierto: quién lo abrió, desde cuándo y cuánto lleva vendido.
- Cerrar con el fondo final y mostrar el corte imprimible: esperado, contado y diferencia.
- Cierre de un turno ajeno, solo para el administrador.

**Validaciones:** fondos obligatorios, numéricos, de 0 en adelante y con máximo 2 decimales.

**Se comprueba con**

- Abrir con \$500, vender \$100 y cerrar con \$590 da esperado \$600 y diferencia −\$10.
- Abrir un segundo turno se rechaza.
- Un cajero no puede cerrar el turno de otro; un administrador sí, y la diferencia queda a nombre del cajero que lo abrió.
- Un turno cerrado ya no se puede modificar.
- Un fondo vacío, negativo o con letras muestra un mensaje.

</details>

<details>
<summary><strong>M2. Ventas de mostrador</strong></summary>

**Casos de uso:** CU-05, CU-06 · **Reglas:** RN-02, RN-06 a RN-09, RN-22 · **Objetivos específicos:** 2, 7 y 8 · **Necesita antes:** M1

**Debe tener**

- Productos por categoría en botones táctiles y carrito para agregar, quitar y cambiar cantidades.
- Total, dinero recibido y cambio.
- Ticket imprimible al cobrar.
- Lista de ventas del turno, con cancelación autorizada por un administrador.

**Validaciones:** mínimo un producto, cantidades enteras mayores que 0 y dinero recibido igual o mayor que el total. El precio lo lee el servidor de PRODUCTO.

**Se comprueba con**

- Una venta común se hace en 5 toques o menos y el ticket sale en menos de 2 segundos.
- Sin turno abierto no se puede vender.
- Carrito vacío o pago menor que el total se rechazan.
- Si después cambia el precio del producto, la venta anterior no cambia.
- Cancelar pide administrador, guarda quién canceló y la venta deja de contar en el corte.
- No se cancela una venta de un turno cerrado ni una que paga un encargo.
- Vender más piezas de las producidas no se bloquea.

</details>

<details>
<summary><strong>M3. Encargos</strong></summary>

**Casos de uso:** CU-07, CU-08, CU-09, CU-15 · **Reglas:** RN-02, RN-17 a RN-20 · **Objetivos específicos:** 6, 7 y 8 · **Necesita antes:** M2, porque reutiliza el carrito y el cobro

**Debe tener**

- Registro con cliente, teléfono, fecha de entrega y productos, autorizado por un administrador y cobrado completo.
- Comprobante imprimible con folio.
- Lista de pendientes por fecha de entrega, también visible para el panadero.
- Búsqueda por folio o nombre, entrega y cancelación.

**Validaciones:** nombre obligatorio, teléfono de 10 dígitos, fecha de entrega que no haya pasado, mínimo un producto y credenciales válidas de un administrador.

**Se comprueba con**

- Al registrar se crean juntos la venta y el encargo; si algo falla, no se guarda ninguno.
- Las credenciales de un cajero no sirven para autorizar.
- Entregar guarda quién entregó, y un encargo entregado ya no se cancela.
- Cancelar con el turno abierto cancela también la venta.
- Cancelar con el turno cerrado no cambia la venta ni el corte.

</details>

<details>
<summary><strong>M4. Reportes de caja</strong></summary>

**Casos de uso:** CU-16 · **Objetivo específico:** 8 · **Necesita antes:** M1

**Debe tener**

- Corte de caja por turno, cancelaciones y encargos pendientes, cada uno desde su vista de Oracle.
- Filtro por día o periodo en corte y cancelaciones.
- Marca visible en los cortes con diferencia y vista imprimible en los tres.

**Validaciones:** la fecha inicial no puede ser mayor que la final. Si no hay datos, se muestra un mensaje en lugar de una tabla vacía.

**Se comprueba con**

- Los datos de prueba dan los resultados esperados de [base.md](base.md): turno 1 con diferencia −\$10.00 y turno 2 con \$0.00.
- Cancelaciones muestra la venta 4 y el encargo 3; pendientes muestra el encargo 2.
- Solo el administrador entra.

</details>

### Fernando

<details>
<summary><strong>F1. Empleados</strong></summary>

**Casos de uso:** CU-02 · **Reglas:** RN-21 · **Objetivo específico:** 7

**Debe tener**

- Lista, alta, edición y eliminación de empleados. Es el ejemplo de CRUD completo para el documento.
- Cambio de contraseña. Al editar, si se deja vacía, se conserva la anterior.

**Validaciones:** nombre, apellido paterno, rol, usuario y contraseña obligatorios al crear; usuario en minúsculas y sin repetir; teléfono opcional de 10 dígitos.

**Se comprueba con**

- Un empleado nuevo puede iniciar sesión con su rol.
- Un usuario repetido muestra un mensaje claro.
- En la base de datos se ve el hash, no la contraseña, y la lista nunca la muestra.
- Un empleado con operaciones no se elimina y se explica por qué; uno sin operaciones sí.
- Solo el administrador entra.

</details>

<details>
<summary><strong>F2. Categorías y productos</strong></summary>

**Casos de uso:** CU-03 · **Reglas:** RN-07, RN-21 · **Objetivo específico:** 2

**Debe tener**

- Lista, alta, edición y eliminación de categorías y de productos.
- Productos filtrados por categoría.

**Validaciones:** nombre obligatorio y sin repetir, categoría obligatoria, y precio numérico, de 0 en adelante y con máximo 2 decimales.

**Se comprueba con**

- Un producto nuevo aparece en la pantalla de cobro.
- Cambiar un precio afecta las ventas nuevas, no las anteriores.
- No se elimina una categoría con productos ni un producto ya vendido, y se explica por qué.
- Nombre repetido o precio negativo muestran un mensaje.

</details>

<details>
<summary><strong>F3. Insumos y movimientos</strong></summary>

**Casos de uso:** CU-11, CU-12 · **Reglas:** RN-12 a RN-14, RN-21 · **Objetivo específico:** 4

**Debe tener**

- Lista de insumos con su existencia, alta, edición y eliminación.
- Registro de compras y ajustes, e historial por insumo.
- La existencia no se edita a mano: solo cambia con movimientos y producción.

**Validaciones:** nombre sin repetir, unidad de la lista (kg, g, l, ml, pz), cantidad mayor que 0 con máximo 3 decimales y motivo obligatorio en los ajustes.

**Se comprueba con**

- Una compra de 5 kg sube la existencia 5 kg; un ajuste de 1 kg la baja 1 kg.
- Un ajuste sin motivo se rechaza.
- Un ajuste mayor que la existencia se rechaza y la existencia no cambia.
- El historial muestra fecha, tipo, cantidad, motivo y quién capturó.

</details>

<details>
<summary><strong>F4. Producción</strong></summary>

**Casos de uso:** CU-13 · **Reglas:** RN-10 a RN-12, RN-15 · **Objetivo específico:** 4 · **Necesita antes:** F3

**Debe tener**

- Registro con producto, piezas e insumos usados, pensado para pocos toques.
- Opción de ligarlo a un encargo pendiente. Se prueba con el encargo 2 de los datos de prueba.
- Lista de producciones del día.

**Validaciones:** producto obligatorio, piezas enteras mayores que 0, mínimo un insumo, sin repetir insumos y cantidades mayores que 0.

**Se comprueba con**

- Al guardar se descuentan todos los insumos.
- Si un solo insumo no alcanza, no se guarda nada ni se descuenta ninguno, y el mensaje dice cuál faltó.
- Una producción para un encargo no cuenta en el cotejo de mostrador.
- Entran el panadero y el administrador; el cajero no.

</details>

<details>
<summary><strong>F5. Conteo de cierre</strong></summary>

**Casos de uso:** CU-14 · **Reglas:** RN-16 · **Objetivo específico:** 5

**Debe tener**

- Todos los productos en una sola pantalla, con 0 y botones para sumar y restar.
- Guardado de todos juntos y consulta del conteo ya hecho.

**Validaciones:** cantidades enteras de 0 en adelante.

**Se comprueba con**

- Se guarda un registro por cada producto, incluidos los que quedaron en 0.
- Un segundo conteo el mismo día se rechaza.
- Si falla un producto, no se guarda ninguno.
- Entran el panadero y el administrador; el cajero no.

</details>

<details>
<summary><strong>F6. Reportes de administración</strong></summary>

**Casos de uso:** CU-16 · **Objetivos específicos:** 5 y 8 · **Necesita antes:** solo los datos de prueba

**Debe tener**

- Ventas por periodo, productos más vendidos, cotejo de pan e inventario de insumos, cada uno desde su vista de Oracle.
- Filtro por día o periodo y vista imprimible.
- Ventas separadas en mostrador y encargos, y marca visible en el cotejo cuando falta pan.

**Validaciones:** la fecha inicial no puede ser mayor que la final. Si no hay datos, se muestra un mensaje.

**Se comprueba con**

- Ventas: 5 oct \$1,110.00 y 6 oct \$1,000.00.
- Productos: Bolillo 150, Concha 115 y Pastel tres leches 1.
- Cotejo: el 5 oct faltan 2 piezas; el 6 oct la diferencia es 0.
- Inventario: todos cuadran y la harina queda en 22.600 kg.
- Solo el administrador entra.

</details>

## Prueba completa

Se planeó hacerla entre los dos desarrolladores, en una tablet o celular y con los datos recién cargados, simulando un día de trabajo:

- El administrador da de alta un producto y registra una compra de insumos.
- El panadero registra una producción para mostrador.
- El cajero abre turno y hace tres ventas.
- El administrador cancela una venta.
- El cajero registra dos encargos autorizados; uno se entrega y el otro se cancela con el turno abierto.
- El panadero hace el conteo de cierre.
- El cajero cierra el turno con una diferencia de \$10.
- El administrador revisa los 7 reportes, y los números coinciden con lo que se hizo a mano en una hoja.
- Se repite un caso de error por módulo y todos muestran su mensaje.

Se acordó que, si algo fallaba, lo corregiría el dueño del módulo en una rama `fix/nombre`.
