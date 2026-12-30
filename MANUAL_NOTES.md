# Notas para el Manual de Usuario (a construir al finalizar el sistema)

Este archivo acumula explicaciones, aclaraciones y decisiones de producto
que deben quedar reflejadas en el manual de usuario final — módulo por
módulo, con el flujo completo. No es el manual en sí, es el material en
crudo para no perder estas explicaciones mientras el sistema sigue en
construcción.

---

## Módulo: Facturación y Cobros

### ¿Para qué sirve el Recibo de Cobro? (distinto de la Factura)

- **Factura** = "Esto es lo que me debes" (una obligación de pago).
- **Recibo de Cobro** = "Confirmo que ya me pagaste esto" (una prueba de pago).

Se usa sobre todo cuando el pago es parcial (ej. "50% anticipo, 50% al
finalizar", común en cotizaciones de eventos): cada abono que el cliente
transfiere genera su propio Recibo de Cobro — con fecha, monto, método y
el balance que queda pendiente en la factura — sin tener que reemitir ni
modificar la factura original.

Para qué le sirve al cliente en la práctica:
- Su propia contabilidad: muchas empresas necesitan un comprobante para
  registrar el gasto/pago en sus propios libros, no solo la factura del
  proveedor.
- Evitar disputas: si después hay duda de "¿ya pagué el anticipo o no?",
  el recibo con fecha y monto lo resuelve al instante.
- Reembolsos internos: si quien paga es un empleado de otra empresa con
  fondos corporativos, necesita el recibo para que se lo reembolsen.

Lo mismo aplica en espejo con el **Comprobante de Pago a Proveedor** — es
la prueba de que ya se le pagó a un proveedor, útil ante cualquier reclamo
de que no se pagó, o para control interno propio.

En resumen: factura y recibo casi siempre van juntos en un flujo de pagos
parciales — la factura no cambia, pero cada abono genera su propio recibo.

---


## Módulo: Facturas y Cotizaciones — Datos bancarios para el pago (2026-10-12)

- **Dónde se configura**: Bancos → cuenta → *Editar cuenta* → *Mostrar en
  facturas y cotizaciones* (solo cuentas de banco, nunca tarjetas). El
  *Número de cuenta* es el que verá el cliente. Titular y RNC salen de
  Configuración → Empresa (nombre legal); *Titular* solo si la cuenta está
  a otro nombre (entonces no se pone el RNC de la empresa).
- **Factura**: al crearla se ponen solas las cuentas marcadas en la moneda
  de la factura. Se cambian en la tarjeta *Datos bancarios para el pago*
  del detalle mientras no esté Pagada ni Cancelada.
- **Cotización**: opcional, vacía por defecto (útil para el anticipo).
- **Copia congelada**: el documento guarda los datos de la cuenta. Si se
  cambian en Bancos, el documento no cambia hasta pulsar *Actualizar datos*.
- **PDF**: recuadro *DATOS BANCARIOS PARA EL PAGO* debajo de los totales.
- Solo informativo: no afecta montos, impuestos, cobros ni reportes.


## Módulo: Facturas y Cotizaciones — Orden del detalle y PDF de varias páginas (2026-10-12)

- Arriba: pasos + **Siguiente paso** (qué hacer ahora). Debajo: franja de
  montos. Izquierda: lo de trabajo (Borrador: líneas; emitida: cobros y
  luego líneas). Derecha: tarjetas plegables con resumen de una línea.
- Factura pagada: *Datos bancarios → Cobrada en: …* (cuentas reales de
  los cobros); las cuentas del PDF en la ⓘ.
- Registrar cobro: al elegir la cuenta sale el saldo actual y cómo queda
  después del cobro (informativo; en pagos de gastos sí avisa si no alcanza).
- PDF: si las líneas no caben, sigue en otra página con el encabezado de
  la tabla repetido y *Página X de Y*; las líneas y los totales no se parten.


## Módulo: Cobros — Retenciones del cliente (2026-10-13)

- El cliente retiene (ISR/ITBIS) y paga el neto: Registrar cobro → *¿El
  cliente realizó retenciones? Sí* → filas por retención. Recibido en banco
  + Retenciones = Total aplicado. El banco sube solo con lo recibido.
- Factura en dólares: se escribe el monto del certificado en RD$ y se
  convierte con la tasa de la factura (editable). Se guardan ambos.
- Certificado después: cobro con recibido 0 + retención (sin cuenta, sin
  banco). *Agregar certificado* en la lista de cobros de la factura.
- Anular retención: permiso `payments.void` (ADMIN, FINANCE), motivo
  obligatorio, nunca se borra, no toca el banco, la factura recupera el saldo.
- **¿Para qué sirve anular?** Corregir una retención mal registrada sin
  borrar la historia (los cobros no se borran ni se editan, para que todo
  cuadre con el banco y la DGII):
  1. Monto equivocado (ej. 349.38 en vez de 300) → anular y registrar la
     correcta con un cobro de recibido 0.
  2. El cliente al final no retuvo y paga esa parte en dinero → anular; la
     factura vuelve a tener el saldo y se registra el cobro cuando pague.
  3. Tipo equivocado (ISR/ITBIS) o factura equivocada → anular y registrar
     bien.
  Queda tachada con quién, cuándo y el motivo, y en Auditoría (VOID).
- La pantalla de la factura dice *Aplicado* (dinero + retenciones); el estado
  sigue *Pagada*. El PDF de la factura no muestra nada del pago (sale igual
  al entregado); el detalle está en los recibos de cobro. Dashboard y rentabilidad cuentan solo dinero.
- Reporte *Retenciones de clientes* (Reportes → Cobros), con filtro *Solo
  sin certificado*.


## Módulo: Gastos — Comisiones comerciales (2026-10-14)

- Para pagar a quien consigue clientes o proyectos: categoría **Comisiones
  comerciales** + tipo *referido / captación*, *intermediación comercial* o
  *gestión de ventas* (clasificación fiscal COMISION). Registrar el gasto en
  el proyecto para que cuente en su costo y rentabilidad.
- Retenciones: las reglas de Comisión existentes (persona física
  registrada o informal), pendientes de revisar con el contador. Empresas:
  sin regla por ahora (aviso "Sin regla").
- No confundir con la comisión de la empresa en facturas/cotizaciones ni
  con Comisiones bancarias.

## General: errores al registrar dinero (2026-10-15)

- En cobros, pagos, gastos, transferencias y movimientos manuales, si el
  sistema no puede registrar algo sale una ventana roja *Revisa los datos*
  con el motivo; no se guarda nada hasta corregirlo.

## Módulo: Configuración → Usuarios

### MFA (autenticación de dos factores) — pendiente, opciones evaluadas

Supabase Auth soporta MFA nativo con dos métodos:
- **TOTP (app autenticadora — Google Authenticator, Authy, etc.)**:
  gratis, no depende de que llegue un SMS. **Recomendado como método
  principal.**
- **SMS/WhatsApp**: tiene costo por mensaje y depende del operador.

Cuando se construya, lo ideal es TOTP obligatorio para roles sensibles
(Administrador, Finanzas) y opcional para el resto, con SMS como
alternativa si el negocio lo pide.

### Crear usuarios: directo, sin invitación por correo

A diferencia de otros sistemas que mandan un correo de invitación, aquí el
administrador crea la cuenta directo desde Configuración → Usuarios, con
una contraseña temporal que él mismo define o genera — la cuenta queda
activa al instante, sin esperar a que el usuario confirme un correo. La
contraseña temporal se comparte con la persona por un canal seguro
(WhatsApp, en persona, etc.) y ella puede cambiarla después desde su
propia cuenta.

---

## Módulo: Cotizaciones y Facturas → Condiciones de pago

### ¿Con qué condición de pago sale una factura nueva?

Depende de cómo se crea la factura:

- **Factura creada desde cero** (sin proyecto de por medio, "Cliente
  directo"): el selector de Condición de pago sale en **"Sin
  especificar"** por defecto — el usuario elige cuál quiere. Si no elige
  ninguna, la factura funciona igual que antes de este módulo (el
  vencimiento se escribe a mano).
- **Factura creada desde un Proyecto que viene de una Cotización
  aprobada**: se coloca sola **la misma condición que tenía esa
  cotización** (la que se "congeló" cuando se creó la cotización, no una
  condición por defecto inventada). Ejemplo: si la cotización se hizo con
  "Crédito 30 días", la factura sale con esa misma condición ya
  seleccionada y el vencimiento ya calculado. **Se puede cambiar** en el
  mismo formulario si esa factura en particular necesita una condición
  distinta a la de la cotización original.

### ¿Cómo se calcula el vencimiento?

`Fecha de vencimiento = Fecha de emisión + Días de crédito de la condición
elegida`. Se recalcula solo si se cambia la fecha de emisión. Si no hay
ninguna condición de pago seleccionada, el vencimiento se sigue escribiendo
a mano, como siempre.

### ¿Los valores del catálogo cambian facturas/cotizaciones ya hechas?

No. Al elegir una condición de pago, sus valores (días de crédito, %
anticipo/saldo, forma de pago) quedan "congelados" en esa cotización o
factura específica — igual que ya pasa con la tasa de cambio. Si después
se edita o desactiva esa condición en el catálogo (Configuración →
Condiciones de pago), los documentos ya creados no se alteran.

---

<!-- Agregar aquí nuevas notas a medida que surjan, con su propio ## encabezado de módulo -->

---

## Módulo: Bancos — Tipo y Categoría de cada movimiento (2026-09-23)

Decisión del usuario: este esquema reemplaza la clasificación manual que
llevaba en Excel. Objetivo: poder analizar ingresos y egresos agrupados
por categoría.

- **Tipo y Categoría son independientes.** Tipo = Ingreso / Egreso /
  Transferencia (define si el dinero entra, sale o se mueve entre cuentas
  propias). Categoría = de dónde viene o en qué se usó.
- **Las categorías NO tienen tipo.** Una misma categoría puede usarse en
  ingresos y en egresos (ej. "Comisión" cobrada o pagada). Es una sola
  lista, la misma que usan los gastos (Configuración → Categorías).
- **Categoría automática según el origen**:
  - Cobro de factura → "Cobro de factura".
  - Pago a proveedor / gasto pagado → hereda la categoría del gasto
    (Catering, Sonido, Alquiler…), para que el reporte muestre en qué se
    usó el dinero. Si el gasto no tiene categoría: "Pago a suplidor" /
    "Otros gastos".
  - Transferencia con una tarjeta de crédito → "Pago de tarjeta de crédito";
    otra transferencia → "Transferencia entre cuentas".
- **"Sin categoría" se permite temporalmente** (casos excepcionales) para
  no bloquear una operación bancaria. Se muestra una alerta
  "⚠️ N movimientos sin categoría" en Bancos y en cada cuenta, con enlace
  para clasificarlos, y aparece como fila propia en el reporte.
- **Movimientos manuales**: se elige la categoría de un desplegable; si se
  deja "Sin categoría", la descripción es obligatoria. Campo "Referencia"
  opcional para número de cheque / transacción.
- **Transferencias**: las dos filas (salida y entrada) quedan enlazadas y
  cada una sabe cuál es la otra cuenta.
- **Reporte "Ingresos y egresos por categoría"** (Reportes → Bancos): las
  transferencias se excluyen por defecto porque son movimientos entre
  cuentas propias (no son ingreso ni gasto); hay una casilla para
  incluirlas cuando se quiera ver todo el movimiento bancario.
- Limitación conocida: movimientos manuales y transferencias se guardan
  con tasa 1; en cuentas en dólares el reporte no los convierte a pesos.

## General: fecha por defecto

Todos los formularios con fecha de la operación (factura, cotización,
gasto, cobro, pago, movimiento de banco, cuenta nueva) traen la fecha de
hoy en hora de República Dominicana. Antes se calculaba en UTC y después
de las 8:00 p. m. aparecía la fecha del día siguiente.

## General: listados

Todos los listados muestran tarjetas de resumen, filtros por estado con
su conteo, filtro por cliente donde aplica y paginación de 25 registros
(los filtros se conservan al cambiar de página).

## Módulo: Bancos — Transferencias, pago de tarjetas y monedas (2026-09-23)

- "Transferir o pagar tarjeta" mueve dinero desde la cuenta abierta hacia
  otra cuenta o tarjeta activa. La cuenta destino lista todas las demás
  cuentas activas (nunca la actual): si solo aparece una, es porque solo
  hay dos cuentas activas. Las tarjetas se crean en Bancos → Nueva cuenta
  o tarjeta (tipo Tarjeta de crédito).
- Pagar una tarjeta = transferir desde el banco a la tarjeta: el banco
  baja y la deuda de la tarjeta baja. No es ingreso ni gasto.
- Monedas distintas: se pide la tasa (pesos por 1 dólar). Sale el monto
  en la moneda de origen y entra el convertido en la de destino (ej.
  RD$5,950 a 59.50 → US$100). Cada fila guarda su tasa para los reportes.
  Una de las dos cuentas debe estar en la moneda base. Migración 060.
- Tarjetas con balance en dos monedas: se registran como dos tarjetas
  (una DOP y una USD), cada una con su deuda y límite.

## Módulo: Bancos — Conciliación

Conciliar = comparar cada movimiento del sistema contra el estado de
cuenta real del banco y marcar los confirmados (misma fecha y monto). No
cambia montos ni balances. Sirve para detectar cobros que no llegaron,
montos mal digitados, duplicados y cargos del banco sin registrar.
Proceso sugerido mensual: abrir el estado de cuenta, filtrar "Sin
conciliar", marcar lo que coincide, investigar lo que sobra en el
sistema y registrar como movimiento manual lo que falta. Al final el
balance del sistema debe igualar el saldo final del banco. Se puede
desmarcar. Permiso banks.reconcile.

## Módulo: Bancos — Cuentas en dólares y tipo de cuenta (2026-09-23)

- Se pueden crear cuentas en USD (Bancos → Nueva cuenta o tarjeta →
  Moneda USD). La moneda no se puede cambiar después de crear la cuenta.
- Tipo de cuenta: Ahorros o Corriente (solo cuentas bancarias; las
  tarjetas no lo usan). Es informativo: no cambia balances ni cálculos.
  Filtros por tipo y por moneda en la lista de Bancos. Las cuentas
  anteriores quedan "sin indicar" hasta editarlas. Migración 061.
- Movimientos manuales en cuentas que no están en pesos: se pide la tasa
  (pesos por 1 dólar) y se guarda en el movimiento, para que los reportes
  lo conviertan correctamente (antes se guardaban con tasa 1).

## Módulo: Facturas — Emitir vs. enviar (2026-09-23)

- Las facturas no tienen estado "Enviada". Borrador = se arma y corrige;
  "Emitir factura" = se oficializa (no se edita, corre el vencimiento,
  entra en Por cobrar y acepta cobros). Para mandarla al cliente: botón
  Compartir o PDF, después de emitir.
- Diferencia con cotizaciones: la cotización sí pasa por "Enviada" porque
  el cliente debe aceptarla; la factura ya es un cobro acordado.
- Botón "Marcar como enviada al cliente" (2026-09-27): en facturas ya
  emitidas (Emitida, Pago parcial, Pagada o Vencida). Guarda fecha, hora
  y usuario; el detalle muestra "Enviada al cliente el … por …" y la
  lista un sobre verde junto al número. Es solo una marca de control para
  la gestión de cobro: NO cambia el estado. "Quitar marca de enviada" la
  borra si fue un error. No aparece en borradores ni canceladas.

## Módulo: Cobros — Categoría del cobro (2026-09-27)

- El formulario "Registrar cobro" (detalle de la factura) tiene el campo
  Categoría, con "Cobro de factura" seleccionada por defecto.
- Para un cobro normal se deja así. Se cambia cuando el dinero debe
  clasificarse distinto: Anticipo de cliente, Servicios, Reembolso…
- Solo afecta la clasificación en Bancos y en el reporte "Ingresos y
  egresos por categoría". Monto, balance y estado de la factura no cambian.
- Después se puede cambiar en Bancos con el selector de la fila.
- Pagos a proveedores: sin campo propio; heredan la categoría del gasto
  (elegirla en el gasto antes de pagar, o cambiarla luego en Bancos).

## Módulo: Bancos — Reglas por tipo de cuenta (2026-09-27)

Solo hay tres tipos: Cuenta de ahorro, Cuenta corriente y Tarjeta de
crédito (no se maneja Caja/Efectivo). La validación la hace la base de
datos (trigger de la migración 063), así que aplica a cualquier pantalla:
transferencias, pagos a proveedor, gastos pagados al crearlos y
movimientos manuales. Las entradas de dinero nunca se bloquean.

- **Ahorro**: nunca queda en negativo. Salida mayor al saldo → se bloquea:
  "Fondos insuficientes. La cuenta de ahorro «X» tiene un saldo disponible
  de RD$10,000.00 y la operación requiere RD$15,000.00. Las cuentas de
  ahorro no permiten sobregiros." No se registra nada.
- **Corriente sin sobregiro** (por defecto): igual que ahorro.
- **Corriente con sobregiro autorizado** (Editar cuenta → Permitir
  sobregiro): aviso "Fondos insuficientes… generará un sobregiro de
  RD$5,000.00. ¿Desea continuar?" con Cancelar / Continuar. Solo con
  Continuar se registra; la cuenta queda en negativo ("En sobregiro") y la
  confirmación queda guardada en el movimiento.
- Cuentas viejas sin tipo: se tratan como corriente sin sobregiro hasta que
  se les asigne el tipo.
- En una transferencia, si la salida no pasa la validación no se registra
  ninguna de las dos partes.

### Tarjetas de crédito
- Se muestran Deuda, Saldo a favor y Disponible. Nunca "deuda negativa".
- Pago mayor que la deuda: la deuda llega a 0 y el excedente queda como
  saldo a favor. El formulario avisa antes: "La tarjeta no tiene
  suficiente deuda para aplicar el pago completo. El excedente de RD$X se
  registrará como saldo a favor."
- Pago a tarjeta sin deuda (pago anticipado): permitido, todo es saldo a
  favor. Ej.: pasar US$1,000 a la tarjeta en dólares → Saldo a favor
  US$1,000.
- Compras: consumen primero el saldo a favor; el excedente es deuda.
- Disponible = límite − deuda. Si el banco permite que el saldo a favor
  aumente el poder de compra, marcar en la tarjeta "El saldo a favor
  aumenta el crédito disponible por encima del límite": disponible =
  límite − deuda + saldo a favor. Por defecto apagado.
- Compra mayor al disponible → "Crédito insuficiente…". Sin límite
  configurado no se valida.

## Módulo: Proveedores — Categoría y Tipo de servicio (2026-09-27)

- Categoría del proveedor: de la lista de Configuración → Categorías.
- Tipo de servicio: catálogo en Configuración → Tipos de servicio; cada
  tipo pertenece a una categoría (Audiovisuales → Alquiler de sonido). En
  el formulario del proveedor solo aparecen los tipos de la categoría
  elegida.
- Si no existe: agregarlo en Configuración → Tipos de servicio (uno por
  uno o CSV con columnas categoria, tipo_servicio; si la categoría no
  existe, se crea).
- Los textos que ya tenían los proveedores se enlazaron con el catálogo
  (se crearon "Audio visuales", "Renta de Sonido", etc.).
- Nuevo gasto: al elegir el proveedor, la categoría se llena sola con la
  del proveedor (se puede cambiar). El pago en Bancos hereda esa categoría.
- Importación de proveedores por CSV: category / service_type se enlazan o
  se crean en los catálogos.

### Catálogo inicial para eventos (migración 065)
15 categorías de proveedores con 67 tipos de servicio listos para usar:
Audiovisuales (alquiler de sonido, pantallas LED, microfonía, DJ,
streaming…), Iluminación, Escenografía y montaje (tarimas, truss,
carpas…), Mobiliario y menaje, Decoración, Catering y alimentos (buffet,
bar, meseros…), Entretenimiento, Fotografía y video, Personal de eventos
(protocolo, seguridad, valet…), Transporte y combustible, Locales y
venues, Impresos y promocionales, Logística y servicios (plantas
eléctricas, baños portátiles, WiFi, permisos…) y Hospedaje y viajes. Se
editan o borran en Configuración. "Audio visuales" se unificó como
"Audiovisuales".

## General: pasos de avance en verde (2026-09-27)
En Facturas, Cotizaciones, Proyectos y Clientes, cada paso completado se
pinta en verde con ✓ (recuadro y círculo), el paso en curso en azul y los
pendientes en gris. El último paso (Pagada, Proyecto, Completado, Cliente)
queda en verde al alcanzarlo. Factura vencida: el paso en curso en rojo.

## Reportes: filtros de Ingresos y egresos por categoría (2026-09-27)
Además de fechas, cuenta y proyecto: Proyecto "Sin proyecto" (lo general de
la empresa), Tipo (solo ingresos / solo egresos), Origen (cobros de
clientes, pagos a proveedores, gastos sin proveedor, movimientos manuales,
transferencias), Cliente, Proveedor y Categoría (incluye "Sin categoría").
Elegir Origen "Transferencias" las incluye aunque la casilla esté apagada.

## Gastos: nuevo gasto desde un proyecto o proveedor (2026-09-27)
El botón "Nuevo gasto" dentro de un proyecto abre el formulario con el
proyecto elegido; al guardar o cancelar se vuelve al proyecto (pestaña
Gastos y proveedores). Desde un proveedor: proveedor elegido, categoría
sugerida y regreso al proveedor.

## General: montos en tarjetas de resumen (2026-09-27)
Los montos nunca se parten en dos líneas (antes el signo "-" quedaba
arriba). Si la tarjeta es angosta, el ícono pasa arriba y la letra se
ajusta al ancho.

## General: aviso de filtros sin resultados (2026-09-27)
Cuando un filtro no encuentra nada se muestra un aviso amarillo "No se
encontraron … con los filtros aplicados" con el botón "Limpiar filtros".
Aplica a Clientes, Proveedores, Cotizaciones, Proyectos, Facturas, Gastos,
Productos y servicios, Tareas, Bancos (lista y detalle de cuenta),
Auditoría y Reportes.

## General: volver al proyecto (2026-09-27)
Desde un proyecto, los enlaces a facturas, cotizaciones, gastos,
proveedores y al cliente, y los botones Nueva factura / Nuevo gasto,
llevan "← Volver al proyecto" (regresa a la pestaña donde estabas). La
factura creada desde el proyecto viene con el proyecto elegido y al
crearla conserva el "volver". Las pestañas de cliente/proveedor también
lo conservan.

## Bancos: detalle del movimiento más compacto (2026-09-27)
La columna Movimiento tiene ancho fijo: las descripciones largas bajan a
una segunda línea (máximo 2; el texto completo al pasar el mouse) en vez
de alargar la tabla hacia la derecha.

### Filtros después de un "sin resultados" (2026-09-27)
Con el aviso de "No se encontraron…" en pantalla, elegir otra opción en
cualquier filtro busca solo por esa opción (no arrastra los filtros que
dejaron la lista vacía); no hace falta pulsar Limpiar. Con resultados, los
filtros se siguen combinando. En el detalle de cuenta de Bancos, los
conteos de los botones consideran los demás filtros activos. En Reportes y
Auditoría (que tienen botón Aplicar/Filtrar) se cambian los campos y se
pulsa el botón.

## Bancos y Dashboard: dinero disponible (2026-09-28)
- Bancos (arriba): "Disponible en pesos" y "Disponible en dólares" = suma de
  las cuentas de ahorro y corrientes ACTIVAS de cada moneda. Dos totales
  separados: los dólares no se convierten ni se suman a los pesos.
  Desglose debajo: Ahorros · Corriente · (Sin tipo) · N cuentas.
- Tarjetas de crédito no cuentan como disponible (tienen "Deuda en
  tarjetas" y "Crédito disponible"). Una corriente en sobregiro resta.
- Dashboard: widgets nuevos "Disponible en bancos (pesos)" y "(dólares)",
  visibles al inicio para todos (se pueden ocultar en Personalizar).
- Filtro de tipo en Bancos: Todas / Ahorros / Corriente / Tarjetas de
  crédito (con conteos según la moneda elegida). Vista Tarjetas (hasta 4
  por fila, más compactas) o Lista (tabla, una fila por cuenta) para cuando
  haya muchas cuentas.

## Dashboard compacto con indicadores (2026-09-28)
- Dos zonas: franja de indicadores compactos arriba (hasta 5 por fila, con
  anillo de % o ícono y una línea de detalle) y paneles de gráficos/listas
  debajo en 3 columnas. Cada zona sigue el orden de Personalizar.
- Anillos: Ventas = cobrado este mes / facturado este mes; Gastos = gastos /
  ventas; Margen = utilidad / ventas; Por cobrar y Total vencido = vencido /
  por cobrar. Solo se usan datos que ya calculaba el Dashboard.
- Flujo financiero en área (cobros verde, pagos rojo) con totales de 6
  meses, neto y variación de cobros vs. mes anterior.
- Nuevo panel "Por cobrar según vencimiento" (barras: vencido, hoy, 7, 8–15
  y 16–30 días), visible por defecto al lado del gráfico.
- Tamaño en Personalizar: solo aplica a gráficos y listas (Grande = 2 de 3
  columnas). Mover cuadros sigue siendo desde Personalizar (se probó
  arrastrar en el propio Dashboard y se descartó).

## Ventanas al mover dinero y saldo disponible al pagar (2026-09-28)
- Fondos o crédito insuficiente (y "monto mayor a lo pendiente" en el pago
  de un gasto): ventana roja con el detalle y Cerrar, en lugar del texto
  rojo debajo del formulario. No se registra nada.
- Sobregiro autorizado: ventana amarilla Cancelar / Continuar (misma regla).
- Transferencia realizada y pago a proveedor registrado: ventana verde con
  monto y cuentas. Movimiento manual: aviso corto. El formulario queda en
  blanco después de cada operación (antes se quedaba el monto).
- Registrar pago de un gasto y Nuevo gasto: al elegir la cuenta aparece lo
  disponible (tarjeta: crédito disponible y deuda). En Registrar pago avisa
  si el monto no alcanza o si dejaría la cuenta en sobregiro. Solo
  informativo; la validación sigue en la base de datos.

## Categorías y tipos de servicio sin repetidos; guardar proveedor (2026-09-29)
- No hay lista aparte de "categorías de eventos": proveedores, gastos y
  Bancos usan la misma lista de Configuración → Categorías.
- Categorías: nombre único por empresa. Tipos de servicio: nombre único en
  toda la empresa (un tipo vive en una sola categoría). "Decoracion" =
  "Decoración" = " decoración " (mayúsculas, acentos y espacios no cuentan).
  Se valida en la pantalla, en la importación y en la base de datos
  (migración 066, índices únicos con `catalog_key(name)`).
- Importar tipos de servicio: columna opcional `descripcion_categoria` (para
  categorías nuevas); fila con tipo vacío = solo crea la categoría.
- Proveedor → Guardar cambios: aviso verde + "Guardado"; las listas de
  categoría/tipo ya no vuelven a la primera opción después de guardar.
- Crear categoría o tipo de servicio: aviso verde de confirmación.

## Catálogo completo cargado (2026-09-29)
- 81 categorías (eventos + administrativas y de dinero: TSS, capacitación,
  software, caja chica, aportes de capital, saldo inicial, ajustes
  bancarios, etc.) y 176 tipos de servicio, según el archivo del usuario.
- "Fotografia" se unió a "Fotografía y video"; "Incendio" (prueba) se borró
  y sus proveedores pasaron a Salud y emergencias / Prevención de incendios.

## Categorías y Tipos de servicio: páginas y buscador (2026-09-29)
- Ambas listas de 25 en 25 (Anterior/Siguiente), con buscador y contador.
  Tipos de servicio además filtra por categoría.

## Buscador en vivo (2026-09-29)
- Todos los buscadores (Clientes, Proveedores, Productos y servicios,
  Categorías y Tipos de servicio) filtran mientras escribes (sin Enter).
  Componente `LiveSearchInput`: usarlo en cualquier buscador nuevo.

## Entregas y acuses de recibo (2026-09-30)
- Comercial → Entregas y acuses (y cliente → pestaña Entregas). Registra lo
  entregado a un cliente (documentos, equipos, materiales, otros) y genera el
  acuse con el formato de Mindfreak (ACU-0001) para imprimir y firmar a mano.
- Flujo: Borrador → Pendiente de firma → Firmado (al adjuntar el acuse
  firmado, PDF o foto). Anulado conserva el historial. Editar mientras no
  esté firmado; Duplicar; Descartar borrador.
- Textos del modelo automáticos (párrafo de entrada, nota del pie según
  ejemplares); se pueden cambiar por acuse. Mínimo 8 filas en la tabla del
  PDF, total entregado = suma de cantidades.
- Permisos: deliveries.view (todos), deliveries.create (Admin, Gerente,
  Ventas, Operaciones), deliveries.cancel (Admin, Gerente).

## Encuesta de satisfacción del cliente (2026-09-30)
- Al hacer clic en Completado en el avance del proyecto se abre "Finalizar
  proyecto" con "¿Deseas enviar la encuesta de satisfacción al cliente?"
  (activada por defecto; se desmarca sola si ya hay una enviada/respondida).
- Destinatario: contacto del proyecto → contacto principal del cliente con
  correo → correo del cliente. Sin correo: queda Pendiente y se copia el
  enlace.
- Enviar por: Correo, WhatsApp o ambos (el correo no es obligatorio).
  WhatsApp abre el chat del cliente con el mensaje y el enlace (wa.me); al
  abrirlo la encuesta queda Enviada. Se puede reenviar por cualquier canal
  en cualquier orden, con el mismo enlace.
- Destinatario editable (nombre y correo) en Finalizar proyecto, Enviar
  encuesta y Reenviar (reenviar a otro correo usa el mismo enlace).
- Enlace público /encuesta/{token}: sin sesión, una sola respuesta, no
  expone IDs. Las preguntas se copian al crear la encuesta.
- Pestaña "Satisfacción del cliente" en el proyecto: estado, fechas,
  calificación general (promedio 1–5), NPS, recomendación, testimonio,
  comentarios y respuestas; Reenviar, Copiar enlace, Cancelar, Reabrir,
  Enviar otra.
- Configuración → Encuesta de satisfacción: preguntas (CRUD, orden,
  obligatoria, activa, indicador) y textos con {cliente} {proyecto}
  {empresa} {contacto}. Demora y recordatorios automáticos: guardados para
  una fase siguiente; hoy se envía al finalizar.
- Datos listos para reportes: project_surveys (overall_rating, nps_score,
  recommendation, testimonial_consent, responded_at) y
  project_survey_answers por pregunta.
- Permisos: surveys.view (todos), surveys.send (Admin, Gerente, Ventas,
  Operaciones), surveys.manage (Admin, Gerente).

## Dominio de producción y enlaces (2026-09-30)
- Dominio: https://business.mindfreakevents.com. Los enlaces que se envían
  (encuesta, invitaciones, recuperar contraseña) se arman con la variable
  APP_URL (lib/utils/app-url.ts); sin ella usan la dirección actual.
- Al desplegar: APP_URL en Cloudflare (Variables and Secrets), dominio
  propio en el Worker, Site URL + Redirect URLs en Supabase, hostname en
  Turnstile, SMTP_FROM del dominio. Detalle en README → "Dominio de
  producción y APP_URL" y en claude/checklist-produccion.md.

## Facturas vencidas (2026-10-01)
- "Vencida" no es un estado guardado: se calcula (Emitida o Pago parcial,
  con balance y fecha de vencimiento pasada). Se ve en la lista y su
  filtro, el detalle, la ficha del cliente y el reporte de Cuentas por
  cobrar. Regla única en features/invoices/overdue.ts.

## Estados de cotizaciones (2026-10-01)
- Expirada = calculada (Enviada o Negociando con validez vencida); se puede
  aprobar igual. Pasar a negociación permite editar después de enviada.
  "Vista" no se ofrece en filtros (no se registran aperturas).

## Explicación de los botones (2026-10-01)
- Al pasar el mouse por un botón de acción sale un globo con lo que hace.
  Los textos están todos en lib/ui/button-hints.ts (para agregar o cambiar
  una explicación, editar ese archivo con el texto exacto del botón).

## Tratamiento fiscal — fase 1 (2026-10-03)
- Configuración → Tipos de servicio: cada tipo lleva una Clasificación
  fiscal (Servicio técnico, profesional, venta de bienes, alquiler, comisión,
  seguridad, exento, otro, sin tratamiento). No guarda porcentajes: las
  reglas fiscales (fase 3) deciden las retenciones.
- Ícono ⓘ en campos con términos fiscales: textos en lib/ui/field-hints.ts.

## Tratamiento fiscal — fase 2 (2026-10-03)
- Proveedor → Información fiscal: tipo (física/jurídica/único dueño),
  condición (registrado/informal/RST), residencia, país, e-CF. El RNC/Cédula
  sugiere el tipo (9 = RNC → jurídica, 11 = Cédula → física), nunca la
  condición. Reglas en lib/fiscal/tax-id.ts.

## Tratamiento fiscal — fases 3 y 4 (2026-10-03)
- Configuración → Reglas fiscales (settings.manage). Motor único en
  features/fiscal/engine.ts (puro, con pruebas). Reglas iniciales = propuesta
  a revisar con el contador; NG 02-2026 inactiva hasta confirmar.
- Versionado: regla usada por gastos → al editar se crea versión nueva y se
  cierra la anterior el día antes.

## Tratamiento fiscal — fases 5 a 7 (2026-10-03)
- Gasto: Tipo de servicio (sugerido por el proveedor), comprobante y NCF;
  tarjeta "Tratamiento fiscal" en vivo. El cálculo SIEMPRE se repite en el
  servidor al guardar (features/fiscal/expense-fiscal.ts). Regla BLOCK no
  deja guardar; sin regla/datos → retención 0 y "Revisión fiscal".
- Se guarda el resultado en el gasto (snapshot): cambiar reglas no cambia
  gastos ya registrados. "Recalcular" solo pendiente y sin pagos.
- Saldo del gasto = neto (total − retenido). Pagos, banco y tarjeta mueven
  solo el neto. Gastos viejos: NOT_EVALUATED, neto = total.
- "Ajustar" retenciones: expenses.approve, motivo obligatorio, auditoría
  FISCAL_OVERRIDE. Editar o recalcular quita el ajuste.
- Tooltip: envuelve con span display:contents (no clona) para funcionar
  también con hijos que vienen de componentes de servidor.

## Listas con buscador (2026-10-03)
- `SearchSelect` para listas largas (categorías, tipos de servicio,
  proveedores). La categoría del proveedor se busca también por sus tipos de
  servicio (keywords). 57 de las 81 categorías no tienen tipos de servicio
  (son administrativas o aún sin tipos): un proveedor de esas categorías
  queda sin tipo y su gasto sale "Faltan datos" hasta elegir el tipo.

## Sugerencia de categoría por el nombre (2026-10-03)
- Proveedor nuevo: al escribir el nombre del negocio se aplica la categoría
  y tipo sugeridos (si no se eligió a mano). Diccionario de pistas en
  features/suppliers/suggest-classification.ts (HINTS): agregar ahí palabras
  nuevas; los tipos se nombran igual que en el catálogo.
- 44 tipos de servicio nuevos para categorías de proveedores (archivo de
  datos del 3-oct). Las categorías administrativas siguen sin tipos.

## Proveedores informales (2026-10-04)

- A un proveedor **informal** (persona física sin RNC/no registrada) la
  empresa le emite el **comprobante de compras B11** y le retiene el **100 %
  del ITBIS** y el **ISR** que corresponda al servicio (alquiler, honorarios,
  comisiones: 15 % desde el 1-jul-2026; servicios técnicos 15 % sobre el
  20 %). El sistema ya lo calcula solo; la tarjeta fiscal avisa que la regla
  está pendiente de revisar con el contador. Lo retenido se paga a la DGII:
  ISR en el IR-17 (día 10) e ITBIS en el IT-1 (día 20) del mes siguiente.
- Si el informal **no cobró ITBIS**, registrar el gasto con impuesto 0 %: solo
  se retiene el ISR. El alquiler de **vivienda** no lleva ITBIS.

## RST, factura electrónica y pagos al exterior (2026-10-04)

- **Proveedor RST**: se le retiene el 100 % del ITBIS que facture. El ISR
  queda en 0 hasta que el contador confirme.
- **Proveedor empresa con factura electrónica (e-CF)**: si el proveedor está
  marcado "Sí, emite e-CF" y el gasto es tipo **E31**, ya no se retiene el
  30 % del ITBIS (Norma 02-2026). Con B01 se sigue reteniendo.
- **Proveedor del extranjero**: se retiene ISR del 27 %. Si el tipo de
  servicio es digital (software, suscripciones, hosting, publicidad en
  Google/Meta), desde el 1-jul-2026 es 15 %. Lo retenido se reporta en el
  609 (día 15). Si la plataforma cobra el total con tarjeta, la retención la
  asume la empresa: confirmar con el contador cómo registrarlo. El ITBIS de
  servicios del exterior todavía no lo calcula el sistema.

## Monedas y tasas (2026-10-05)

- **Configuración → Monedas y tasas**: qué monedas usa la empresa (DOP y USD;
  se pueden agregar otras), la tasa de referencia de cada día escrita siempre
  como "1 USD = 58.80 DOP", de dónde sale (Banco Central/DGII, banco, manual
  u otra) y la tolerancia de redondeo (1.00 peso al inicio).
- Cada operación guardará la tasa que usó: cambiar o borrar una tasa no
  cambia nada ya registrado.
- **Regla del banco**: una cuenta solo se mueve en su moneda. Si pagas o
  cobras con una cuenta de otra moneda, el sistema pide cuánto se movió
  realmente en el banco (ver "Pago en moneda diferente" y "Cobro en moneda
  diferente").
- La moneda funcional (Organización) no se puede cambiar cuando ya hay
  documentos o movimientos.

## Pago en moneda diferente (2026-10-05)

- Si pagas un gasto en pesos desde una cuenta en dólares (o al revés), al
  elegir la cuenta aparece "Pago en moneda diferente": escribe cuánto
  debitó realmente el banco y, si hubo, la comisión. El gasto baja en su
  moneda; la cuenta baja solo lo que debitó el banco en su moneda; la
  comisión va aparte como "Comisiones bancarias".
- La tasa efectiva la calcula el sistema. La "diferencia informativa" es
  contra la tasa de referencia del día: positiva = salió más de lo esperado.
  No es una ganancia ni una pérdida contable. Diferencias hasta la
  tolerancia (RD$1.00) se guardan como redondeo.
- Si no hay tasa registrada para ese día, se escribe en el recuadro (o en
  Configuración → Monedas y tasas). Si se cambia la tasa sugerida, queda
  marcada como manual con quién la cambió.
- Los cobros de clientes en otra moneda: ver la sección siguiente.

## Cobro en moneda diferente (2026-10-05)

- Si un cliente paga una factura en dólares en tu cuenta en pesos (o al
  revés), al elegir la cuenta aparece "Cobro en moneda diferente": escribe
  cuánto entró realmente al banco y, si el banco cobró por recibirlo, la
  comisión. La factura baja en su moneda; la cuenta sube solo lo que entró
  en su moneda; la comisión va aparte como "Comisiones bancarias".
- Diferencia informativa: positiva = entró menos de lo esperado a la tasa
  de referencia; negativa = entró más. No es ganancia ni pérdida contable.
- En la factura, la columna "Entró al banco" muestra el monto en la moneda
  de la cuenta, la comisión, la tasa efectiva y la diferencia.
- El cobro siempre es del cliente de la factura (la base lo valida).
- Ayuda al pasar el mouse: Registrar cobro, Registrar pago, Crear gasto y
  todos los botones de Monedas y tasas (Guardar configuración, Agregar
  moneda, Guardar tasa, Activar/Desactivar, Borrar) explican qué hacen.

## Transferencias con lo que realmente entró y comisión (2026-10-06)

- Transferir entre cuentas de monedas distintas: escribe lo que sale de tu
  cuenta y **cuánto entró realmente** en la otra (su estado de cuenta). El
  sistema calcula la tasa efectiva. La tasa del día es opcional y solo
  sirve para comparar (diferencia informativa, no es ganancia ni pérdida).
- **Comisión del banco** al transferir (opcional): va aparte en la cuenta
  de origen, en "Comisiones bancarias", ligada a la transferencia. Lo
  transferido no cambia.
- **Comisión cobrada después**: Movimiento manual → tipo Gasto → "¿Comisión
  de una operación?" → elige el pago, cobro o transferencia de esa cuenta.
  Queda ligada (en Origen dice "Comisión de: …") y, si no eliges categoría,
  en Comisiones bancarias.
- Entre cuentas de la misma moneda, entra lo mismo que sale; si el banco
  cobró algo, va como comisión.

## Reporte por moneda y recibos con los dos montos (2026-10-06)

- **Reportes → Bancos → Pagos y cobros por moneda**: cada cobro y pago a
  proveedor con lo aplicado al documento (su moneda) y lo que se movió en
  el banco (moneda de la cuenta), comisión, tasas, redondeo o diferencia
  informativa y equivalente en pesos. Tarjetas por moneda de cuenta (entró,
  salió, comisiones) y total de diferencias. Filtro "Solo en moneda
  diferente". La diferencia informativa no es ganancia ni pérdida contable.
- **Recibos PDF** (cobro y pago a proveedor): muestran solo el monto en la
  moneda del documento. La conversión (cuenta, tasas, comisión, diferencia)
  es interna: se ve en el ERP y en el reporte, no en el recibo (ajuste del
  7-oct, prueba AM).
- Con esto queda completa la multimoneda operacional (V5, pasos 1–5).

## Ajustes a Monedas y tasas (2026-10-06, pruebas AL)

- Con "Otra fuente" sin nombre, el mensaje sale debajo del campo y explica
  qué escribir (ej. Infodolar). Ya no aparece el aviso del navegador.
- **Borrar moneda**: botón "Borrar" (con confirmación) junto a
  Activar/Desactivar. Solo borra si la moneda nunca se usó; si ya tiene
  cuentas, cotizaciones, facturas, gastos, cobros, pagos o movimientos,
  dice dónde se usó y sugiere desactivarla. Sus tasas de referencia se
  borran con ella. La moneda de la empresa no se puede borrar.
- **Cotización, factura y gasto**: la moneda viene por defecto en la de la
  empresa (DOP). Al elegir otra (ej. USD), la tasa se llena sola con la
  tasa del día de Monedas y tasas y se puede cambiar. Al editar un gasto
  que ya estaba en USD se conserva su tasa.

## Correcciones de la prueba AM (2026-10-07)

- **Pagos y cobros en la misma moneda** (pesos desde una cuenta en pesos)
  daban el error "record v_fx is not assigned yet". Corregido en la base
  (migración 080); no se había registrado ningún pago con error.
- **Recibos PDF**: ya no muestran tasas, comisión ni diferencia; solo el
  monto en la moneda de la factura o del gasto.
- **Tasa vacía**: ya no sale el aviso del navegador en inglés ("Please fill
  out this field"); el sistema explica qué falta en español.
- **Moneda del gasto**: ahora está arriba, justo antes de Subtotal (en Nuevo
  gasto y en Editar gasto). Al elegir otra moneda, la tasa del día se llena
  sola.
- **ITBIS y tratamiento fiscal**: no se duplican. El ITBIS de arriba es el
  impuesto que cobra el proveedor en su factura (forma el total); la tarjeta
  "Tratamiento fiscal" solo dice si a ese total se le retiene algo. "Sin
  retención" no quiere decir "sin ITBIS".
- **Pagar con tarjeta de crédito**: se hace al crear el gasto (método
  Tarjeta → elegir la tarjeta). En "Registrar pago" de un gasto ya creado
  solo salen cuentas de banco (regla de la base desde la migración 036).
- **Pagar después con tarjeta** (migración 081): un gasto pendiente se puede
  pagar más tarde con una tarjeta de crédito desde *Registrar pago* (lista
  "Cuenta o tarjeta", con las tarjetas aparte). El método queda en Tarjeta,
  la deuda de la tarjeta sube y se valida el crédito disponible. *Cómo se
  pagó* muestra el método y la cuenta de los pagos reales.
- **Elegir la cuenta (segunda ronda AM)**: método *Tarjeta* → solo tarjetas;
  otro método → solo cuentas de banco. El filtro *Moneda* (DOP · USD ·
  Todas) arranca en la moneda del documento. Un gasto creado con Tarjeta
  puede quedar pendiente (*Aún no*) y pagarse después. El método de pago va
  antes de *Tratamiento fiscal*. Si falta la tasa o el monto del banco sale
  la ventana roja *Falta un dato* y el campo queda en rojo.
  Si la tasa estaba vacía, después del error vuelve sola la tasa del día.
  Botón **↻ Usar tasa del día** junto a la tasa y **Cancelar** en Registrar pago / Registrar cobro.
- **Registrar pago / Registrar cobro ordenados (7-oct)**: 3 bloques numerados
  (1 Datos · 2 Cuenta · 3 Proveedor/Clasificación), filtro *Ver moneda*
  debajo de la cuenta y Cancelar / botón principal abajo a la derecha.
- **Manual del sistema (7-oct)**: buscador con resaltado y temas
  frecuentes, cuadrícula de módulos (se abre uno a la vez, con anterior /
  siguiente) y puntos largos con *Ver más*. Al agregar texto nuevo al
  manual basta con sumarlo a `SECTIONS`; el buscador lo encuentra solo.
- **Dashboard (7-oct)**: Ventas/Gastos/Margen del mes usan el total de las
  facturas (no canceladas) y de los gastos (no cancelados) con fecha del mes,
  convertidos a pesos con la tasa de cada documento; incluyen ITBIS. Los
  borradores de factura no cuentan como ventas (en ningún reporte). El anillo muestra como máximo
  ">999%".
- **10-oct**: tasa automática en Movimiento manual (cuentas en otra moneda);
  ⓘ junto a la cuenta en pagos/cobros/gastos; validación del navegador en
  español en toda la app (ventana "Falta un dato" + campo en rojo).
- **Listas (10-oct)**: 15 por página en todas; buscador en vivo en todas
  las listas principales; fechas de la más reciente a la más antigua
  (proyectos incluidos). Catálogos por nombre y tareas por fecha límite.
- **Listas (10-oct, 2.ª)**: 10 por página; clientes y tareas del más nuevo
  al más viejo; los catálogos de Configuración y las categorías de
  Productos y servicios se paginan cuando pasan de 10.
- **Búsquedas (10-oct)**: todas sin importar tildes ni mayúsculas. En
  cotizaciones y facturas, *Servicio* es un buscador agrupado por
  categoría.
- **Agregar línea (10-oct)**: en 3 partes (servicio + descripción;
  cantidad, precio, descuento, impuesto; vista previa del total). Impuesto
  predeterminado = ITBIS 18 %.
- **Hora de registro (11-oct)**: "Registrado … h" debajo de la fecha en
  banco, cobros y pagos. Las comisiones ligadas muestran fecha, hora y
  monto de la operación; la de una transferencia enlaza a su fila.

## Reportes paginados, Retenciones visibles y Roles compacto (2026-10-15, prueba BB paso 10)

- **"Sin certificado" cuenta toda retención activa sin número ni archivo.**
  Tener solo el *monto del certificado en RD$* no basta (caso INV-0027: ISR
  US$100 con cert. RD$5,880 pero sin número ni PDF → cuenta como sin
  certificado). Para quitarla de la lista: *Agregar certificado* con el
  número o el archivo.
- **Cobros y pagos**: columna *Recibido* (dinero, en la moneda de la
  factura; chip *Solo retención* si fue recibido 0) y columna *Retenciones*
  (chip *+ RD$…*). La retención rebaja la factura pero no entra al banco.
- **Reportes**: tablas de 10 en 10; los totales y tarjetas de arriba siempre
  cuentan todo el resultado del filtro, no solo la página.
- **Roles y permisos**: se trabaja un rol a la vez; cada módulo en una
  tarjeta con *Todo / Nada / n de m*. Se guarda al marcar. Administrador no
  se edita (siempre tiene todo) para no perder acceso a Configuración.
- (15-oct noche) **Roles: botón Guardar.** Marcar no guarda solo; los cambios
  quedan en amarillo hasta *Guardar cambios* (barra de abajo). Si sales con
  cambios pendientes, el navegador avisa.
- **Las tarjetas de los reportes siguen al filtro**: al filtrar cambian (es lo
  correcto); al cambiar de página no cambian.
- **Reportes con varias tablas**: bloques desplegables con cantidad y total.
- **Completar certificado**: así se llama el botón cuando la retención tiene el
  monto en RD$ pero falta el número o el archivo. Abre la misma ventana que
  *Agregar/Editar certificado*.

## Color y logo de cada banco (2026-10-15 noche)

- Se configura **una vez por banco** en Configuración → Catálogo de bancos →
  *Color y logo*, y aplica a todas sus cuentas y tarjetas (se enlazan por el
  nombre del banco de la cuenta). Banreservas, Popular, BHD y Promerica traen
  su logo; Banco Santa Cruz y los demás salen con iniciales hasta que se suba
  el logo. Cuentas con banco *Otro* se ven como antes (blancas).
- Es solo visual. El logo se guarda reducido (128 px) dentro de la base, no en
  un archivo público.

## Exportar reportes (2026-10-16)

- **Excel** para analizar (números y fechas reales, cada monto con su moneda);
  **PDF** para enviar o imprimir (empresa, filtros, fecha, quién lo generó,
  Página X de Y). Los dos llevan los filtros aplicados y todas las filas.
- Los totales en moneda base (RD$) están convertidos con la tasa guardada en
  cada documento; las filas van en la moneda de cada factura/gasto.
- Queda constancia en Auditoría de cada exportación (información sensible de
  la empresa: solo usuarios con permiso *Ver reportes*).
- Limitación: en el PDF, si una tabla ocupa varias páginas, el encabezado de
  columnas no se repite en las páginas siguientes.

## Refuerzo de seguridad (2026-10-16, prueba BD)

- **Desactivar usuario** = sin acceso real (base + bloqueo de inicio de sesión
  + cierre de sesión en la siguiente pantalla), aunque el equipo esté
  "recordado". Reactivar lo devuelve con su mismo rol. Protecciones: no
  desactivarse a sí mismo, no dejar la empresa sin Administrador activo.
- **2FA obligatoria para todos los usuarios** (decisión del 16-oct; se
  mantiene "recordar este equipo"). Un usuario nuevo, al entrar por primera
  vez, la activa en su perfil antes de usar el sistema. Si pierde el
  autenticador y usa un código de recuperación, la vuelve a activar (flujo ya
  existente).
- **Documentos emitidos fijos en la base**: ver lista de lo que sí se puede
  cambiar en la Ayuda. Correcciones: anulación / nota de crédito (desarrollo
  pendiente con el contador).
- Mantenimiento técnico: la limpieza Go-Live debe activar
  `mf.allow_locked_docs` para poder borrar documentos emitidos de prueba.

## Cambiar el cliente de un documento (2026-10-16, prueba BI)

- Como en cualquier ERP: solo en Borrador. Factura que viene de proyecto o
  cotización → no (descartar y crear de cero). Cotización en Negociación o más
  → no (ya se le envió a ese cliente). Emitida → nunca (se anula y se hace otra).
- Tras cambiar el cliente de una factura, revisar el tipo de NCF (crédito
  fiscal si tiene RNC, consumidor final si no).

## Contraseñas (2026-10-16)

- Regla: 10+ caracteres, mayúscula, minúscula, número y símbolo; nada común,
  sin series, sin nombre ni correo. Ejemplo válido: `Verde#Lago27x`.
- Pendiente en Supabase (recomendado, gratis): Authentication → Policies /
  Password security → mínimo 10 y exigir mayúscula, minúscula, número y
  símbolo, para que la regla también la aplique Supabase. "Leaked password
  protection" (HaveIBeenPwned) requiere plan Pro: queda en la fase 8.
- Captcha (Turnstile): en `localhost` se usan las claves de prueba de
  Cloudflare. Para producción, agregar el dominio real en Cloudflare →
  Turnstile → el widget → *Hostname management* (fase de dominio del checklist).

## Resumen para el manual: acceso y seguridad (16-oct, pruebas BD/BI/BJ/BK)

**Alta de un usuario nuevo (flujo completo)**
1. Administrador: *Configuración → Usuarios → Crear usuario* (correo + rol).
   Estado: *Invitación pendiente* (amarillo); *Reenviar* junto al correo.
2. La persona abre el correo → *Elige tu nueva contraseña* (regla segura con
   lista en vivo).
3. *Activa la verificación en dos pasos* (pantalla propia): Google o Microsoft
   Authenticator → *Mostrar código QR* → código de 6 dígitos → *Activar y
   entrar*. Sin esto no puede usar el sistema (obligatorio para todos).
4. Entra y ve solo lo de su rol. El estado pasa a *Activo*.

**Iniciar sesión**
- Contraseña + código del autenticador. *Recordar este equipo* evita el código
  por 90 días en ese navegador (en incógnito se borra al cerrar las ventanas).
- 3 fallos seguidos → captcha y aviso de intentos restantes; 5 → bloqueo de
  15 minutos (aunque luego escriba bien la contraseña). Alternativa:
  *¿Olvidaste tu contraseña?*.

**Lo que ve cada rol**
- Menú, botones *Nuevo…*, atajos e indicadores del Dashboard, Reportes y
  Comparaciones: solo lo que el rol permite. Entrar por dirección directa sin
  permiso → vuelve al inicio con el aviso *No tienes permiso*.
- Reportes: cada uno pide *Ver reportes* + el permiso de sus datos.
- Recomendación de configuración: *Ver reportes* solo para roles que manejan
  dinero (Administrador, Gerente, Finanzas).

**Desactivar / eliminar**
- Desactivar (ícono apagar) cierra el acceso al instante, incluso con sesión
  abierta o equipo recordado; reactivar lo devuelve. Nadie se desactiva a sí
  mismo ni al último Administrador.
- Eliminar (papelera, con código del autenticador) solo si nunca registró
  actividad.

**Documentos**
- Factura emitida y cotización fuera de Borrador/Negociación: fijas en la base.
- Cambiar el cliente: solo en Borrador (factura sin proyecto ni cotización).

**¿Esta factura o cotización ya es parte de un proyecto?** (18-oct)
- En las listas de Facturas y Cotizaciones, un icono de carpeta junto al número
  indica que es de un proyecto (pasa el mouse: dice cuál). En facturas, un
  icono de documento indica que viene de una cotización sin proyecto.
- Dentro de la factura: etiquetas *Del proyecto PROY-…* y *De la cotización
  COT-…*. Dentro de la cotización: *Ya es parte del proyecto PROY-… · nombre*.
- Para facturar un proyecto: Facturas → Nueva factura → marcar **Desde un
  proyecto** → elegir el proyecto (el cliente sale solo del proyecto) → Crear.
  También desde el proyecto, con el botón de nueva factura.

**Varias facturas por proyecto · Cotizado vs. facturado** (18-oct)
- Un proyecto admite todas las facturas necesarias (anticipo, balance,
  adicionales). Cada una empieza vacía: se ponen las líneas de esa parte.
- Pestaña *Ventas* del proyecto: aviso **Cotizado vs. facturado** (lo aprobado
  en cotizaciones *Aprobadas* contra facturas emitidas): azul = falta por
  facturar X; verde = todo facturado; rojo = se facturó de más; amarillo = los
  borradores se pasarían al emitirse. Sin cotización aprobada: no compara.
- Factura en Borrador de un proyecto: "con esta factura quedaría por
  facturar X" o aviso amarillo si se pasaría. Solo informa, no bloquea.

**Pasos de la factura y de la cotización** (18-oct)
- Arriba del detalle, *Avance de la factura* (Borrador → Emitida → Pago
  parcial → Pagada) y *Avance de la cotización* (Borrador → Enviada →
  Aprobada → Proyecto). Azul = donde está ahora; verde = ya cumplido; rojo =
  factura vencida.
- Cada paso tiene su ⓘ (arriba a la derecha), una línea corta y, al pasar el
  mouse, la explicación:
  Borrador = en preparación, se puede editar; Emitida = oficial y fija, por
  cobrar; Pago parcial / Pagada = cambian solos al registrar cobros. En la
  cotización el paso 2 dice si está enviada, vista o en negociación; Aprobada =
  líneas fijas, sigue «Convertir en proyecto»; Proyecto = el trabajo sigue en
  el proyecto.

**Recordatorios a clientes (BE, 18-oct)** — Configuración → Recordatorios
- Facturas abiertas: correo al cliente 3 días antes, el día que vence y 10
  días después (se agregan/quitan días, hasta 10). Encuestas sin responder:
  cada X días hasta N veces (Configuración → Encuesta).
- Destinatario: los contactos del cliente marcados **«Recibe recordatorios de
  cobro»** (ej. el contable; varios posibles) o, si no hay, el correo del
  cliente. WhatsApp: teléfono del contacto de cobros → del cliente → del
  contacto principal. Sin copia por correo. La factura muestra a quién van.
- Aplica a cualquier factura emitida con saldo (suelta, de cotización o de
  proyecto). **Sin fecha de vencimiento no hay recordatorios**: la factura en
  Borrador lo avisa en amarillo (y en Gestión de cobro).
- Solo facturas emitidas, contando desde su **vencimiento**. Factura de un
  proyecto: aviso con la fecha del evento junto a Vencimiento; **Usar otra
  fecha** permite escribir el vencimiento aunque haya condición de pago.
- Arranca **apagado**. Encendido: el sistema revisa una vez al día a las 8:15 a. m.
  (hora de la revisión, no de cuando se encendió; solo en producción, con la
  clave en Vault). En localhost se envía con «Enviar ahora». Un
  recordatorio nunca se repite; si un día no corrió, se recupera hasta 2 días
  tarde.
- *Ver qué sale hoy* (no envía; muestra el correo) · *Enviar ahora* (igual que
  la tarea diaria) · *Historial de envíos*.
- Cada envío: Gestión de cobro de la factura + campana del responsable.
- Facturas → recuadro verde **Para recordar hoy por WhatsApp**: botón abre el
  chat con el mensaje escrito y lo anota (funciona aunque el correo esté
  apagado).
- **Para producción** (una vez, en el SQL Editor de Supabase; la clave NO va en
  git ni en la app):
  `select vault.create_secret('https://<dominio>/api/cron/reminders', 'reminders_url');`
  `select vault.create_secret('<clave larga al azar, 40+ caracteres>', 'reminders_cron_secret');`
  Sin esas dos entradas la tarea diaria no hace nada (en localhost se usa
  *Enviar ahora*). Requiere SMTP configurado en el servidor (SMTP_*).

**Proyecto: pestaña Servicios y ⓘ (18-oct noche)**
- Pestañas y pasos del proyecto con ⓘ: pasar el mouse explica qué hay/qué
  significa. Resumen = servicios en una línea + detalles del evento.
- **Servicios**: líneas con su origen. Proyecto de cotización aprobada →
  líneas fijas (solo se corrige el costo estimado, queda en Auditoría).
  Extras que el cliente paga → **Nueva cotización adicional**; al aprobarse,
  sus líneas se suman solas («De COT-…») y sube lo cotizado. Costos que no se
  cobran → gasto del proyecto.
- Proyecto sin cotización → líneas a mano (hasta Completado) y **Crear
  cotización con estas líneas**; al aprobarse pasa a ser la del proyecto y
  reemplaza las escritas a mano.
- Cotizado del proyecto = solo cotizaciones aprobadas.

**Facturar sin proyecto desde una cotización (18-oct noche)**
- Cotización Aprobada que no es un evento → **Facturar sin proyecto**: factura
  en Borrador con las mismas líneas, impuestos, comisión, condición de pago y
  datos bancarios. Se revisa y se emite.
- Varias (anticipo/balance): «Otra factura de esta cotización»; cada una copia
  todas las líneas → ajustar antes de emitir.
- Si ya se facturó sin proyecto, la cotización no se convierte en proyecto.
- Formas de facturar: desde proyecto · cliente directo (líneas a mano) ·
  desde cotización aprobada sin proyecto.

**Recordatorios: una sola pantalla (19-oct)**
- Configuración → Recordatorios en bloques: **1 · Interruptor general** (facturas
  y encuesta), **2 · Facturas** (días + mensajes de correo y WhatsApp),
  **3 · Encuesta** (encender, cada X días, máximo N). Un solo «Guardar cambios»
  al final guarda los tres. Debajo: **4 · Recordatorios de hoy** y **5 · Historial
  de envíos**, los dos para facturas y encuesta (cada fila dice «Factura» o
  «Encuesta»).
- La encuesta de satisfacción ya no tiene esos ajustes en su pantalla: dice
  «se configuran en Configuración → Recordatorios».
- Historial: WhatsApp sin número → «sin teléfono (se eligió el chat)».

**Recordatorios y Mensajes al cliente separados (19-oct, migración 087)**
- **Configuración → Recordatorios** = qué está encendido y cuándo sale:
  interruptor general (se guarda al tocarlo; revisión diaria 8:15 a. m. en
  producción) + lista «¿Qué recordatorio quieres configurar?»:
  *Facturas por cobrar* (encendido propio + días), *Encuesta de satisfacción*
  (ofrecer al finalizar + recordar si no responde, cada X días, máximo N),
  *Cotizaciones por vencer* (próximamente). Abajo: hoy e historial de todo.
- **Configuración → Mensajes al cliente** (antes «Encuesta de satisfacción») =
  lo que recibe el cliente, con lista «¿Qué mensajes quieres editar?»:
  *Encuesta* (preguntas + textos del correo, WhatsApp y página),
  *Facturación* (correo y WhatsApp del recordatorio de cobro),
  *Cotizaciones* (próximamente).
- Facturas por cobrar apagado → no sale correo ni aparece en la lista de
  WhatsApp. Interruptor general apagado → no sale ningún correo.
- Migraciones: 087 = encendido propio de facturas. Respaldo A0 → 088,
  limpieza Go-Live A1 → 089.
- (19-oct) Cada formulario de Recordatorios y de Mensajes al cliente tiene
  **«Descartar cambios»** junto a Guardar. Tras «Enviar ahora», la lista de
  «hoy» se vuelve a revisar sola.
- (19-oct, BE-1/2/3) «Ver qué sale hoy» sin nada → ventana «Hoy no hay
  recordatorios para enviar». Contactos del cliente: botón **Editar** (action
  `updateContactAction`, permiso clients.update; exige correo si «Recibe
  recordatorios de cobro»). Factura sin vencimiento: la alerta se movió arriba
  (debajo de «Emitida…», no sale si está Pagada o Cancelada); se quitó de la
  tarjeta NCF / Vencimiento; sigue la nota en Gestión de cobro.
- (19-oct, v1.0.0) Política de Privacidad y Términos de Uso: textos en
  `lib/legal/content.ts` (subir LEGAL_VERSION/LEGAL_DATE al cambiarlos).
  Versión del sistema en `package.json` + `lib/app-info.ts` (APP_VERSION,
  RELEASE_DATE; la prueba `tests/unit/app-info.test.ts` exige que coincidan).
  `/legal/*` es ruta pública en `lib/supabase/proxy.ts`. Pie: `LegalFooter`
  (AuthShell y layout del dashboard). Soporte = mailto info@mindfreakevents.com.
- (20-oct) Proyecto → Servicios: `estimated_cost` sigue siendo el total de la
  línea (no cambió la base); en pantalla se muestra unitario (÷ cantidad) y
  total. Margen estimado = (Σ cantidad×precio − Σ costo) ÷ Σ cantidad×precio.
  OJO pendiente (sin tocar): `getProjectProfitability` (Finanzas, «Utilidad
  real») usa totales con impuesto de cotizaciones, facturas y gastos.
- (20-oct) Prefijos internos: FAC (facturas), PROY (proyectos), COT, ACU en
  `lib/utils/doc-number.ts`. Tras la limpieza Go-Live (A1) arrancan en 0001.
  El número oficial DGII sigue siendo el NCF.
- (20-oct) Una cotización sin proyecto = una factura: validado en
  `createInvoiceFromQuotationAction` (borrador → redirect; activa → error).
  `duplicateInvoiceAction` deja `quotation_id` null si no hay proyecto.
  PENDIENTE tras la limpieza A1: índice único parcial en la base
  (invoices.quotation_id where project_id is null and status <> 'CANCELLED').
- (20-oct) Decidido (opción B): «Duplicar factura» se permite siempre. De
  cotización sin proyecto → copia DIRECTA (sin cotización), con aviso; de
  proyecto → mismo proyecto. Uso: ventas sin cotización (servicio mensual).
  Venta nueva que el cliente aprueba → Duplicar cotización.
- (25-oct) Cantidad: `step="any"` (flechas de 1 en 1, decimales a mano) en
  line-item-fields, new-item-form del proyecto y delivery-form.
  `listConvertibleQuotations(page)` excluye cotizaciones con factura directa
  activa y pagina de 5 (CONVERTIBLE_PAGE_SIZE, parámetro `cpage`).

## 2026-10-25 — V1-1 Rentabilidad sin ITBIS + reporte «Ingresos por tipo de impuesto»

- **Una sola cuenta:** `features/profitability/net-of-tax.ts` (funciones puras, pruebas en
  `tests/unit/net-of-tax.test.ts`). Venta = `total − tax` (factura o cotización; incluye el cargo
  por servicio y resta el descuento). Gasto = `subtotal` (sin ITBIS, sin importar el comprobante).
  Todo × `exchange_rate` congelado. `profit()` → utilidad y margen sobre la venta sin ITBIS.
- **La usan:** `getProjectProfitability` (devuelve también `cotizadoConItbis`, `facturadoConItbis`,
  `costoRealConItbis`; `porCobrar` y la barra de Cobrado usan lo facturado CON ITBIS),
  `getProjectsProfitabilityReport` (+ `facturadoConItbis`), las 3 comparaciones de rentabilidad
  (proyecto, cliente, período vs. período) y `getDashboardKPIs` (`ventas`/`gastos` sin ITBIS +
  `ventasConItbis`/`gastosConItbis`; el anillo de Ventas compara cobros con ventas CON ITBIS).
  `topProjects` del Dashboard sale del reporte, así que ya va sin ITBIS.
- **Cotización:** el margen estimado se calcula al mostrarlo con `quotationMarginPct` (no se toca lo
  guardado); `calculateQuotationTotals` guarda ya el margen nuevo en las cotizaciones nuevas.
- **No cambia:** motor fiscal, retenciones, `net_payable`, `fiscal_snapshot`, totales de documentos,
  cobros/pagos, saldos, flujo financiero del Dashboard, margen de Productos y Servicios, «Ventas por
  cliente» (sigue con el total facturado). Sin migraciones.
- **Reporte nuevo** `ingresos-impuesto` (permiso `invoices.view`): `getIncomeByTaxTypeReport` →
  facturas emitidas con `invoice_items(subtotal, tax, tax_treatment)`; `splitInvoiceByTax`: línea
  gravada = `tax_treatment = 'GRAVADO'` (o sin tratamiento y con ITBIS) → base `subtotal − tax`
  (el subtotal de la línea ya trae su ITBIS); cargo por servicio según `commission_tax_treatment`;
  exento = (total − ITBIS) − gravado. Por mes + detalle por factura (NCF = `e_ncf` o `ncf`;
  proyecto con `projects!invoices_project_id_fkey`). Exporta Excel/PDF (`export-data.ts`).
  Paginación: meses con `page`, detalle con `p_facturas`.
- `KpiCard`, `MetricCard` (proyecto) y `KpiTile` (Dashboard) aceptan `info` (ⓘ junto al título).

## 2026-10-26 — Ajustes tras la prueba BS

- **Filtros GET con valores viejos:** `<form>` y `<select defaultValue>` no se reinician al
  navegar con `<Link>` a la misma ruta (React conserva el DOM). Solución: `FilterBar`
  (Reportes) recibe `params` y pone `key` = filtros aplicados; `AutoSubmitSelect` pone
  `key={defaultValue}` en el `Select`; Auditoría pone `key` al form. Ojo: no poner `key` que
  cambie con el buscador en vivo (`q`), porque el input perdería el foco al escribir.
- **Ingresos por tipo de impuesto:** retenciones de `customer_payment_withholdings`
  (status ACTIVE) por factura (`itbisRetenido`, `isrRetenido`, `otrasRetenciones`; `OTRO` →
  otras), × tasa de la factura; `originalTotal` y `rate` para la referencia en otra moneda.
  Textos de ⓘ en `TAX_REPORT_INFO` (reports/page.tsx).
- `StatCard` (page-kit) y `Panel` (dashboard-widgets/parts) aceptan `info`.
- Número de proyecto en negrita primero: proyectos/page, reports (rentabilidad),
  comparisons (rentabilidad por proyecto), dashboard (BarRow label=number, hint=name).

## 2026-10-26 — V1-2 Incentivos por proyecto (migración 088)

- **Datos:** `expenses.incentive_recipient`, `incentive_recipient_type` (EMPLOYEE/THIRD_PARTY),
  `incentive_reason`, `incentive_mode` (FIXED/PERCENT; nulo = gasto normal),
  `incentive_percent`, `incentive_base` (ganancia antes de incentivos usada, moneda base),
  `incentive_base_at`. Check `expenses_incentive_shape_check`: sin proveedor, tax 0, con
  proyecto, con destinatario y, si es %, con % y base. Categoría «Incentivo por proyecto»
  (catálogo) y permiso `expenses.incentives` (ADMIN, FINANCE).
- **Acciones:** `features/incentives/actions.ts` → `createIncentiveAction` (monto en el
  servidor con `incentiveAmountFromPercent`; pagado al crear vía `create_card_expense` y luego
  `update` de las columnas de incentivo; solo cuentas en DOP) y `recalculateIncentiveAction`
  (solo PENDING y sin pagos; recalcula fiscal = «sin proveedor», neto = total).
- **Rentabilidad:** `splitExpensesAndIncentives` + `profitCascade` (net-of-tax.ts).
  `getProjectProfitability` devuelve `gananciaAntesIncentivos`, `incentivos`, y `utilidadReal`
  = ganancia final; `costoReal` ya NO incluye incentivos. El reporte de rentabilidad trae
  `incentivos`. Dashboard/Comparaciones no separan (para la empresa es gasto).
- **UI:** `/projects/[id]/incentives/new`; Finanzas con cascada (`CascadeRow`) y lista de
  incentivos con aviso de base cambiada y `RecalcIncentiveButton`. `updateExpenseAction`
  rechaza incentivos; el detalle del gasto muestra un `Callout`.
- **Numeración de migraciones:** el respaldo A0 y la limpieza A1 pasan a 089 y 090.

## 2026-10-27 — Ajustes tras BV (migración 089)

- `supplier_payments.supplier_id` ahora acepta NULL; el trigger
  `guard_supplier_payment_supplier` (BEFORE INSERT/UPDATE OF supplier_id) solo lo permite si el
  gasto tiene `supplier_id` nulo **e** `incentive_mode` no nulo; si no, `supplier_required`
  (traducido en `registerSupplierPaymentAction` a la ventana «Falta el proveedor").
  `register_supplier_payment` no cambió. Probado con rollback: gasto normal → bloqueado;
  incentivo → permitido. Las consultas de pagos ya toleran proveedor nulo (relaciones opcionales).
- Recibo de pago: si no hay proveedor usa `expenses.incentive_recipient`.
- `RegisterSupplierPaymentForm` acepta `recipientName` (textos del paso 3).
- Detalle del gasto: `?editar=1#editar-gasto` abre el `CollapsibleSection` de edición.
- `components/ui/foldable-section.tsx`: sección plegable que guarda el estado en
  `localStorage` (`mf.fold.<storageKey>`) con `useSyncExternalStore` (sin setState en efectos);
  el contenido queda montado (solo `hidden`). `MetricCard` de page-kit acepta `info`.
- Numeración: el respaldo A0 pasa a la **090** y la limpieza A1 a la **091**.

## 2026-10-27 — V1-3 Anticipos de clientes (migración 090)

- Anticipo = dinero recibido **antes** de la factura. Si la factura existe, es un cobro.
- Tablas: `customer_advances` (número `ANT-0001` consecutivo por compañía con
  `pg_advisory_xact_lock`; `available_amount` generado = amount − applied − refunded;
  `before_cutoff`; datos de moneda diferente como en los cobros) y
  `customer_advance_movements` (`APPLY` a factura sin banco, `REFUND` con banco, `TRANSFER`;
  `ACTIVE`/`VOIDED`). Solo lectura por RLS; se escribe con las funciones.
- `register_customer_advance`: cotización aprobada, mismo cliente, moneda = la de la
  cotización; si la cotización ya está en un proyecto, el anticipo queda en el proyecto.
  Banco: INCOME categoría «Anticipo de cliente» (`customer_advance_id`); comisión aparte
  (`related_source_type = 'customer_advance'`). `before_cutoff` solo con fecha < `mf_cutoff_date()`
  (2027-01-01) y sin banco.
- `apply_customer_advance`: factura emitida con balance, mismo cliente y moneda; del mismo
  proyecto o cotización, o anticipo «solo del cliente». Sube `paid_amount`, baja `balance`,
  estado `PARTIALLY_PAID`/`PAID` (misma fórmula que los cobros).
- `void_customer_advance_application` (`payments.void`, motivo): devuelve el saldo a la
  factura (`ISSUED`/`PARTIALLY_PAID`) y al anticipo.
- `refund_customer_advance` (`payments.void`, motivo, regla de fondos/sobregiro):
  EXPENSE «Devolución a cliente»; si la cuenta es de otra moneda pide lo que salió.
- `transfer_customer_advance` (`payments.void`): solo sin nada aplicado; mismo cliente,
  cotización aprobada en la misma moneda, proyecto no cancelado, o «solo el cliente».
- Formulario de anticipo (30-oct): destino «lleno» (`received >= totalQuoted`) deshabilitado; con una sola
  opción elegible se usa sola (`effectiveTarget`); `return_to` define el texto de volver.
- «Pasar aquí» (30-oct): `listFreeClientAdvances(clientId, currency)` (sin proyecto ni cotización, con
  saldo, nada aplicado) + `PullAdvanceHere` → `transferAdvanceAction` con `quotation:<id>` (`payments.void`).
- Ficha del cliente, vínculos (30-oct): `getClientActivity` trae `project_id`/`quotation_id`; las columnas
  se arman con mapas en memoria (sin consultas extra). Facturas canceladas no cuentan en «Se convirtió en».
- Ficha del cliente (30-oct): tarjeta «Saldo a favor» = `getAdvanceTotals(clientId)` (disponible ×
  tasa del anticipo, en pesos); pestaña `?tab=anticipos` con `listAdvancesPage({ clientId })`.
- Triggers: factura → CANCELLED anula sus aplicaciones (vuelven al anticipo); cotización con
  nuevo `project_id` → sus anticipos pasan a ese proyecto.
- Probado con rollback (27-oct): ANT-0001/0002, corte bloqueado en 2027, aplicar 3,000 →
  factura 8,800 parcial, exceso bloqueado, quitar, devolver 500, pasar a solo cliente,
  cancelar factura → aplicado vuelve a 0.
- Rentabilidad: `getProjectProfitability.cobrado` = cobros + anticipos aplicados a
  facturas del proyecto; `anticiposSinAplicar` aparte. Recibo de cobro: el saldo después del
  cobro también suma los anticipos aplicados después.
- Numeración: respaldo A0 = **091**, limpieza A1 = **092** (debe borrar también
  anticipos y sus movimientos de prueba).

## 2026-10-27 — Anticipo a proveedor (cómo hacerlo en la V1)

- No hay documento de anticipo a proveedor (V2). Se registra el **gasto por el total acordado**
  (pendiente) y se paga por partes con *Registrar pago*; el gasto queda en «Pago parcial».
- `new-expense-form.tsx`: aviso con ⓘ debajo de Subtotal/Impuesto. `expenses/new/page.tsx`: consejo
  destacado arriba (`components/ui/dismissible-tip.tsx`, localStorage `mf.tip.gasto.pago-por-partes`).
- `register-supplier-payment-form.tsx`: en «Datos del pago», línea con ⓘ; si `amount < balance`,
  recuadro «Pago parcial» con lo que faltará (y, con retenciones, que los pagos van contra el neto).

## 2026-10-29 — Ajustes durante la prueba BX

- Orden de listas: `.order("created_at", desc)` en projects, quotations, invoices, expenses,
  customer/supplier payments, advances, suppliers, deliveries y cotizaciones por convertir.
- Proyecto: `projectNextStep` según estado + `ActionButton` → `updateProjectStatusAction`.
- `components/advances/confirm-project-prompt.tsx` en `/advances/[id]?nuevo=1` si el proyecto
  está en PLANNING y el usuario tiene `projects.update` (`getAdvance` trae `projects.status`).
- `FoldableSection`: `action` siempre visible.
- `getProjectProfitability.recibidoCliente` = cobros de facturas + anticipos recibidos (menos
  devoluciones). La tarjeta «Cobrado» lo muestra; `cobrado` (cobros + anticipos aplicados) sigue
  para la barra y «Por cobrar».
- `copyPendingProjectLinesAction(invoiceId)`: fuente = `quotation_items` de las cotizaciones
  APPROVED del proyecto (misma moneda; copia tax/discount/subtotal proporcional a la cantidad
  pendiente) + `project_items` sin `source_quotation_id` (impuesto predeterminado). Pendiente =
  cantidad − lo ya facturado en facturas no canceladas del proyecto (clave descripción + precio).
- Migración **091** (`alter function … set timezone = 'America/Santo_Domingo'`): apply/refund/
  transfer_customer_advance, release_advances_on_invoice_cancel, generate_due_date_alerts y
  reminders_*. Numeración: respaldo A0 = **092**, limpieza A1 = **093**.
- Migración **092**: `start_projects_on_event_date()` (CONFIRMED con `event_date <= hoy` → IN_PROGRESS,
  notificación `project_started` al `manager_id`, audit `STATUS_IN_PROGRESS` con `automatico`).
  La tarea cron `generate-due-date-alerts-daily` (08:00 UTC) ahora la llama también.
  Numeración: respaldo A0 = **093**, limpieza A1 = **094**.
- `ConfirmProjectPrompt` acepta `to` (CONFIRMED / IN_PROGRESS); en la factura sale si el proyecto
  está en CONFIRMED y la factura ya se emitió (`getProjectStatus`).


## V1-4 Correcciones con doble aprobación (migración 093, 30-oct-2026)
- Tabla `payment_correction_requests` (target_type customer_payment/supplier_payment/bank_transaction, action
  CHANGE/VOID, old/new jsonb, reason, status PENDING/APPROVED/REJECTED/WITHDRAWN, requested_by, decided_by,
  link_type/link_id). Un solo PENDING por registro (índice único parcial). RLS: solo lectura; escritura por funciones.
- Columnas: `status`/`voided_at`/`voided_by`/`void_reason`/`replaces_payment_id` en cobros y pagos;
  `reverses_transaction_id`/`voided_at`/`void_reason` en `bank_transactions`.
- Funciones: `request_payment_correction` (payments.create; valida conciliado, pendiente, monto ≤ saldo+original,
  sin retenciones ni otra moneda para cambiar monto/cuenta), `approve_payment_correction` (payments.void,
  requested_by ≠ auth.uid(); VOID → `mf_void_*` + `mf_reverse_bank_transaction`; monto/cuenta → anular +
  `register_customer_payment`/`register_supplier_payment` con los datos nuevos; fecha/ref → update en sitio),
  `reject_payment_correction` (nota ≥ 5), `withdraw_payment_correction` (solo quien pidió).
- Reverso: tipo contrario, misma cuenta/categoría/tasa, fecha de hoy (RD), `overdraft_confirmed = true`; el original
  queda con `voided_at`. Trigger `guard_reconciled_bank_transaction` impide cambiar monto/tipo/cuenta/fecha de un
  conciliado.
- Lecturas: sumas con `.eq("status","ACTIVE")`; flujo por categoría y movimientos del proyecto excluyen
  `voided_at` y `reverses_transaction_id`. Listas de factura/gasto/Bancos muestran lo anulado tachado.
- Probado con rollback (30-oct): cobro 38,000→3,800 (factura Pago parcial, balance 34,200, banco −34,200), anular
  pago a proveedor (gasto vuelve a Pago parcial), cambio de fecha/descr. de un manual, auto-aprobación bloqueada,
  «sin cambios» bloqueado, 6 avisos.
- **Para aprobar hace falta 2FA**: `has_permission` exige un factor verificado (Julissa debe activarlo).

- Campanita (1-nov): `NotificationBell` consulta `getMyNotificationsAction` cada 30 s solo con `document.visibilityState === "visible"` y en `visibilitychange`/`focus`; toast de sonner con los ids no vistos. Tiempo real (Supabase Realtime sobre `notifications` con RLS) → V2.


## 4b Carta de retención a proveedores (migración 094, 1-nov-2026)
- `retention_letter_settings` (una fila por compañía: addressee_name/title, legal_text, signer_name/title; escribe
  solo `settings.manage`). `expenses.retention_letter_number` (CR-0001, único por compañía) y `retention_letter_at`.
- `assign_retention_letter_number(expense)` (payments.create): exige ISR+ITBIS retenido > 0 y un pago ACTIVE;
  devuelve el número existente o asigna el siguiente con `pg_advisory_xact_lock`; audita `RETENTION_LETTER`.
- `getRetentionLetterDataAction` arma `RetentionLetterData` (porcentajes = ITBIS retenido ÷ ITBIS facturado; ISR
  retenido ÷ subtotal; fecha de retención = primer pago activo; total pagado = suma de pagos activos). PDF en el
  navegador (`lib/pdf/retention-letter-document.tsx`), se sube a `documents/{company}/expense/{id}/carta-retencion-CR-xxxx.pdf`
  y se registra una vez en `documents` (entity expense).
- Investigación DGII (1-nov): no hay modelo único; la constancia se entrega al retenido (CT art. 309, Reglamento
  139-98 art. 77). Norma General 02-2026 (16-sep-2026) excluye retenciones de ITBIS de la NG 02-05 a personas
  jurídicas emisoras e-CF → pendiente con el contador (P1); no se cambiaron reglas.
- Nota react-pdf: `lineHeight` y `textAlign: justify` en párrafos largos dan espaciado irregular; se dejó sin ellos.


## 5 Directorio de Recursos y Aliados (migración 095, 1-nov-2026)
- `suppliers.directory_status` (PROSPECTO/EVALUADO/APROBADO/PROVEEDOR/INACTIVO), `zone_id`, `links` jsonb,
  `reference_price`, `directory_notes`, `rating` 1–5, `cover_document_id`. Tablas `directory_zones`, `directory_tags`,
  `supplier_tags` (RLS: listas con settings.manage; etiquetas del proveedor con suppliers.create/update).
- Trigger `guard_supplier_directory_status`: INACTIVO ⇔ `is_active=false` (desactivar/reactivar de siempre sincroniza;
  reactivar sin historial → APROBADO); con gastos o pagos no vuelve a PROSPECTO/EVALUADO/APROBADO (`has_history`).
- Trigger `promote_supplier_on_expense`: un gasto a alguien del directorio lo pasa a PROVEEDOR.
- `listSuppliers` y estadísticas de Proveedores filtran PROVEEDOR/INACTIVO; `listActiveSuppliers` trae
  `directory_status` y el selector del gasto agrupa «Del directorio». Fotos = `documents` image/* de la entidad supplier.
- Permisos: los mismos de Proveedores (suppliers.*). Probado con rollback (1-nov).
- Vista compacta: `?vista=tarjetas|lista`; `listDirectory({pageSize})` 12 en tarjetas, `PAGE_SIZE` (10) en lista. `DirectoryViewToggle` guarda la
  preferencia en localStorage `mf.directory.view` y, si la URL no trae `vista`, redirige a la guardada.
- (2-nov) `formatPriceText` (schema) formatea el precio de referencia (cliente onBlur + servidor + vista). `cleanLink` exige
  dominio con punto y sin espacios. `DirectoryInfoForm` envía con `onSubmit` + `startTransition(formAction)` para evitar el
  `form.reset()` de React 19 (borraba las etiquetas); etiquetas como `<input type=hidden name=tag_ids>` desde el estado.
  Errores con `errorId`/`field` → ResultDialog + campo en rojo. Fotos: `PhotoUploader` sube varias con `uploadDocumentAction`.
  Zonas/etiquetas extra: `supabase/data/2026-11-02_directorio_zonas_etiquetas.sql` (insert … on conflict do nothing).
- (2-nov) Moneda del precio: `PriceField` (select `price_currency` DOP/USD + input). Se guarda dentro del mismo texto
  (`RD$…` / `US$…`, sin columna nueva); `detectPriceCurrency` la lee al mostrar. `reference_price` no lo usa ninguna
  función, vista, reporte ni cálculo (verificado 2-nov en código y en `pg_proc`/`pg_views`).

## 5c Activos (migración 096, 3-nov-2026)

- Tablas `assets`, `asset_types`, `asset_locations`, `asset_events`. Código `ACT-0001` por compañía en el trigger
  `assets_before_write` (advisory lock; el código no cambia al editar). Valida que tipo, ubicación, gasto y portada sean de la
  misma compañía. Sin política DELETE: un activo se da de baja (`status = DADO_DE_BAJA`), no se borra.
- Historial: trigger `assets_log_events` (security definer) inserta en `asset_events` los cambios de responsable,
  ubicación, estado, cantidad y valor/moneda (más `CREATED`). Lo ve quien tiene `assets.view` (la Auditoría solo la ve
  Administración). Además, las acciones registran CREATE/UPDATE en `audit_logs` (entidad «Activo»).
- Permisos: `assets.view` → ADMIN, MANAGER, FINANCE, OPERATIONS, SALES; `assets.manage` → ADMIN, MANAGER. Listas:
  escriben `settings.manage` o `assets.manage` (Configuración → Activos solo la abre `settings.manage`).
- Fotos: `documents.entity_type = 'asset'` (constraint ampliado). `PhotoGallery` ahora es genérica (`entityType`,
  `setCover` = acción ligada al id, `help`).
- «Registrar como activo»: `/assets/new?gasto=<id>` → `getExpenseSummary` llena descripción, total, moneda y fecha; el activo
  guarda `expense_id` (solo lectura del gasto). La ficha muestra métodos y cuentas de los pagos ACTIVOS del gasto.
- Carga inicial (3-nov): 15 activos de la hoja del usuario aplicados con `execute_sql` (datos de la empresa: **no** van a
  Git). Prendas, soportes y lanyards marcados «se consume»; t-shirts y polos van como *Vestuario*.
- La limpieza Go-Live (A1) **conserva** activos, tipos y ubicaciones (son datos reales).
- (4-nov) Editar: `components/assets/asset-edit.tsx` → `AssetDetailsPanel` (lectura ↔ formulario; `?editar=1` abre en edición y al
  terminar se quita con `router.replace`) y `EditAssetButton` (Modal con `AssetForm bare`). `AssetForm` acepta `onCancel`,
  `onSaved` (en un efecto) y `bare`. `hasPermission` ahora es `cache()` de React y reintenta 2 veces ante errores de red
  pasajeros (`fetch failed`, `ECONNRESET`, …); otros errores siguen respondiendo «no» de inmediato. `Modal` con `max-h-[90vh]`
  y desplazamiento interno.
- (4-nov) Conexión: `lib/supabase/server.ts` → `resilientFetch` (global fetch del cliente del servidor) reintenta 2 veces con
  espera (300/600 ms) ante `TypeError` de red, **solo** en GET/HEAD y en las RPC de solo lectura `has_permission` y
  `my_permissions`; POST/PATCH/DELETE y las demás RPC nunca se repiten. `requirePageAccess` distingue «falló la conexión»
  (lanza `CONNECTION_ERROR_MESSAGE` → `app/(dashboard)/error.tsx`, pantalla «Se cortó la conexión» con Reintentar) de «no tiene
  el permiso» (redirige con `sin_permiso`). Prueba: `tests/unit/resilient-fetch.test.ts`.
- (4-nov) Ficha rediseñada (`app/(dashboard)/assets/[id]/page.tsx`): `KeyFact`, `Val` (vacío → «Sin asignar»), historial en
  línea de tiempo; `AssetDetailsPanel` recibe la vista de lectura como `children`. El enlace al gasto lleva
  `?return_to=/assets/<id>`; `safeReturnTo` acepta `/assets/<uuid>` («Volver al activo»).
- Migración 097: índices únicos `(company_id, catalog_key(name))` en `asset_locations`, `asset_types`, `directory_zones` y
  `directory_tags` (antes `lower(name)` dejaba pasar «Almacen» si existía «Almacén»). Verificado sin repetidos antes de aplicar.
- (4-nov) Migración 098: estado `ANULADO` + `void_reason`, `voided_at`, `voided_by`. RPC `void_asset(p_asset_id, p_reason)` (security
  invoker, exige `assets.manage`, motivo ≥ 10, pone `expense_id = null`). Trigger `assets_guard_void`: un ANULADO no se edita y no
  se puede poner ANULADO sin motivo. `assets_log_events` ahora anota `void_reason` y `expense` (gasto soltado/ligado).
  `listAssets` excluye ANULADO salvo con `estado=ANULADO`; `getAssetStats` no lo cuenta. UI: `VoidAssetButton`.


## 5b Factura electrónica → Facturador Gratuito DGII (migración 099, 4-nov-2026)

- `invoices.income_type` (01–06, default 01) y `ecf_comments`; `payment_type_code` admite 1/2/3. `clients.foreign_id`,
  `province_code`, `municipality_code` (check: municipio con el prefijo de la provincia). `invoice_items.unit_code`,
  `item_kind`; `services.unit_code`. Trigger `invoice_items_ecf_defaults` llena unidad (servicio o '43') y tipo (PRODUCTO →
  BIEN; si no SERVICIO).
- `guard_invoice_locked`: el bloqueo incluye `income_type` y `ecf_comments`; `e_ncf`, `security_code`,
  `digital_signature_at` y `e_ncf_valid_until` se pueden llenar **una vez** (si estaban null) en una factura emitida; luego
  `ecf_data_locked`.
- Catálogos en `lib/dgii/catalogs.ts` y `lib/dgii/municipios-data.ts` (provincias y municipios con código e-CF de 6
  dígitos). `features/invoices/facturador.ts` (`buildFacturadorData`) solo **lee** la factura: los impuestos son los ya
  calculados; la comisión va como línea extra. No toca `evaluateFiscal`, retenciones, `net_payable` ni `fiscal_snapshot`.
- Acción `recordEcfDataAction` (solo campos vacíos, auditoría). UI: `EcfFields`, `FacturadorDialog`, `RecordEcfForm`,
  `EcfLineFields`, `UnitCodeSelect`, `ClientEcfFields`.
- La plantilla de importación de clientes no cambia (los campos nuevos se llenan en la ficha).
- (Ajuste 4-nov, migración 100) e-CF de la DGII adjunto: `documents.entity_type = 'invoice_ecf'`, ruta
  `<empresa>/invoice_ecf/<factura>/…`. Sin DELETE (política de `documents` y de `storage.objects`) ni UPDATE en Storage para
  esa carpeta. Acciones en `features/invoices/ecf-files.ts` (`attachEcfFileAction`: factura electrónica emitida con e-NCF;
  el XML debe contener el e-NCF; `getEcfShareLinkAction`: PDF más reciente, 7 días). Se usa otro entity_type para no chocar
  con `uploadInvoicePdfAction`, que busca un solo documento 'invoice' por factura. El PDF del ERP de una factura
  electrónica es «copia interna».

## Categorías de productos y servicios (migración 101, 5-nov-2026)

- Trigger `service_categories_guard` en `service_categories`: INSERT/UPDATE OF name rechaza (23505) un nombre con el mismo
  `catalog_key` en la compañía (no se usó índice único porque ya había repetidos: «Capacitacion» ×2, «Audio» ×2); cambiar
  solo la descripción o el mismo nombre con otro acento no se bloquea. DELETE rechaza (`category_in_use`) si algún
  servicio (activo o no) la usa. Acciones `updateServiceCategoryAction` y `deleteServiceCategoryAction` (settings.manage).
- La limpieza A1 que borre categorías de prueba con servicios debe borrar antes los servicios o quitarles la categoría.

## Corregir datos del e-CF (migración 102, 6-nov-2026)

- Permiso `invoices.ecf_correct` (solo ADMIN). RPC `correct_invoice_ecf(p_invoice_id, p_e_ncf, p_security_code,
  p_signature_at, p_valid_until, p_reason)` (security invoker): valida permiso, motivo ≥ 10, formato `^E\d{12}$` y que el tipo
  coincida con `ncf_type`; activa `mf.ecf_correction` (local) para que `guard_invoice_locked` deje cambiar solo los cuatro
  campos del e-CF. Acción `correctEcfDataAction` (revisa el XML adjunto y registra `ECF_CORRECT` con old/new y motivo).

## A0 Copias de seguridad (migración 103, 8-nov-2026)

- Permiso `backups.create` (ADMIN). Tabla `backup_runs` (solo registro; RLS select con el permiso; escritura solo por
  `backup_start` / `backup_finish`, security definer). `backup_assert_allowed()` exige el permiso **y** `aal2` en el JWT:
  la acción `startBackupAction` hace `reverifyAdminMfa` (challenge + verify con el código) antes de `backup_start`.
- Exportación: `backup_list_tables()` (63 tablas, orden por profundidad de FK, columnas sin las calculadas),
  `backup_export_table(t, offset, limit)` (JSON ordenado por la PK, sin columnas generadas; lista negra
  `backup_excluded_tables()`), `backup_export_auth_users()` (id, email, phone, full_name, created_at, email_confirmed,
  banned), `backup_list_files()` (bucket `documents`, carpeta de la empresa; `branding` no va por decisión del usuario),
  `backup_control_totals()`, `backup_schema_snapshot()`.
- El ZIP se arma en el navegador (`features/backups/build-zip.ts`, fflate en streaming; File System Access API en
  Chrome/Edge). Documentos con URLs firmadas de 5 min con la sesión del usuario (sin llave de servicio). `data.sql` =
  `json_populate_recordset` por tabla con `session_replication_role = replica` (probado ida y vuelta con numeric, jsonb,
  arrays, time, columnas generadas y textos con `$`). `LAST_MIGRATION` en `features/backups/version.ts` (una prueba lo
  compara con la última migración del código).
- 8-nov (prueba CE): `backup_list_files` omite objetos con `metadata` nula (filas de prueba sin archivo real, ej.
  `debug-recheck.txt`, `test/test.txt`); un documento que no se pueda bajar ya no detiene la copia: queda en
  `manifest.storage.skipped` y se avisa al final. Los 5 minutos solo cuentan desde la última copia COMPLETADA.
- Límites: una copia a la vez, mínimo 5 minutos entre copias; las que quedan EN_PROCESO más de 30 min pasan a INCOMPLETO.
- Pendiente (pedido del usuario, al final): `scripts/backup/backup-local.sh` con `pg_dump` desde la Mac.


---

## Módulo: Configuración → Preparar Go-Live (A1, 8-nov-2026)

- **Para qué**: arrancar el sistema limpio. Todo lo que se creó durante las pruebas (facturas, cotizaciones, proyectos,
  gastos, cobros, pagos, bancos, clientes, proveedores y sus documentos) se borra una sola vez, antes del 1-ene-2027.
- **Quién**: solo Administración, con el código de 6 dígitos. La pestaña desaparece al declarar el Go-Live.
- **Orden**: respaldo completo del día (guardado en dos lugares) → vista previa → borrar (escribir el nombre de la empresa)
  → comprobar → cargar los datos reales (cuentas con saldo inicial al 31-dic, clientes, proveedores) → declarar Go-Live.
- **Ejemplo de vista previa**: «Facturas 38 · Cotizaciones 24 · Gastos 42 · Clientes 5 · Proveedores 9 · Cuentas 6 ·
  Archivos 76». Debajo, los nombres de clientes, proveedores, cuentas y activos que se borran, y lo que se conserva
  (usuarios, impuestos, reglas fiscales, productos y servicios, Activos…).
- **Qué se conserva siempre**: la configuración y los catálogos; el Directorio que no es «Proveedor»; los Activos que no
  están anulados ni ligados a un gasto.
- **Volver atrás**: solo con el respaldo completo (no hay botón «Deshacer»). Por eso el sistema no deja borrar sin un
  respaldo de las últimas 24 horas.
- **Después del Go-Live**: nunca se borran datos financieros; los errores se corrigen con Anular o Corregir y quedan en la
  Auditoría.
- **Usuarios de prueba**: se desactivan a mano en Configuración → Usuarios el día del Go-Live (no se borran: quedan en el
  historial).


---

## Revisión de las reglas fiscales por el contador (11-nov-2026)

- **Crear su usuario:** Configuración → Usuarios → Invitar → rol **Contador**. Le llega el correo
  «Te invitaron a Mindfreak Manager»; al entrar activa la verificación en dos pasos con una aplicación del celular.
- **Qué ve:** en el menú, **Análisis → Revisión fiscal** (lista de reglas, «Probar reglas»), además de Gastos, Cobros y
  pagos, Proveedores y Reportes, todo de solo lectura.
- **Cómo confirma:** abre cada regla → revisa a quién aplica, cuánto retiene, el ejemplo en pesos y la norma →
  **Marcar como revisada**. La regla queda «Revisada por *nombre* · fecha».
- **Si algo está mal:** él no puede cambiarla. Anota la corrección y se la pasa a Administración, que la edita
  (Configuración → Reglas fiscales). La versión nueva vuelve a quedar «por revisar» para que la confirme.
- **Al terminar:** Configuración → Usuarios → **Desactivar** su usuario. No borrarlo: se perdería el nombre de quien
  revisó cada regla.


---

## Proveedores → Importar desde Excel (A3, 11-nov-2026)

- **Para qué:** cargar todos los proveedores reales de una vez (Fase 6, después de la limpieza), con sus datos fiscales
  y un contacto.
- **Pasos:** Descargar plantilla → llenar la hoja «Proveedores» (una fila por proveedor; usar las listas desplegables)
  → Elegir archivo y revisar → Importar → si hubo errores, Descargar filas con error, corregir y volver a subir ese
  archivo.
- **Ejemplo de revisión:** «Fila 7 · Sonido Pro SRL · Error · El RNC debe tener 9 dígitos (tiene 8)»; «Fila 9 ·
  Juan Martínez · Con aviso · Faltan el tipo de proveedor o la condición fiscal: sus gastos quedarán por revisar».
- **Importante:** los proveedores cuyo RNC ya existe se saltan (no se actualizan). Las categorías y tipos de servicio
  deben existir antes (Configuración); la plantilla los trae en la hoja «Listas». Descargar la plantilla de nuevo si se
  cambian los catálogos.


---

## Cierre de sesión por inactividad (11-nov-2026)

- **Qué hace:** si nadie usa el sistema en un navegador durante el tiempo configurado (30 min por defecto), sale
  «¿Sigues ahí?» con 60 segundos para pulsar **Seguir conectado**; si no, se cierra la sesión.
- **Dónde se cambia:** Configuración → Seguridad → «Cerrar sesión por inactividad» (15 a 120 minutos). Solo
  Administración. Se aplica a cada usuario en su siguiente página.
- **Ejemplo:** dejas una cotización a medio llenar y te vas a una reunión de 40 minutos → al volver estás en el inicio
  de sesión con el aviso «Se cerró tu sesión por inactividad»; lo que no guardaste se perdió.


---

## Clientes → Importar desde Excel (A4, 11-nov-2026)

- **Para qué:** cargar los clientes y leads reales de una vez (Fase 6, después de la limpieza), con hasta dos contactos.
- **Pasos:** Descargar plantilla → llenar la hoja «Clientes» → Elegir archivo y revisar → Importar → si hubo errores,
  Descargar filas con error, corregir y volver a subir.
- **Contactos:** el *principal* (con «¿Recibe recordatorios de cobro?»: vacío = Sí si tiene correo) y el *de cobros*
  (cuentas por pagar del cliente; siempre recibe los recordatorios). Para más contactos, agregarlos en la ficha.
- **Ejemplo de revisión:** «Fila 4 · Banco Ejemplo, S.A. · Con aviso · Nadie recibirá los recordatorios de cobro por
  correo»; «Fila 6 · Luisa F. · Error · El municipio «Santo Domingo Este» no es de la provincia elegida».
- La etapa vacía queda como **Cliente**; para leads escribir «Lead».

## Clientes: país, estado y ciudad (migración 107, 15-nov-2026)

- **Para qué:** registrar clientes de otros países (ej. Gamma en Puerto Rico, TD Synnex en Miramar, Florida, Doble
  Group en Panamá) sin poner el país dentro de la dirección.
- **Dónde:** ficha del cliente (o Nuevo cliente) → *Ubicación y datos fiscales* → **País** (por defecto República
  Dominicana; lista de todos los países con buscador, arriba RD, Estados Unidos, Puerto Rico y Panamá).
- **RD:** Provincia y Municipio de la DGII, como antes. **Otro país:** *Estado / provincia* (lista para EE. UU.,
  Puerto Rico —sus 78 municipios—, Panamá, México, Colombia, España y Canadá; texto libre en los demás) y *Ciudad*.
  Al cambiar de país se limpian los campos que no aplican.
- **Se ve en:** la ficha («Miramar, Florida, Estados Unidos»), la lista de clientes (el país junto al RNC), el PDF de
  cotizaciones y facturas (dirección y ubicación debajo del RNC) y el Facturador DGII (la ubicación se agrega a la
  Dirección; Provincia y Municipio quedan en blanco porque son códigos solo de RD).
- **Aviso:** cliente del extranjero sin RNC ni ID extranjero → ⚠ en la ficha y en la importación.
- **Importar desde Excel:** columnas nuevas *País* (lista; vacío = RD; acepta «RD», «EEUU», «USA»…), *Estado /
  provincia (extranjero)* (en EE. UU. sirve la abreviatura, ej. FL) y *Ciudad (extranjero)*. Provincia o Municipio en
  un cliente de otro país = error.
- **No cambia:** reglas fiscales, cálculos, retenciones ni proveedores (que ya tienen su país en los datos fiscales).
- Migración **107**: `clients.country_code` (por defecto `DO`), `region`, `city`; regla: provincia y municipio de la
  DGII solo si el país es RD.

## Importar al Directorio (15-nov-2026)

- **Para qué:** cargar de una vez recursos que todavía no son proveedores (ej. la lista de suplidores de la empresa)
  como **Prospecto** en el Directorio, sin pedir RNC ni datos fiscales.
- **Cómo:** Proveedores → Importar desde Excel → plantilla con dos columnas nuevas: **Estado en el Directorio**
  (lista: Prospecto, Evaluado, Aprobado, Proveedor; vacío = Proveedor) y **Notas del Directorio** (se guardan en las
  notas de su ficha).
- Con estado distinto de Proveedor no sale el aviso «faltan el tipo de proveedor o la condición fiscal». Al
  registrarle el primer gasto se convierte solo en Proveedor (como en el Directorio). La limpieza Go-Live conserva los
  registros del Directorio que no son Proveedor.
- Ejemplo: «Viajes Bohío · Transporte y combustible · Transporte de invitados · Prospecto · Suple: Transporte general».

## Condición de pago por defecto: 50/50 (15-nov-2026)

- Cotización nueva y factura nueva de *Cliente directo*: viene elegida **«50% anticipo / 50% al finalizar»** (la
  condición activa con 50 % de anticipo, 50 % al final y 0 días). Se puede cambiar en el mismo formulario.
- Factura *Desde un proyecto*: queda vacía para **heredar** la de la cotización aprobada (como antes).
- Si esa condición se desactiva o no existe, sale «Sin especificar». Sin cambios en la base de datos.

## Pagos al exterior: tasa elegida e impuesto asumido (migración 108, 13-dic-2026)

- **Por qué:** el contador pidió revisión manual en los pagos al exterior (no fijar 27 %) y poder registrar el
  impuesto que asume Mindfreak cuando la plataforma cobra el total (Google, Meta, software con tarjeta).
- **Reglas:** desde el 13-dic las reglas EXT_DIGITAL y EXT_GENERAL están desactivadas; todo pago al exterior cae en
  «Pago a proveedor del extranjero» (revisión).
- **Dónde:** Nuevo gasto / Editar gasto → tarjeta *Tratamiento fiscal* → recuadro **Retención del pago al exterior**
  (solo cuando el tratamiento sale «Pago al exterior – revisión»): tasa de ISR (15 % / 27 % / 0 % / otra), ¿quién la
  paga? (*La asume Mindfreak* por defecto / *Se descuenta al proveedor*), ITBIS de servicios del exterior 18 % (casilla
  apagada por defecto) y nota.
- **Cálculo:** ISR = subtotal (valor de la factura sin ITBIS) × tasa. Asumido: el proveedor recibe el total; el ISR va a
  `isr_assumed` y suma al costo en la rentabilidad (proyecto, reportes, comparaciones, dashboard). Descontado: ISR
  retenido y neto = total − ISR. El gasto queda «Ajustado manualmente» con el motivo automático.
- **Técnico:** la elección viaja en `fiscal_snapshot.foreign_retention` (se guarda con el gasto, también en
  `create_card_expense` sin cambiarla) y el trigger `sync_foreign_retention` la copia a `foreign_retention_mode`,
  `isr_assumed` e `itbis_assumed`. Un «Ajustar» o «Recalcular» posterior la borra. No cambia `evaluateFiscal`.
- **Pago a la DGII:** hasta el IR-17 de la V2, movimiento manual de banco con la categoría «Impuestos».


## Formulario de gasto por pasos (13-dic-2026)

- **Nuevo gasto** se llena en 4 pasos: ① Qué es y a quién · ② Monto · ③ Impuestos y retención · ④ Pago. El **Resumen**
  de la derecha (abajo en el celular) muestra el total de la factura, las retenciones, lo que se le paga al proveedor,
  cómo se paga y el botón **Crear gasto**, sin tener que bajar hasta el final.
- El banco del proveedor está en «Más datos (opcional)». La explicación de pagar por partes está en la ⓘ del paso 4.
- Si al guardar sale un error, lo escrito se queda; solo corriges el dato indicado.
- **Editar gasto** sigue el mismo orden (1 Qué es y a quién · 2 Monto · 3 Impuestos y retención).
- En el detalle de un pago al exterior, el motivo del ajuste sale una sola vez.
- **Pasos plegables:** un paso abierto a la vez (botón «Continuar →»); cerrados muestran una línea con lo llenado y ✓,
  o «!» si falta algo para guardar (ej. la tasa del pago al exterior). En el Resumen está la lista de pasos: clic para
  ir a uno. **Crear gasto** se puede pulsar en cualquier momento; si falta un dato, se abre su paso. Editar gasto abre
  con todos los pasos cerrados. El consejo «pagar por partes» sale plegado («Ver cómo»).
- Componentes: `components/ui/form-step.tsx` (paso numerado; `useSteps`, `useFormSnapshot`, `validateSteps`) y `components/fiscal/expense-summary-panel.tsx`
  (resumen); `ExpenseFiscalFields` avisa el resumen con `onSummary` y `ForeignRetentionBox` lo elegido con `onChange`.


## Próximo número de cotización (22-dic-2026, migración 109)

- **Configuración → Datos de la empresa → Numeración de cotizaciones → «Próxima cotización desde el número».**
  Para seguir la numeración de antes del sistema. Decisión de salida: **135** (la primera cotización real será la
  COT-0135). Se pone en el paso d11 de «Salida a producción», después de la limpieza.
- Regla: próxima = el mayor entre (número más alto existente + 1) y el número escrito. Vacío = último + 1 (COT-0001 si
  no hay ninguna). Las facturas no cambian: su número es el NCF / e-CF.


## Base de pruebas (24-dic-2026)

- **pruebas.mindfreakevents.com** es una copia gemela para probar cambios: misma app y estructura, datos inventados.
  Arriba sale la franja naranja **«AMBIENTE DE PRUEBAS»**; el título de la pestaña empieza con «[PRUEBAS]». Nada de
  lo que se haga ahí toca el sistema real. En pruebas no se puede declarar Go-Live (base marcada DEVELOPMENT).
- Supabase `mindfreak-pruebas` (plan gratis: se pausa tras 7 días sin uso; se reactiva desde el panel).
- Preparación y despliegue: `scripts/test-db/README.md`.
- **Pushes separados (desde el 25-dic):** el Worker de pruebas sigue la rama `pruebas` y el real la rama `main`.
  1. `git push origin main:pruebas` → se actualiza solo pruebas; se prueba ahí.
  2. `git push origin main` → se actualiza el real.
  En los dos Workers, «Builds for Preview branches» apagado.


## Enlace para compartir por el dominio propio (25-dic-2026, migración 110)

- **Generar PDF / Link para compartir** (cotizaciones y facturas) y **Compartir e-CF de la DGII** dan un enlace como
  `business.mindfreakevents.com/d/COT-0135-<código>` (en pruebas, `pruebas.mindfreakevents.com/d/…`).
- Vence en 30 días; al lado se ve «Vence el …». **Desactivar** lo apaga al instante (el PDF no se borra).
- Técnico: tabla `share_links` (guarda el enlace firmado de Storage, creado con la sesión del usuario) y función
  pública `resolve_share_link`; la ruta `/d/[slug]` es pública en `lib/supabase/proxy.ts`. Los enlaces viejos de
  Supabase que ya se enviaron siguen funcionando hasta sus 7 días.


## Dependencias (25-dic-2026)

- Actualizadas por seguridad (Next.js 16.5.3 y otras). Quedan 5 avisos de herramientas de desarrollo sin impacto en
  la app publicada. **No usar `npm audit fix --force`**: cambia versiones mayores y puede romper la compilación.
- Después de traer este cambio a la Mac, correr `npm install` para que la carpeta local quede igual.


## Limpieza del Go-Live: arreglo y ensayo (25-dic-2026, migración 111)

- Ensayo completo en la base de pruebas. El primer intento falló con «DELETE requires a WHERE clause»: Supabase
  rechaza borrar una tabla entera sin condición y la línea de los intentos de entrada estaba escrita así. Como todo
  va en una sola transacción, no se borró nada.
- Migración 111 (no destructiva): reemplaza `golive_execute` igual que en la 104, con esa línea como `where true`.
  Aplicada en pruebas y en la real. No hay otra línea así en las migraciones.
- Segundo intento: 23 registros y 2 de 2 archivos borrados, sin huérfanos, configuración intacta, COT-0135 como
  próxima cotización; Paso 3 todo en verde. La base de pruebas volvió a DEVELOPMENT.


## Importaciones en bloque (29-dic-2026)

- En Cloudflare (plan gratis) una acción puede hacer como máximo **50 llamadas** a la base de datos. La importación
  de clientes guardaba fila por fila y se cortaba cerca de la fila 23 (visto en el ensayo en pruebas; en la Mac con
  `npm run dev` no pasa porque no hay límite).
- Ahora Clientes y Proveedores/Directorio guardan todo en bloque (`lib/utils/bulk-insert.ts`): ~8 llamadas por
  importación aunque sean cientos de filas. Los ids se generan en la app para enlazar los contactos.
- Regla para lo que venga: en acciones del servidor no hacer llamadas a la base dentro de un ciclo por fila.

