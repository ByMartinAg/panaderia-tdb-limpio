# Panadería TDB: base de trabajo

## 1. Alcance

El sistema es un punto de venta para **una sola panadería con una sola caja**. Cubre la operación diaria de mostrador, obrador e inventario de insumos; no es un sistema administrativo o contable completo.

### Lo que el sistema SÍ hace

| Área | Funciones incluidas |
| --- | --- |
| Acceso | Inicio de sesión con usuario y contraseña; tres roles: administrador, cajero y panadero |
| Catálogo | Alta, edición y eliminación de categorías y productos con su precio |
| Caja | Apertura de turno con fondo inicial, cobro en efectivo, cierre con fondo final y cálculo de diferencia |
| Ventas | Venta con productos y cantidades; cancelación por un administrador |
| Encargos | Pedidos pagados con una venta, autorizados por el administrador y entregados en mostrador |
| Producción | Registro de piezas producidas por producto, panadero e insumos usados |
| Insumos | Alta de insumos, compras y ajustes, existencia actualizada |
| Cierre de pan | Conteo diario del sobrante por producto |
| Salidas | Ticket de venta, comprobante de encargo y 7 reportes imprimibles (sección 8) |

### Lo que el sistema NO hace

| Fuera de alcance | Motivo |
| --- | --- |
| Pago con tarjeta o transferencia | El modelo conceptual solo considera el cobro en efectivo |
| Venta a precio de remate y productos personalizados | No están en el modelo conceptual |
| Donación y desperdicio por separado | El conteo de cierre guarda solo el sobrante de cada producto |
| Facturación electrónica (CFDI) | Requiere certificados del SAT y un proveedor de timbrado |
| Registro de clientes de mostrador | Solo se guardan nombre y teléfono en los encargos |
| Entrega a domicilio | Los encargos se recogen en mostrador |
| Recetas y descuento automático de insumos | El panadero captura a mano lo que usó en cada producción |
| Varias cajas o sucursales | Solo existe un turno abierto a la vez |
| Nómina, proveedores, contabilidad y costos de producción | Fuera del problema planteado |
| Impresora térmica real | La impresión se simula con una vista imprimible del navegador |
| Notificaciones por correo, SMS o WhatsApp | Los cortes se consultan en el panel del administrador |
| Funcionamiento sin conexión al servidor | Los dispositivos necesitan acceso a la red local donde corre el servidor |

## 2. Usuarios y objetivo con cada uno

El sistema tiene tres roles. El cliente no usa el sistema: solo recibe comprobantes.

| Rol | Quién es | Qué hace en el sistema | Objetivo con este usuario |
| --- | --- | --- | --- |
| **Administrador** | El dueño, que también es el encargado | Todo: catálogo, empleados, insumos y compras, autorizaciones, consulta de cortes y reportes. También puede cobrar y registrar producción | Que sepa en minutos cuánto se vendió, si la caja cuadra, cuánto pan sobró y si faltan insumos, sin estar presente todo el día |
| **Cajero** | Empleado del mostrador; normalmente uno por día | Abre y cierra su turno, cobra ventas y encargos, marca encargos entregados | Que cobre rápido desde una pantalla táctil, sin errores de cambio, y que su corte quede claro y a su nombre |
| **Panadero** | Empleado del obrador | Registra producción con sus insumos y el conteo de pan al cierre; consulta encargos pendientes | Que registre en pocos toques lo que horneó y usó, y sepa qué encargos preparar |
| Cliente | Persona que compra o encarga | No inicia sesión | Recibir su ticket o comprobante de encargo y recoger su pedido sin confusiones |

Un empleado tiene un solo rol. Los empleados con operaciones registradas no se borran, para conservar su historial (RN-21).

## 3. Necesidades del negocio

| Necesidad | Cómo la cubre el sistema |
| --- | --- |
| Saber cuánto se vende y de qué | Cada venta guarda sus productos con su cantidad y el total |
| Saber si la caja cuadra | Corte por turno: efectivo esperado contra fondo final, diferencia a nombre del cajero |
| Evitar ventas canceladas para quedarse con el dinero | Solo un administrador cancela; se guarda quién lo hizo y nada se borra |
| Saber si falta pan | Cotejo diario: producido − vendido contra el sobrante contado |
| Controlar insumos | Existencia con historial de compras, consumos por producción y ajustes con motivo |
| Reducir desperdicio | Registro diario del sobrante para decidir cuánto hornear |
| No perder encargos | Pago con una venta, autorización del administrador, comprobante y lista de pendientes por fecha |

## 4. Reglas de negocio

Estas reglas son obligatorias y se basan en el modelo conceptual; los requisitos funcionales y la base de datos deben cumplirlas.

### Caja y turnos

- **RN-01.** Solo puede haber un turno de caja abierto a la vez.
- **RN-02.** Nadie puede registrar ventas ni encargos sin un turno abierto.
- **RN-03.** Un turno pertenece al empleado que lo abre. Si hay relevo, el que sale cierra su turno y el que entra abre uno nuevo. Si el cajero se va sin cerrar, un administrador puede cerrar ese turno; la diferencia queda a nombre del cajero que lo abrió.
- **RN-04.** Al cerrar, el cajero captura el fondo final (efectivo contado). Efectivo esperado = fondo inicial + total de las ventas completadas del turno. Diferencia = fondo final − esperado.
- **RN-05.** Un turno cerrado no se modifica.

### Ventas

- **RN-06.** Cada venta guarda su turno, el empleado que la cobra, la fecha, el total, el estado y los productos que incluye con su cantidad y precio unitario. Se cobra en efectivo; el cambio se calcula en pantalla y no se guarda.
- **RN-07.** El total es la suma de cantidad × precio unitario. El precio unitario se copia del producto al momento de cobrar y se guarda en el detalle, así que la venta no cambia aunque el precio cambie después.
- **RN-08.** Una venta solo la cancela un empleado con rol de administrador, mientras su turno siga abierto. Se guarda quién la canceló. Una venta que paga un encargo no se cancela por separado: se cancela el encargo (RN-20).
- **RN-09.** Ninguna venta se borra. Las canceladas no cuentan en el efectivo esperado.
- **RN-22.** Vender más piezas de las registradas en producción no se bloquea; la diferencia aparece en el cotejo de pan del día.

### Producción e insumos

- **RN-10.** Cada producción registra el producto, el panadero que la hornea, la fecha, las piezas y los insumos que usa con su cantidad.
- **RN-11.** Registrar una producción descuenta de la existencia los insumos usados.
- **RN-12.** La existencia de un insumo no puede quedar negativa.
- **RN-13.** Las compras de insumos se registran como movimiento de tipo compra, con el empleado que lo captura, y aumentan la existencia.
- **RN-14.** Las pérdidas de insumo fuera de producción se registran como movimiento de tipo ajuste, con motivo obligatorio, y disminuyen la existencia.
- **RN-15.** Una producción hecha para un encargo queda ligada a ese encargo y no entra en el cotejo de pan de mostrador.

### Conteo de cierre

- **RN-16.** Al cierre del día, un empleado registra el sobrante de cada producto. La pantalla muestra todos los productos con 0 y se guardan todos juntos. Hay un solo conteo por producto y día.

### Encargos

- **RN-17.** Todo encargo se paga con una venta del turno abierto (relación 1:1) y lo autoriza un empleado con rol de administrador.
- **RN-18.** Estados del encargo: pendiente → entregado, guardando quién lo entregó. Solo un administrador lo cancela, y se guarda quién lo canceló.
- **RN-19.** El encargo guarda el nombre y teléfono del cliente y la fecha acordada de entrega. El teléfono lleva 10 dígitos y la fecha no puede haber pasado.
- **RN-20.** Si un encargo se cancela con el turno abierto, la venta que lo paga se cancela junto con él y no cuenta en el corte. Si se cancela después de cerrado el turno en que se cobró, la venta y el corte no cambian; un reembolso se hace fuera del sistema.

### Catálogo y empleados

- **RN-21.** Productos, insumos y empleados que ya tienen movimientos no se borran; las llaves foráneas lo impiden. Los que no tienen sí los puede eliminar un administrador. Lo mismo aplica a una categoría con productos.

## 5. Casos de uso del negocio

Son 16 casos de uso. Todos requieren haber iniciado sesión (CU-01), excepto el propio CU-01.

| ID | Caso de uso | Actor | Precondición | Resultado |
| --- | --- | --- | --- | --- |
| CU-01 | Iniciar sesión | Todos | Empleado registrado | Acceso a las pantallas de su rol |
| CU-02 | Gestionar empleados | Administrador | — | Empleado registrado o editado, con su rol |
| CU-03 | Gestionar categorías y productos | Administrador | — | Catálogo con nombre, precio y categoría |
| CU-04 | Abrir turno de caja | Cajero | Ningún turno abierto | Turno abierto con fondo inicial |
| CU-05 | Registrar venta de mostrador | Cajero | Turno abierto | Venta guardada y ticket generado |
| CU-06 | Cancelar venta | Administrador | Venta completada de un turno abierto, que no pague un encargo | Venta cancelada, con quién la canceló |
| CU-07 | Registrar encargo | Cajero + administrador que autoriza | Turno abierto | Encargo pagado, autorizado y pendiente |
| CU-08 | Entregar encargo | Cajero | Encargo pendiente | Encargo entregado, con quién lo entregó |
| CU-09 | Cancelar encargo | Administrador | Encargo pendiente | Encargo cancelado, con quién lo canceló; si el turno sigue abierto, también su venta |
| CU-10 | Cerrar turno y generar corte | Cajero | Turno abierto propio; un administrador puede cerrar cualquiera | Turno cerrado con fondo final y diferencia |
| CU-11 | Gestionar insumos | Administrador | — | Insumo registrado o editado |
| CU-12 | Registrar movimiento de insumo | Administrador | — | Existencia actualizada con historial |
| CU-13 | Registrar producción | Panadero o administrador | Existencia suficiente de insumos | Producción guardada e insumos descontados |
| CU-14 | Registrar conteo de cierre | Panadero o administrador | Sin conteo ese día | Sobrante del día registrado por producto |
| CU-15 | Consultar encargos pendientes | Panadero, cajero o administrador | — | Lista de encargos por fecha de entrega |
| CU-16 | Consultar e imprimir reportes | Administrador | — | Reporte en pantalla e imprimible |

## 6. Requisitos funcionales

Cada requisito indica qué debe hacer el sistema, sin decir cómo se programa.

| ID | El sistema debe… | Caso de uso |
| --- | --- | --- |
| RF-01 | Identificar al empleado con usuario y contraseña y mostrarle solo las funciones de su rol | CU-01 |
| RF-02 | Permitir al administrador registrar, editar y eliminar empleados (RN-21), asignando rol, usuario y contraseña | CU-02 |
| RF-03 | Permitir al administrador registrar, editar y eliminar categorías y productos con su precio (RN-21) | CU-03 |
| RF-04 | Abrir un turno con fondo inicial solo si no hay otro turno abierto | CU-04 |
| RF-05 | Bloquear ventas y encargos si no hay turno abierto | CU-05, CU-07 |
| RF-06 | Mostrar los productos agrupados por categoría en botones táctiles | CU-05 |
| RF-07 | Permitir agregar, quitar y cambiar cantidades antes de cobrar | CU-05 |
| RF-08 | Calcular el total y el cambio | CU-05, CU-07 |
| RF-09 | Guardar cada venta con fecha, turno, empleado que cobra, total, estado y productos con su cantidad y precio unitario | CU-05 |
| RF-10 | Generar el ticket de venta en vista imprimible | CU-05 |
| RF-11 | Cancelar una venta solo por un administrador y con su turno abierto, guardando quién la canceló | CU-06 |
| RF-12 | Registrar encargos con cliente, teléfono, fecha acordada y productos, autorizados por un administrador | CU-07 |
| RF-13 | Cobrar el encargo como venta del turno abierto y generar su comprobante imprimible | CU-07 |
| RF-14 | Buscar encargos por folio o nombre de cliente y marcarlos como entregados, guardando quién los entregó | CU-08 |
| RF-15 | Cancelar encargos pendientes solo por un administrador, guardando quién los canceló | CU-09 |
| RF-16 | Al cerrar turno, pedir el fondo final y calcular el efectivo esperado y la diferencia | CU-10 |
| RF-17 | Generar el corte de caja imprimible y marcarlo en el panel del administrador si la diferencia no es cero | CU-10 |
| RF-18 | Permitir al administrador registrar, editar y eliminar insumos con su unidad de medida (RN-21) | CU-11 |
| RF-19 | Registrar movimientos de insumo (compra o ajuste) con fecha, empleado que captura y motivo obligatorio en ajustes | CU-12 |
| RF-20 | Registrar producciones con producto, piezas, panadero, insumos usados y encargo opcional | CU-13 |
| RF-21 | Descontar los insumos al registrar una producción y rechazarla si alguna existencia quedaría negativa | CU-13 |
| RF-22 | Registrar un conteo de cierre por día con el sobrante de cada producto, mostrando todos con 0 | CU-14 |
| RF-23 | Listar encargos pendientes ordenados por fecha de entrega | CU-15 |
| RF-24 | Generar los 7 reportes de la sección 8 por día o periodo, en vista imprimible | CU-16 |

## 7. Requisitos no funcionales y tecnología

| ID | Tipo | Requisito |
| --- | --- | --- |
| RNF-01 | Usabilidad | La pantalla de cobro funciona con el dedo: botones de al menos 48 × 48 px y una venta común en 5 toques o menos |
| RNF-02 | Portabilidad | La aplicación es web responsiva y funciona en Chrome actual en computadora, tablet y celular, sin instalar nada |
| RNF-03 | Disponibilidad | Funciona en la red local de la panadería sin depender de internet |
| RNF-04 | Rendimiento | Guardar una venta y mostrar su ticket toma menos de 2 segundos en la red local |
| RNF-05 | Seguridad | La contraseña se guarda como hash; nunca en texto plano |
| RNF-06 | Seguridad | Cada rol solo accede a sus funciones, validado también en el servidor, no solo ocultando botones |
| RNF-07 | Seguridad | Las consultas usan sentencias preparadas para evitar inyección SQL |
| RNF-08 | Integridad | Una venta con su detalle, o una producción con su descuento de insumos, se guarda completa o no se guarda (transacción) |
| RNF-09 | Integridad | Montos con 2 decimales y cantidades de insumo con 3 decimales; no se usan tipos de punto flotante para dinero |
| RNF-10 | Trazabilidad | Ventas, turnos, producciones, movimientos de insumo y conteos guardan fecha, hora y empleado responsable, y no se borran |
| RNF-11 | Mantenibilidad | El código separa la presentación, la lógica y el acceso a datos, y cada tabla tiene su script SQL documentado |
| RNF-12 | Costo | Solo herramientas gratuitas |

### Tecnología

| Capa | Herramienta |
| --- | --- |
| Base de datos | Oracle AI Database 26ai Free |
| Interfaz (pantallas táctiles y de computadora) | React con Vite y Tailwind CSS |
| Servidor de aplicación (conecta la interfaz con Oracle) | Python con Flask y python-oracledb |
| Impresión de tickets y reportes | Vista imprimible del navegador |

La interfaz pide los datos al servidor por una API JSON, y solo el servidor se conecta a Oracle. Para usar el sistema, Flask también entrega la interfaz ya compilada, así que todo abre en una sola dirección de la red local. El nombre de la panadería se configura en el archivo `.env` y aparece en la pantalla, los tickets y los reportes. Las reglas críticas (turno único abierto, cancelaciones autorizadas, existencias no negativas, corte congelado) están dentro de Oracle como restricciones, triggers y procedimientos, así que se cumplen con cualquier lenguaje que se elija.

## 8. Salidas del sistema

El sistema genera 2 comprobantes para el cliente y 7 reportes para el administrador. Todos se muestran en pantalla y se imprimen desde el navegador.

### Comprobantes para el cliente

| Comprobante | Contenido |
| --- | --- |
| Ticket de venta | Folio, fecha, empleado que cobró, productos con cantidad y precio, total, monto recibido y cambio (estos dos solo se imprimen, no se guardan) |
| Comprobante de encargo | Folio, cliente y teléfono, productos con cantidad, total pagado y fecha acordada de entrega |

### Reportes para el administrador

| Reporte | Contenido | Pregunta que responde |
| --- | --- | --- |
| Corte de caja | Por turno: cajero, fondo inicial, total de ventas completadas, efectivo esperado, fondo final y diferencia; ventas canceladas y quién las canceló | ¿La caja cuadra y quién responde por la diferencia? |
| Ventas por día o periodo | Total vendido y número de ventas, separado en mostrador y encargos | ¿Cuánto se vendió? |
| Productos más vendidos | Ranking por piezas en el periodo | ¿Qué se vende más? |
| Cotejo de pan | Por día y producto: piezas producidas para mostrador, piezas vendidas, sobrante esperado, sobrante contado y diferencia | ¿Falta pan? |
| Inventario de insumos | Existencia actual; por periodo, compras, consumo en producción y ajustes | ¿Qué hay, qué se usó y qué falta? |
| Cancelaciones | Ventas y encargos cancelados, con quién los cobró y quién los canceló | ¿Alguien cancela demasiado? |
| Encargos pendientes | Encargos sin entregar ordenados por fecha de entrega | ¿Qué hay que preparar y entregar? |

### Cálculos del cotejo de pan

Para cada día y producto, sin contar la producción ligada a encargos:

- **Sobrante esperado** = piezas producidas para mostrador − piezas vendidas en mostrador (ventas completadas que no son el cobro de un encargo).
- **Diferencia** = sobrante esperado − sobrante contado en el conteo de cierre. Si es mayor que cero, falta pan.

Se excluyen tanto la producción como las ventas de encargos, porque esas piezas no pasan por el mostrador. El cotejo considera que el sobrante contado al cierre se retira del mostrador ese día; si se volviera a poner a la venta al día siguiente, esas piezas aparecerían como diferencia.

## 9. Glosario

Cada término tiene un solo significado en todo el proyecto.

| Término | Significado |
| --- | --- |
| Administrador | Rol del dueño, que también es el encargado. Tiene acceso a todo y es quien cancela y autoriza |
| Turno de caja | Periodo entre la apertura y el cierre de caja de un cajero. Solo hay uno abierto a la vez |
| Fondo inicial | Efectivo con el que abre la caja, para dar cambio |
| Fondo final | Efectivo contado al cerrar el turno |
| Corte de caja | Comparación entre el efectivo esperado y el fondo final de un turno |
| Diferencia | Fondo final − efectivo esperado. Negativa = faltante; positiva = sobrante de dinero |
| Venta | Cobro registrado en un turno. Incluye ventas de mostrador y cobros de encargos |
| Venta cancelada | Venta anulada por un administrador; se conserva y no cuenta en el corte |
| Detalle de venta | Productos que incluye una venta, con su cantidad y precio unitario |
| Producción | Registro de piezas horneadas de un producto y de los insumos usados |
| Insumo | Materia prima que se compra y se consume en la producción (harina, huevo, azúcar…) |
| Movimiento de insumo | Compra (entrada) o ajuste (salida con motivo) de un insumo |
| Sobrante | Piezas de pan que quedaron sin vender al cierre del día |
| Conteo de cierre | Registro diario del sobrante de cada producto, hecho por un empleado |
| Encargo | Pedido pagado con una venta que el cliente recoge en una fecha acordada |

## 10. Modelo de datos

El modelo de datos parte del **modelo conceptual del equipo** (entidad-relación de Chen) y se transforma en **12 tablas y 20 relaciones** en Oracle AI Database 26ai Free. El modelo relacional coincide con el conceptual: cada entidad es una tabla con sus mismos atributos, y solo se agregan las llaves foráneas y las dos tablas intermedias que exige la transformación.

### Modelo conceptual

El modelo conceptual tiene 10 entidades y 18 relaciones. En el diagrama, las cardinalidades con Empleado se leen desde la otra entidad (N:1): muchos turnos, ventas o encargos para un empleado.

| Entidad | Identificador | Atributos |
| --- | --- | --- |
| Categoría | id\_categoria | nombre |
| Producto | id\_producto | nombre, precio |
| Venta | id\_venta | total, fecha\_venta, estado |
| Turno\_caja | id\_turno | fecha\_apertura, fecha\_cierre, fondo\_inicial, fondo\_final |
| Encargo | id\_encargo | nombre\_cliente, teléfono, fecha\_encargo, estado |
| Empleado | id\_empleado | nombre (compuesto por ap\_paterno y ap\_materno), rol, teléfono, usuario, contraseña |
| Producción | id\_produccion | fecha, piezas |
| Insumo | id\_insumo | nombre, unidad, existencia |
| Movimiento\_insumo | id\_movimiento | tipo, cantidad, fecha, motivo |
| Conteo\_cierre | id\_conteo | fecha, sobrante |

| Relación | Entidades | Cardinalidad | En el modelo relacional |
| --- | --- | --- | --- |
| agrupa | Categoría – Producto | 1:N | `PRODUCTO.id_categoria` |
| incluye | Venta – Producto | M:N | Tabla DETALLE\_VENTA, con cantidad y precio\_unitario |
| registra | Turno\_caja – Venta | 1:N | `VENTA.id_turno` |
| paga | Venta – Encargo | 1:1 | `ENCARGO.id_venta` (única) |
| produce | Producto – Producción | 1:N | `PRODUCCION.id_producto` |
| para | Encargo – Producción | 1:N, opcional | `PRODUCCION.id_encargo` |
| usa | Insumo – Producción | M:N | Tabla PRODUCCION\_INSUMO, con cantidad |
| tiene | Insumo – Movimiento\_insumo | 1:N | `MOVIMIENTO_INSUMO.id_insumo` |
| abre | Empleado – Turno\_caja | 1:N | `TURNO_CAJA.id_empleado` |
| cobra | Empleado – Venta | 1:N | `VENTA.id_empleado_cobra` |
| cancela | Empleado – Venta | 1:N, opcional | `VENTA.id_empleado_cancela` |
| autoriza | Empleado – Encargo | 1:N | `ENCARGO.id_empleado_autoriza` |
| entrega | Empleado – Encargo | 1:N, opcional | `ENCARGO.id_empleado_entrega` |
| cancela | Empleado – Encargo | 1:N, opcional | `ENCARGO.id_empleado_cancela` |
| hornea | Empleado – Producción | 1:N | `PRODUCCION.id_empleado` |
| captura | Empleado – Movimiento\_insumo | 1:N | `MOVIMIENTO_INSUMO.id_empleado` |
| realiza | Empleado – Conteo\_cierre | 1:N | `CONTEO_CIERRE.id_empleado` |
| cuenta | Producto – Conteo\_cierre | 1:N | `CONTEO_CIERRE.id_producto` |

### Modelo relacional

El modelo relacional se obtuvo del conceptual con cuatro reglas:

1. Cada entidad es una tabla con sus atributos; su identificador es la llave primaria.
2. En cada relación 1:N, la llave primaria del lado uno pasa como llave foránea al lado muchos. Las relaciones repetidas con Empleado usan un nombre por papel: `id_empleado_cobra`, `id_empleado_cancela`, `id_empleado_autoriza`, `id_empleado_entrega`.
3. La relación 1:1 "paga" es la llave foránea `ENCARGO.id_venta`, marcada como única.
4. Las relaciones M:N "incluye" y "usa" son las tablas DETALLE\_VENTA y PRODUCCION\_INSUMO, con llave primaria compuesta y la cantidad como atributo propio. DETALLE\_VENTA también guarda el precio unitario.

El atributo compuesto `nombre` de Empleado se separa en `nombre`, `ap_paterno` y `ap_materno` (primera forma normal).

### Diccionario de datos (Oracle AI Database 26ai Free)

| Convención | Regla en Oracle |
| --- | --- |
| Textos | `VARCHAR2(n CHAR)`, para que n cuente caracteres y acentos o ñ no recorten el texto |
| Nombres | Tablas en MAYÚSCULAS y columnas en `snake_case`, sin acentos |
| Llave primaria | `NUMBER(10) GENERATED ALWAYS AS IDENTITY`, salvo las tablas intermedias, con llave compuesta |
| Llaves foráneas | Sin `ON DELETE`: Oracle impide borrar un registro que tiene hijos |
| Dinero | `NUMBER(10,2)` |
| Cantidades de insumo | `NUMBER(10,3)` |
| Piezas de pan | `NUMBER(6)` con `CHECK` de no negativo |
| Valores cerrados | `VARCHAR2(20 CHAR)` con `CHECK (columna IN (...))` |
| Fecha y hora | `DATE`, valor por defecto `SYSDATE` |

PK = llave primaria, FK = llave foránea, UQ = valor único; "Nulo: No" = `NOT NULL`.

<details>
<summary><strong>1. CATEGORIA</strong></summary>

| Atributo | Tipo | Nulo | Llave | Restricciones y descripción |
| --- | --- | --- | --- | --- |
| id\_categoria | NUMBER(10) IDENTITY | No | PK | Identificador |
| nombre | VARCHAR2(40 CHAR) | No | UQ | Por ejemplo: Pan dulce, Pan salado, Pasteles |

</details>

<details>
<summary><strong>2. PRODUCTO</strong></summary>

| Atributo | Tipo | Nulo | Llave | Restricciones y descripción |
| --- | --- | --- | --- | --- |
| id\_producto | NUMBER(10) IDENTITY | No | PK | Identificador |
| id\_categoria | NUMBER(10) | No | FK → CATEGORIA | Relación "agrupa" |
| nombre | VARCHAR2(60 CHAR) | No | UQ | Por ejemplo: Concha, Bolillo |
| precio | NUMBER(10,2) | No |  | `CHECK (precio >= 0)` |

</details>

<details>
<summary><strong>3. EMPLEADO</strong></summary>

| Atributo | Tipo | Nulo | Llave | Restricciones y descripción |
| --- | --- | --- | --- | --- |
| id\_empleado | NUMBER(10) IDENTITY | No | PK | Identificador |
| nombre | VARCHAR2(40 CHAR) | No |  | Nombre(s) |
| ap\_paterno | VARCHAR2(40 CHAR) | No |  | Apellido paterno |
| ap\_materno | VARCHAR2(40 CHAR) | Sí |  | Apellido materno |
| rol | VARCHAR2(20 CHAR) | No |  | `CHECK (rol IN ('administrador','cajero','panadero'))` |
| telefono | VARCHAR2(15 CHAR) | Sí |  | Texto, para conservar ceros iniciales |
| usuario | VARCHAR2(30 CHAR) | No | UQ | Nombre para iniciar sesión, en minúsculas |
| contrasena | VARCHAR2(255 CHAR) | No |  | Hash que genera la aplicación; nunca la contraseña en texto plano |

</details>

<details>
<summary><strong>4. TURNO\_CAJA</strong></summary>

| Atributo | Tipo | Nulo | Llave | Restricciones y descripción |
| --- | --- | --- | --- | --- |
| id\_turno | NUMBER(10) IDENTITY | No | PK | Identificador |
| id\_empleado | NUMBER(10) | No | FK → EMPLEADO | Relación "abre": cajero dueño del turno |
| fecha\_apertura | DATE | No |  | `DEFAULT SYSDATE` |
| fecha\_cierre | DATE | Sí |  | NULL = turno abierto |
| fondo\_inicial | NUMBER(10,2) | No |  | `CHECK (fondo_inicial >= 0)` |
| fondo\_final | NUMBER(10,2) | Sí |  | Efectivo contado al cerrar; `CHECK (fondo_final >= 0)` |

Restricciones de tabla: `CK_TURNO_CIERRE` exige que `fecha_cierre` y `fondo_final` estén ambos vacíos o ambos llenos; el índice único `UX_TURNO_ABIERTO` sobre `CASE WHEN fecha_cierre IS NULL THEN 1 END` permite un solo turno abierto (RN-01).

</details>

<details>
<summary><strong>5. VENTA</strong></summary>

| Atributo | Tipo | Nulo | Llave | Restricciones y descripción |
| --- | --- | --- | --- | --- |
| id\_venta | NUMBER(10) IDENTITY | No | PK | Folio del ticket |
| id\_turno | NUMBER(10) | No | FK → TURNO\_CAJA | Relación "registra" |
| id\_empleado\_cobra | NUMBER(10) | No | FK → EMPLEADO | Relación "cobra" |
| id\_empleado\_cancela | NUMBER(10) | Sí | FK → EMPLEADO | Relación "cancela"; debe ser administrador |
| fecha\_venta | DATE | No |  | `DEFAULT SYSDATE` |
| total | NUMBER(10,2) | No |  | `CHECK (total > 0)`; suma del detalle |
| estado | VARCHAR2(20 CHAR) | No |  | `DEFAULT 'completada'`; `CHECK (estado IN ('completada','cancelada'))` |

Restricción de tabla: `CK_VENTA_CANCELACION` exige `id_empleado_cancela` solo cuando `estado = 'cancelada'`.

</details>

<details>
<summary><strong>6. DETALLE\_VENTA</strong></summary>

Resuelve la relación M:N "incluye". La llave compuesta permite cada producto una vez por venta; si se llevan más piezas, aumenta la cantidad.

| Atributo | Tipo | Nulo | Llave | Restricciones y descripción |
| --- | --- | --- | --- | --- |
| id\_venta | NUMBER(10) | No | PK, FK → VENTA | Venta |
| id\_producto | NUMBER(10) | No | PK, FK → PRODUCTO | Producto |
| cantidad | NUMBER(6) | No |  | `CHECK (cantidad > 0)` |
| precio\_unitario | NUMBER(10,2) | No |  | `CHECK (precio_unitario >= 0)`; precio del producto al momento de vender |

</details>

<details>
<summary><strong>7. ENCARGO</strong></summary>

| Atributo | Tipo | Nulo | Llave | Restricciones y descripción |
| --- | --- | --- | --- | --- |
| id\_encargo | NUMBER(10) IDENTITY | No | PK | Folio del comprobante |
| id\_venta | NUMBER(10) | No | FK → VENTA, UQ | Relación 1:1 "paga" |
| id\_empleado\_autoriza | NUMBER(10) | No | FK → EMPLEADO | Relación "autoriza"; debe ser administrador |
| id\_empleado\_entrega | NUMBER(10) | Sí | FK → EMPLEADO | Relación "entrega" |
| id\_empleado\_cancela | NUMBER(10) | Sí | FK → EMPLEADO | Relación "cancela"; debe ser administrador |
| nombre\_cliente | VARCHAR2(80 CHAR) | No |  | Quien recoge |
| telefono | VARCHAR2(15 CHAR) | No |  | Teléfono del cliente |
| fecha\_encargo | DATE | No |  | Fecha y hora acordadas para la entrega |
| estado | VARCHAR2(20 CHAR) | No |  | `DEFAULT 'pendiente'`; `CHECK (estado IN ('pendiente','entregado','cancelado'))` |

Restricciones de tabla: `CK_ENCARGO_ENTREGA` exige `id_empleado_entrega` si el estado es entregado; `CK_ENCARGO_CANCELACION` exige `id_empleado_cancela` si el estado es cancelado.

</details>

<details>
<summary><strong>8. INSUMO</strong></summary>

| Atributo | Tipo | Nulo | Llave | Restricciones y descripción |
| --- | --- | --- | --- | --- |
| id\_insumo | NUMBER(10) IDENTITY | No | PK | Identificador |
| nombre | VARCHAR2(60 CHAR) | No | UQ | Por ejemplo: Harina de trigo |
| unidad | VARCHAR2(5 CHAR) | No |  | `CHECK (unidad IN ('kg','g','l','ml','pz'))` |
| existencia | NUMBER(10,3) | No |  | `DEFAULT 0`; `CHECK (existencia >= 0)` (RN-12) |

</details>

<details>
<summary><strong>9. MOVIMIENTO\_INSUMO</strong></summary>

| Atributo | Tipo | Nulo | Llave | Restricciones y descripción |
| --- | --- | --- | --- | --- |
| id\_movimiento | NUMBER(10) IDENTITY | No | PK | Identificador |
| id\_insumo | NUMBER(10) | No | FK → INSUMO | Relación "tiene" |
| id\_empleado | NUMBER(10) | No | FK → EMPLEADO | Relación "captura" |
| tipo | VARCHAR2(20 CHAR) | No |  | `CHECK (tipo IN ('compra','ajuste'))`; compra suma, ajuste resta |
| cantidad | NUMBER(10,3) | No |  | `CHECK (cantidad > 0)` |
| fecha | DATE | No |  | `DEFAULT SYSDATE` |
| motivo | VARCHAR2(200 CHAR) | Sí |  | `CHECK (tipo = 'compra' OR motivo IS NOT NULL)` |

</details>

<details>
<summary><strong>10. PRODUCCION</strong></summary>

| Atributo | Tipo | Nulo | Llave | Restricciones y descripción |
| --- | --- | --- | --- | --- |
| id\_produccion | NUMBER(10) IDENTITY | No | PK | Identificador |
| id\_producto | NUMBER(10) | No | FK → PRODUCTO | Relación "produce" |
| id\_encargo | NUMBER(10) | Sí | FK → ENCARGO | Relación "para"; NULL = pan de mostrador |
| id\_empleado | NUMBER(10) | No | FK → EMPLEADO | Relación "hornea" |
| fecha | DATE | No |  | `DEFAULT SYSDATE` |
| piezas | NUMBER(6) | No |  | `CHECK (piezas > 0)` |

</details>

<details>
<summary><strong>11. PRODUCCION\_INSUMO</strong></summary>

Resuelve la relación M:N "usa".

| Atributo | Tipo | Nulo | Llave | Restricciones y descripción |
| --- | --- | --- | --- | --- |
| id\_produccion | NUMBER(10) | No | PK, FK → PRODUCCION | Producción |
| id\_insumo | NUMBER(10) | No | PK, FK → INSUMO | Insumo |
| cantidad | NUMBER(10,3) | No |  | `CHECK (cantidad > 0)`, en la unidad del insumo |

</details>

<details>
<summary><strong>12. CONTEO\_CIERRE</strong></summary>

| Atributo | Tipo | Nulo | Llave | Restricciones y descripción |
| --- | --- | --- | --- | --- |
| id\_conteo | NUMBER(10) IDENTITY | No | PK | Identificador |
| id\_empleado | NUMBER(10) | No | FK → EMPLEADO | Relación "realiza" |
| id\_producto | NUMBER(10) | No | FK → PRODUCTO | Relación "cuenta": producto contado |
| fecha | DATE | No | UQ | Día del cierre; `CHECK (fecha = TRUNC(fecha))`; único junto con id\_producto: un conteo por producto y día |
| sobrante | NUMBER(6) | No |  | Piezas del producto que sobraron al cierre; `CHECK (sobrante >= 0)` |

</details>

### Valores calculables

Se guardan dos valores que también podrían calcularse, porque cada uno permite una restricción dentro de la base de datos:

| Valor | Cómo se calcula | Por qué se guarda |
| --- | --- | --- |
| `VENTA.total` | Σ (cantidad × precio\_unitario) del detalle | Se fija al cobrar y permite `CHECK (total > 0)` |
| `INSUMO.existencia` | Σ compras − Σ ajustes − Σ consumo en producción | Permite `CHECK (existencia >= 0)`; la actualizan triggers |

Se calculan en las consultas: efectivo esperado del turno (fondo\_inicial + Σ total de ventas completadas), diferencia del corte (fondo\_final − esperado), subtotales de línea y el cotejo diario de pan (sección 8). Con esto el modelo cumple la tercera forma normal, salvo esas dos desnormalizaciones controladas.

### Objetos adicionales de la base de datos

| Objeto | Tipo | Qué hace | Regla |
| --- | --- | --- | --- |
| UX\_TURNO\_ABIERTO | Índice único sobre expresión | Solo un turno con `fecha_cierre` NULL | RN-01 |
| ES\_ADMINISTRADOR | Función | TRUE si el empleado tiene rol administrador | Apoyo |
| TRG\_TURNO\_ACTUALIZAR | Trigger BEFORE UPDATE | Impide modificar un turno cerrado | RN-05 |
| TRG\_VENTA\_INSERTAR | Trigger BEFORE INSERT | Rechaza ventas si el turno no está abierto | RN-02 |
| TRG\_VENTA\_ACTUALIZAR | Trigger BEFORE UPDATE | Una venta solo cambia para cancelarse, con turno abierto y por un administrador. Rechaza la cancelación si la venta paga un encargo que no está cancelado | RN-08, RN-09 |
| TRG\_ENCARGO | Trigger BEFORE INSERT OR UPDATE | Exige que se pague con una venta completada del turno abierto y un administrador en autoriza y cancela; solo modifica encargos pendientes | RN-17, RN-18 |
| TRG\_MOVIMIENTO\_EXISTENCIA | Trigger AFTER INSERT | Suma compras y resta ajustes de la existencia | RN-13, RN-14 |
| TRG\_PRODUCCION\_INSUMO\_EXISTENCIA | Trigger AFTER INSERT | Descuenta los insumos usados | RN-11, RN-12 |
| CERRAR\_TURNO | Procedimiento | Guarda fecha de cierre y fondo final. Solo lo permite al empleado que abrió el turno o a un administrador | RN-03, RN-04, RN-05 |
| CANCELAR\_ENCARGO | Procedimiento | Cancela el encargo y después, si su turno sigue abierto, también la venta que lo paga, en la misma transacción | RN-18, RN-20 |

| Vista | Reporte |
| --- | --- |
| V\_CORTE\_CAJA | Corte de caja por turno |
| V\_VENTAS\_POR\_DIA | Ventas por día |
| V\_VENTAS\_POR\_PRODUCTO | Productos más vendidos |
| V\_COTEJO\_PAN | Cotejo diario de pan por producto |
| V\_INVENTARIO\_INSUMOS | Existencia guardada contra la calculada |
| V\_CANCELACIONES | Ventas y encargos cancelados y quién los canceló |
| V\_ENCARGOS\_PENDIENTES | Encargos sin entregar |

### Scripts SQL y orden de ejecución

La base de datos se crea con 5 scripts que se ejecutan en orden en SQL Developer (F5, ejecutar como script), conectados a la base conectable `FREEPDB1`.

| Orden | Script | Conectado como | Qué hace |
| --- | --- | --- | --- |
| 1 | `00_crear_usuario.sql` | SYSTEM | Crea el usuario PANADERIA. Se ejecuta una sola vez |
| 2 | `01_esquema.sql` | PANADERIA | Crea las 12 tablas con sus 20 llaves foráneas, restricciones, índices, la función, los 6 triggers y los 2 procedimientos. Borra lo anterior, así que se puede volver a ejecutar |
| 3 | `02_datos_prueba.sql` | PANADERIA | Carga catálogo, empleados, insumos y dos días de operación (5 y 6 de octubre de 2026) |
| 4 | `03_reportes.sql` | PANADERIA | Crea las 7 vistas de reportes con consultas de ejemplo |
| 5 | `04_pruebas.sql` | PANADERIA | Prueba la estructura, los reportes y las reglas; imprime OK o FALLO en cada caso y no deja cambios |

Antes de presentar, cada computadora se limpia ejecutando otra vez `01_esquema.sql`, `02_datos_prueba.sql` y `03_reportes.sql`.

Resultados esperados con los datos de prueba:

| Reporte | Resultado esperado |
| --- | --- |
| Corte de caja | Turno 1: esperado \$1,610.00, fondo final \$1,600.00, diferencia −\$10.00. Turno 2: esperado \$1,500.00, diferencia \$0.00 |
| Ventas por día | 5 oct: \$1,110.00 (encargos \$600.00). 6 oct: \$1,000.00 (mostrador \$480.00) |
| Productos más vendidos | Bolillo 150, Concha 115, Pastel tres leches 1 |
| Cotejo de pan | Sumando todos los productos, 5 oct: esperado 75, contado 73, faltan 2. 6 oct: diferencia 0 |
| Inventario de insumos | Todos cuadran; harina 22.600 kg |
| Cancelaciones | Venta 4 (cancelada en su turno) y encargo 3 (cancelado con el turno cerrado, el corte no cambia) |
| Encargos pendientes | Encargo 2: pastel tres leches para el 8 de octubre |
