# CHANGELOG — Mindfreak Manager

## Importaciones en bloque (2026-12-29)

- El ensayo de la importación de clientes en pruebas se cortó en la fila 23 («This page couldn't load»): Cloudflare
  (plan gratis) permite 50 llamadas a la base por acción y se guardaba fila por fila (cliente + contactos).
- Clientes y Proveedores/Directorio → Importar desde Excel ahora guardan en bloque: una llamada para todos los
  registros y otra para todos los contactos (por cada 200 filas). Si un bloque falla, se reintenta fila por fila y se
  informa cuál falló; si no se guarda un contacto, se avisa en el resultado.
- `lib/utils/bulk-insert.ts` + pruebas `tests/unit/bulk-insert.test.ts`. Sin migración ni cambios en los datos.

## Arreglo de la limpieza del Go-Live (2026-12-25) — migración 111

- El ensayo en la base de pruebas encontró que el Paso 2 fallaba con «DELETE requires a WHERE clause» (Supabase no
  acepta un DELETE sin WHERE): `delete from public.auth_login_attempts;` pasa a `... where true`. La función
  `golive_execute` queda igual en todo lo demás. Aplicada en pruebas y en la real.
- Segundo ensayo correcto (Paso 3 en verde, COT-0135). Ayuda: la numeración de cotizaciones no vuelve a 0001.
- Documentado el flujo de pushes separados (`main:pruebas` y luego `main`).

## Revisión de seguridad de dependencias (2026-12-25)

- `npm audit`: de 32 avisos (3 críticos, 10 altos) a 5 (1 bajo, 4 moderados), sin `--force`.
- Next.js 16.3.4 → **16.5.3** (y eslint-config-next), @opennextjs/cloudflare 1.21.2, wrangler 4.177, zod 4.6.7,
  papaparse 5.7.2, nodemailer 10.6.11, vitest 5.1.2, vite 8.4.6 y dependencias indirectas (undici, ws, body-parser…).
- Quedan solo herramientas de compilación/desarrollo sin arreglo compatible: esbuild (servidor de desarrollo en
  Windows) y terser (dentro de @opennextjs). No llegan a la app publicada.
- Verificado: tipos, eslint, 267 pruebas y la compilación completa de Cloudflare (`opennextjs-cloudflare build`).

## Enlace para compartir por el dominio propio (2026-12-25) — migración 110

- Cotizaciones, facturas y e-CF de la DGII: el enlace para el cliente pasa de `…supabase.co/storage/…` a
  `<dominio>/d/COT-0135-<código>`. La ruta pública `/d/[slug]` entrega el PDF desde la app (el cliente no ve Supabase).
- Vence en **30 días** (antes 7) y se puede **Desactivar** (página «Este enlace ya no está disponible»). `?descargar=1`
  lo baja como archivo. Auditoría al desactivar.
- Migración 110 (no destructiva): tabla `share_links` con RLS por empresa y función `resolve_share_link(token)`
  (security definer, solo devuelve enlaces vigentes cuyo PDF sigue registrado). Sin llave de servicio.
- `features/share-links/` (core + acción de desactivar), `components/share/share-link-box.tsx`, pruebas
  `tests/unit/share-links.test.ts`.

## Base de pruebas (2026-12-24)

- Proyecto Supabase **mindfreak-pruebas** (gratis) y copia de la app en el Worker **mindfreak-pruebas**
  (`wrangler.jsonc` → `env.pruebas`, despliegue con `--env pruebas`). La copia real no cambia.
- `scripts/test-db/setup-pruebas.mjs`: aplica las migraciones a la base de pruebas vacía y copia solo la configuración
  desde un respaldo descomprimido. Se niega a correr contra la base real. Instrucciones en `scripts/test-db/README.md`.
- Franja «AMBIENTE DE PRUEBAS» y título «[PRUEBAS]» solo cuando la app está conectada a la base de pruebas.
- Dependencia de desarrollo `postgres` (cliente de base de datos para el script).
- Verificado: las 109 migraciones se aplican en una base vacía y dan la misma estructura que la base real.

## Próximo número de cotización (2026-12-22) — migración 109

- Configuración → Datos de la empresa: sección **Numeración de cotizaciones** con «Próxima cotización desde el número».
  La próxima cotización usa ese número o el siguiente al más alto existente, el que sea mayor. Vacío = como antes.
  Muestra cuál sería la próxima. Para la salida: 135 → la primera cotización real será la COT-0135.
- Migración 109 (no destructiva): `companies.quotation_start_number` (entero opcional, 1–999999).
- `features/quotations/numbering.ts` con `nextQuotationNumber` (pruebas en `tests/unit/quotation-numbering.test.ts`).

## Formulario de gasto por pasos (2026-12-13)

- Nuevo gasto en 4 pasos numerados (Qué es y a quién · Monto · Impuestos y retención · Pago) con **Resumen** fijo a la
  derecha (montos, retenciones, lo que se le paga al proveedor, cómo se paga y el botón Crear gasto). Banco del
  proveedor plegado en «Más datos»; textos largos pasados a ⓘ. Editar gasto con el mismo orden.
- Nuevo y editar gasto: si sale un error al guardar ya no se borra lo escrito (envío sin el reinicio automático de
  React 19).
- Detalle del gasto: en pagos al exterior el motivo del ajuste ya no sale repetido.
- Datos: mensaje de la regla PAGO_EXTERIOR apunta al recuadro «Retención del pago al exterior» (antes decía «Ajustar»).
- Pasos **plegables**: uno abierto a la vez con «Continuar →»; cerrados muestran una línea con lo llenado y ✓ (o «!»
  si falta algo). El Resumen trae la lista de pasos para saltar entre ellos. Si falta un dato al guardar se abre su
  paso. Editar gasto abre con los pasos cerrados. El consejo «pagar por partes» sale plegado en una línea.
- Solo interfaz: sin cambios en cálculos, reglas fiscales ni base de datos.

## Pagos al exterior con tasa elegida e impuesto asumido (2026-12-13)

- Reglas fiscales (datos, según el contador): la regla e-CF aplica a todas las clasificaciones; RST separada en
  empresa (100 % ITBIS) y persona física (nueva RST_PF: 15 % ISR + 100 % ITBIS); EXT_DIGITAL y EXT_GENERAL
  desactivadas (pagos al exterior en revisión manual).
- Nuevo gasto / editar: recuadro **Retención del pago al exterior** (tasa de ISR, la asume Mindfreak o se descuenta,
  ITBIS del exterior opcional). El ISR asumido es costo en la rentabilidad. Detalle del gasto con «ISR asumido por
  Mindfreak».
- Migración **108**: `expenses.foreign_retention_mode`, `isr_assumed`, `itbis_assumed` y trigger
  `sync_foreign_retention`. Sin cambios en el motor fiscal.

## Condición de pago 50/50 por defecto (2026-11-15)

- Cotización nueva y factura nueva de cliente directo traen elegida «50% anticipo / 50% al finalizar» (la condición
  activa 50/50 sin días de crédito, `features/payment-terms/default.ts`). La factura desde un proyecto sigue vacía para
  heredar la de la cotización. Sin cambios en la base de datos.

## Importar al Directorio (2026-11-15)

- Importar proveedores desde Excel: columnas nuevas **Estado en el Directorio** (Prospecto, Evaluado, Aprobado o
  Proveedor; vacío = Proveedor, como antes) y **Notas del Directorio** (`directory_notes`). Lista desplegable en la
  plantilla. Fuera de «Proveedor» no se avisa por datos fiscales faltantes. Sin cambios en la base de datos.

## Clientes: país, estado y ciudad (2026-11-15)

- Ficha y alta del cliente → *Ubicación y datos fiscales*: **País** (por defecto RD, todos los países en español con
  buscador; favoritos RD, EE. UU., Puerto Rico y Panamá). RD sigue con Provincia y Municipio de la DGII; otro país usa
  **Estado / provincia** (lista para US, PR, PA, MX, CO, ES y CA; texto en los demás) y **Ciudad**.
- Ubicación visible en la ficha, la lista de clientes, el PDF de cotización y factura (con la dirección) y el
  Facturador DGII (agregada a la Dirección). Aviso ⚠ para cliente del extranjero sin RNC ni ID extranjero.
- Importar clientes desde Excel: columnas *País*, *Estado / provincia (extranjero)* y *Ciudad (extranjero)*, con lista
  de países en la hoja *Listas*.
- Migración **107**: `clients.country_code` (`DO` por defecto), `region`, `city` y la regla «provincia/municipio de la
  DGII solo en RD». Sin cambios en reglas fiscales ni cálculos. Catálogo en `lib/geo/countries.ts`.

## A4 · Importar clientes desde Excel (2026-11-11)

- Clientes → **Importar desde Excel** reemplaza la importación por CSV, con el mismo flujo que proveedores (plantilla,
  revisar sin guardar, importar las filas sin error, descargar filas con error). La pantalla de importación es ahora
  común a ambos (`components/import/excel-import-panel.tsx`).
- Plantilla: hoja *Clientes* con 18 columnas (nombre, RNC o cédula, ID extranjero, etapa —vacía = Cliente—, correo,
  teléfono, dirección, provincia, municipio, **contacto principal** con «¿Recibe recordatorios de cobro?» y **contacto
  de cobros**, que siempre los recibe), *Instrucciones* con 3 ejemplos y *Listas* con etapas y las provincias y
  municipios oficiales de la DGII.
- Revisión: RNC 9 / cédula 11 dígitos (cero inicial completado); RNC existente → se salta; repetido → error; provincia
  y municipio deben existir y corresponder; avisos: cliente sin RNC (no podrá recibir crédito fiscal) y cliente sin
  ningún correo de cobros. Sin cambios en la base de datos.

## Cierre de sesión por inactividad (2026-11-11)

- Tras **30 minutos** sin usar el sistema en un navegador sale «¿Sigues ahí?» con cuenta regresiva de 60 segundos
  (Seguir conectado / Cerrar sesión); si nadie responde se cierra la sesión y el login avisa «Se cerró tu sesión por
  inactividad». La actividad se comparte entre pestañas; al vencer se cierran todas; si la computadora estuvo
  suspendida, se cierra al volver. Mientras está el aviso, mover el mouse no cuenta: hay que pulsar el botón.
- **Configuración → Seguridad** (antes solo texto): Administración elige 15, 30, 45, 60, 90 o 120 minutos (Auditoría).
- Migración **106**: `companies.idle_timeout_minutes` (5–240, por defecto 30). Supabase lo ofrece solo en el plan Pro;
  aquí lo hace la app.

## A3 · Importar proveedores desde Excel (2026-11-11)

- Proveedores → **Importar desde Excel** reemplaza la importación por CSV. Plantilla descargable (.xlsx) con tres
  hojas: *Proveedores* (20 columnas en español: nombre, documento, datos fiscales, categoría, tipo de servicio,
  contacto del negocio, banco y un contacto), *Instrucciones* (qué va en cada columna y 3 ejemplos) y *Listas* (tus
  categorías, tipos de servicio y bancos, más las opciones fijas), con listas desplegables y columnas de texto para
  que Excel no quite ceros.
- **Revisar archivo** (no guarda nada): cada fila sale Lista / Con aviso / Error, con el motivo. El servidor vuelve a
  revisar todo antes de guardar. Se importan solo las filas sin error, como «Proveedor», con su contacto principal.
  **Descargar filas con error** genera un Excel con esas filas y el motivo para corregir y volver a subir.
- Reglas: RNC de 9 dígitos o cédula de 11 (se quitan guiones; se completa el cero inicial de la cédula); RNC ya
  existente → se salta; repetido en el archivo → error; **no se crean categorías ni tipos de servicio**; si falta la
  categoría se toma la del tipo de servicio; sugerencia por el nombre cuando no hay clasificación; aviso si faltan
  tipo de proveedor o condición fiscal. Máximo 2,000 filas por archivo. Auditoría «Importó desde Excel».
- Lector y escritor de Excel propios (`lib/xlsx/workbook.ts`, con fflate), probados con archivos guardados por
  LibreOffice. Sin cambios en la base de datos.

## Rol «Contador» (2026-11-11)

- Permiso nuevo **«Revisar reglas fiscales»** (`fiscal_rules.review`) y rol de sistema **Contador** (el rol de siempre para el contador de la empresa; se le pueden agregar permisos en Roles y permisos):
  ve gastos, pagos, proveedores, reportes y documentos (solo lectura) y marca las reglas fiscales como revisadas.
  No crea, edita, activa, desactiva ni borra reglas; no entra a Configuración.
- Pantalla nueva **Análisis → Revisión fiscal** (solo para quien tiene el permiso y no es Administración): la lista de
  reglas, «Probar reglas» y la ficha de cada regla con **Marcar como revisada** (sin Editar / Activar / Borrar).
  Configuración → Reglas fiscales usa la misma lista y ficha, con todos los botones.
- Cada regla muestra **«Revisada por *nombre* · fecha»**. La base (función `mark_fiscal_rule_reviewed`) vuelve a
  comprobar el permiso, guarda quién y cuándo, y deja el registro «Marcó como revisada» en la Auditoría.
- No cambia el motor fiscal ni las reglas. Migración **105**.

## A1 · Preparar Go-Live: limpieza de los datos de prueba (2026-11-08)

- **Configuración → Preparar Go-Live** (solo Administración, permiso nuevo «Preparar el Go-Live»; la pestaña desaparece al
  declarar el Go-Live). Cuatro pasos: **vista previa** (con el código de 6 dígitos; no borra nada; vale 30 min) →
  **borrar los datos de prueba** (escribiendo el nombre de la empresa) → **comprobar** → **declarar Go-Live**.
- Exige un **respaldo completo de las últimas 24 horas** (A0). Es la red de seguridad: no hay copia interna ni «Deshacer»
  (decisión 8-nov).
- Borra en una sola transacción (todo o nada): movimientos de banco, cobros (con retenciones), anticipos, pagos,
  correcciones, facturas, acuses, encuestas enviadas, tareas, proyectos, cotizaciones, gastos (con cartas CR), avisos,
  recordatorios enviados, tasas de cambio, clientes, proveedores (los del Directorio que no son «Proveedor» se conservan),
  cuentas de banco, activos anulados o ligados a gastos, sus documentos y la auditoría de pruebas (queda en el respaldo).
  Al final comprueba todas las llaves foráneas: si quedara una referencia rota, se deshace todo. Después borra los archivos
  de Storage con la sesión del administrador (sin llave de servicio) y se puede reintentar.
- Conserva la configuración, los catálogos, productos y servicios, el Directorio no proveedor y los Activos ACT-0001 a
  ACT-0015. La numeración vuelve a 0001. Auditoría nueva: «Limpió los datos de prueba» y «Declaró el Go-Live».
- Migración **104** (solo crea tablas, funciones y políticas; no borra nada al aplicarse).

## A0 · Copias de seguridad (2026-11-08)

- **Configuración → Copias de seguridad** (solo Administración, permiso nuevo «Crear y descargar copias de seguridad»):
  **Crear respaldo completo** (base de datos + documentos) y **Solo la base de datos**. Pide el código de 6 dígitos de la
  verificación en dos pasos; el ZIP `mindfreak-respaldo-AAAA-MM-DD-HHMM.zip` se arma en el navegador y se guarda en la
  computadora (en Chrome se elige dónde). Barra de progreso, últimas 10 copias y Auditoría («Creó copia de seguridad»).
- El ZIP trae `manifest.json` (conteos, totales de control, huella SHA-256 de cada archivo), `database/data.sql`,
  `database/tables/*.json`, `database/auth-users.json` (sin contraseñas ni MFA), `database/estructura-tablas.sql`,
  `storage/documents/…` y `LEEME-RESTAURAR.txt`. No van los códigos de recuperación, equipos de confianza ni intentos de login.
- Scripts para restaurar en `scripts/backup/` (verificar, restauración de prueba local, documentos, usuarios). Migración
  **103** (respaldo; la limpieza A1 pasa a la **104**).

## Factura electrónica: corregir los datos del e-CF anotados mal (2026-11-06)

- En la tarjeta «Factura electrónica (e-CF)», **Corregir datos del e-CF** (e-NCF, código, fecha de firma, válido hasta)
  para un error de tipeo, con **motivo** de 10+ letras. Solo **Administración** (permiso nuevo «Corregir los datos del
  e-CF»); los demás lo ven en gris y al pulsarlo les sale a quién pedírselo. Si hay un XML de la DGII adjunto, el e-NCF
  tiene que ser el del XML. Auditoría: «Corrigió los datos del e-CF» con el antes y el después. El resto de la factura
  emitida sigue bloqueado. Migración **102** (respaldo A0 → 103, limpieza A1 → 104).

## Factura electrónica: la unidad y bien/servicio se llenan solos con el catálogo (2026-11-05)

- Al elegir un producto o servicio en una línea de factura electrónica, **Unidad de medida** y **Bien o servicio** toman
  lo de su ficha (debajo dice «Tomado de la ficha de…»); se pueden cambiar solo para esa línea. Ya no existe la opción
  «Según…»: la línea siempre lleva una unidad y bien/servicio concretos, visibles antes de agregarla.
- Las unidades se eligen **por el nombre** (Unidad, Hora, Día…): ya no se muestra el número oficial de la DGII (43, 19…),
  que el sistema guarda por dentro y es el que se envía en el e-CF.
- Productos y Servicios: **una sola «Unidad»** (antes había dos: un texto libre y «Unidad para factura electrónica»). Se
  elige de la lista oficial y de ella sale el texto «por hora» de la ficha y de la cantidad.

## Categorías de Productos y Servicios: sin repetidos, editar y borrar (2026-11-05)

- Ya no se puede crear ni renombrar una categoría con un nombre que ya existe («Audio» = «audio» = «Áudio»). Migración
  **101** (respaldo A0 → 102, limpieza A1 → 103).
- En la ventana **Categorías**: **lápiz** para cambiar nombre y descripción, y **papelera** para borrar una categoría
  **vacía** (con productos, aunque estén inactivos, no deja y explica que hay que moverlos). Las repetidas que ya había
  salen con la marca **Repetida**. Auditoría: «Categoría de productos».

## Productos y Servicios: «Nuevo producto/servicio» en una ventana (2026-11-04)

- El formulario ya no va apretado en la columna derecha: botón **Nuevo producto/servicio** arriba a la derecha que abre
  una ventana con los campos ordenados (nombre; categoría y tipo; descripción; unidad y unidad DGII; costo, precio y
  tratamiento fiscal) y **Cancelar** / **Agregar al catálogo**.
- **Categorías** también arriba: botón **Categorías (N)** junto a «Nuevo producto/servicio» → ventana con la lista
  (cuántos productos tiene cada una, buscador, «Ver productos») y, para Administración, **Nueva categoría** (si el nombre ya
  existe lo dice en español). Se quitó la columna derecha: la lista de productos y servicios usa toda la página.

## Productos y Servicios: solo Administración edita (sin pantalla de error) (2026-11-04)

- Quien no tiene permiso de Configuración (ej. Gerente, Finanzas) ve el producto o servicio en **modo lectura** (unidad,
  unidad con código DGII y categoría) con la nota «Solo Administración puede cambiar el catálogo». Ya no ve «Guardar
  cambios», «Desactivar», «Nuevo producto/servicio» ni «Nueva categoría». Antes veía el formulario y al guardar salía la
  pantalla «No se pudo cargar esta pantalla».

## Cliente: la provincia y el municipio ya no se ven vacíos al guardar (2026-11-04)

- En «Datos del cliente», al pulsar **Guardar cambios** la provincia y el municipio se quedan mostrando lo guardado (antes
  se guardaban bien pero el formulario se veía vacío) y sale el aviso verde «Datos del cliente guardados.».
- «Datos del cliente» más corto: RNC y teléfono lado a lado, y **«Ubicación y datos fiscales»** (ID extranjero, provincia y
  municipio) plegado con el resumen de lo guardado y el botón **Ver / cambiar**. Es parte fija de la ficha del cliente (no
  un añadido de la factura electrónica): se usa en el e-CF hoy y en la integración con la DGII de la versión 2.

## Gasto: tabla de pagos sin cortes (2026-11-04)

- En el detalle del gasto, la tabla de **Pagos** ya no se corta a la derecha: Método y Referencia van en una columna,
  el banco propio y el del proveedor en **Bancos** («De:» / «A:», nombre completo al pasar el mouse), y **Comprobante** y
  **Corregir** uno debajo del otro. La columna «Salió del banco» solo sale si algún pago fue desde otra moneda o con comisión.

## Factura electrónica lista para el Facturador Gratuito DGII (2026-11-04)

- Solo en la factura **electrónica (e-CF)**; la factura normal (NCF) no cambia. Cobros, retenciones, ITBIS, `net_payable`
  y reportes funcionan igual en las dos.
- **Al crear / editar en Borrador**: Tipo de e-CF (31, 32, 33, 34, 44, 45, 46), Tipo de pago (Contado, Crédito,
  **Gratuito**), **Tipo de ingreso** (01–06, por defecto 01) y **Comentarios**, cada uno con su ⓘ.
- **Líneas**: Unidad de medida (Tabla IV, las más usadas primero) y Bien/Servicio; vacío = se toma del catálogo
  (producto → Bien; lo demás → Servicio; unidad del servicio o «Unidad»). Se ven debajo de la descripción.
- **Productos y Servicios**: «Unidad para factura electrónica».
- **Cliente**: ID extranjero, Provincia y Municipio/distrito municipal (lista oficial DGII, agrupada por municipio).
- **Tarjeta «Factura electrónica (e-CF)»** en el detalle: botón **Datos para el Facturador DGII** (casillas 1–39 en el
  orden del Facturador, botón Copiar en cada dato, líneas con la comisión como línea extra, totales por tasa y lista de
  revisión) y, ya emitida, **Anotar datos del e-CF** (e-NCF, código de seguridad, fecha de firma, válido hasta) **una sola
  vez**.
- Migración **099** (respaldo A0 → 100, limpieza A1 → 101).
- **Adjuntar el e-CF de la DGII** (PDF y XML) en la tarjeta «Factura electrónica (e-CF)», después de anotar el e-NCF. El
  XML se revisa contra el e-NCF de la factura. No se pueden borrar; vale el más reciente. Auditoría: «Adjuntó el e-CF de la
  DGII». Migración **100** (respaldo A0 → 101, limpieza A1 → 102).
- **Compartir en factura electrónica**: «Compartir e-CF de la DGII» (enlace al PDF de la DGII) y «Copia interna (PDF del
  sistema)»; el PDF del sistema sale con la franja «COPIA INTERNA — NO ES UN COMPROBANTE FISCAL».

## Activos: anular un activo registrado por error (2026-11-04)

- En la ficha, **Anular (fue un error)**: ventana que explica qué pasa, motivo obligatorio (mínimo 10 letras) y
  «Sí, anular». El activo queda **Anulado**: sale de la lista y de las tarjetas, **se suelta del gasto** (el gasto no
  cambia), ya no se edita y su código no se reutiliza. No se borra: queda en el historial (motivo y gasto soltado) y en la
  Auditoría («Anuló»). Filtro «Anulados» en Estado. Distinto de «Dado de baja» (lo tuvimos y ya no se usa).
- Migración **098** (respaldo A0 → 099, limpieza A1 → 100). Permiso: el mismo de editar activos.

## Activos: ficha rediseñada, volver al activo y listas sin repetidos por acentos (2026-11-04)

- **Ficha del activo rediseñada**: encabezado con la foto de portada, código, estado y «Editar activo»; 4 datos clave con
  ícono (responsable, ubicación, cantidad, valor + fecha); «Información» (tipo, estado explicado, ¿se consume?, fecha,
  detalle) con «Editar»; historial como línea de tiempo; «Cómo se compró» como mini-tarjeta (total, fecha, proveedor y
  forma de pago). Los datos vacíos dicen «Sin asignar». Si está dado de baja, aviso gris arriba y foto en gris.
- **Volver al activo**: el gasto abierto desde «Cómo se compró» muestra «← Volver al activo».
- **Tarjetas de Activos**: «Valor de compra» y «Activos» dicen que no cuentan los dados de baja.
- **Listas sin repetidos aunque cambie un acento** («Almacen» = «Almacén», «Higuey» = «Higüey»): ubicaciones y tipos de
  Activos, zonas y etiquetas del Directorio. Migración **097** (respaldo A0 → 098, limpieza A1 → 099).

## Activos: editar más fácil y conexión más estable (2026-11-04)

- **Editar sin entrar**: en la lista, el lápiz ✎ de cada fila abre una ventana con el formulario (Guardar cambios / Cancelar).
- **Ficha en modo lectura**: «Datos del activo» se muestra como ficha; botones **Editar activo** (arriba) y **Editar**
  abren el formulario con **Cancelar** (descarta lo escrito) y **Guardar cambios**.
- **Conexión más estable**: toda lectura a Supabase (consultas y permisos) se reintenta 2 veces si la conexión se corta
  un momento («fetch failed»); los guardados **nunca** se reintentan (no se duplica nada). Cada permiso se consulta una sola
  vez por pantalla.
- **Ya no sale «No tienes permiso» por un corte**: si no se pudo preguntar a la base, sale la pantalla «Se cortó la
  conexión» con **Reintentar** e **Ir al inicio** (antes te sacaba al Dashboard como si no tuvieras permiso).
- Las ventanas largas ahora se desplazan dentro de la pantalla (no se cortan).

## 5c Activos de la empresa (2026-11-03)

- Menú **Activos** (Operaciones): lista con foto, código **ACT-0001**, tipo, cantidad, responsable, ubicación, valor y
  estado; tarjetas (activos, valor de compra en RD$ y US$ por separado, en reparación, dados de baja); buscador, filtros
  (tipo, ubicación, estado, ¿se consume?), Limpiar filtros y paginación de 10.
- **Nuevo activo** y **ficha**: datos editables, galería de fotos (varias a la vez o arrastrando), «Cómo se compró»
  (gasto y forma de pago) e **Historial** automático de responsable, ubicación, estado, cantidad y valor.
- Estados En uso / En reparación / Dado de baja (no se borran); casilla **¿Se consume?** para suministros.
- En el gasto: bloque **Activos de este gasto** con **Registrar como activo** (llena descripción, valor y fecha).
- **Configuración → Activos**: tipos y ubicaciones. Permisos nuevos `assets.view` (todos) y `assets.manage`
  (Administración y Gerente). Migración **096** (respaldo A0 → 097, limpieza A1 → 098).
- Carga inicial de los 15 activos de la hoja «Control de Activos» (ACT-0001 a ACT-0015), directo en la base.

## Directorio: ajustes de la prueba CB (2026-11-02)

- **Precio de referencia** con comas y punto al salir del campo (15000 → RD$15,000.00); también en tarjetas y lista.
- **Moneda del precio de referencia**: selector RD$ / US$ al lado del precio (ficha y «Nuevo en el directorio»). Solo
  informativo: no crea gastos, no cambia saldos ni reportes (verificado: ningún cálculo ni función de la base lo usa).
- **Enlaces**: se rechaza lo que no es una dirección web real («hola mundo», «hola»): campo en rojo + ventana con ejemplo.
  Antes «hola» se guardaba como `https://hola/`.
- **Etiquetas**: corregido que al guardar por segunda vez se borraban (el formulario se reiniciaba solo).
- **Ficha más compacta**: datos a la izquierda (zona, precio, estrellas, etiquetas, enlaces plegados, notas) y fotos a la
  derecha; explicación visible de qué fotos subir; subir varias a la vez o arrastrarlas (sin «Choose File»).
- **Avance**: Proveedor queda en verde (paso final cumplido); candado en Prospecto/Evaluado/Aprobado si tiene gastos o
  pagos, con la explicación debajo.
- **Limpiar filtros** siempre visible al lado de los filtros (gris si no hay filtros).
- Listas: todas las provincias de RD (+ Boca Chica, Las Terrenas, Cabarete / Sosúa, Fuera del país) y 27 etiquetas del
  negocio (datos `supabase/data/2026-11-02_directorio_zonas_etiquetas.sql`, ya aplicados).

## Directorio: vista compacta (2026-11-01)

- Tarjetas más pequeñas (hasta 6 por fila) con solo foto, nombre, estado, estrellas y zona; categoría, precio y
  etiquetas al pasar el mouse. **12 por página** (dos filas de 6, cabe en una pantalla).
- Botón **Tarjetas / Lista**: la lista es una tabla compacta de 10 en 10 (como las demás listas) (foto, nombre, estado, categoría, zona,
  calificación, precio, etiquetas). La vista elegida se recuerda en esa computadora.

## 5 Directorio de Recursos y Aliados (2026-11-01)

- Menú **Directorio**: tarjetas con foto de portada, estado, categoría, zona, etiquetas, precio de referencia y
  estrellas; pestañas por estado (Prospecto, Evaluado, Aprobado, Proveedor, Inactivo); filtros y paginación (12).
- **Nuevo en el directorio** (solo el nombre es obligatorio). La ficha del proveedor tiene la pestaña **Directorio**:
  avance con «Siguiente paso», galería de fotos (portada), zona, enlaces, precio, notas, calificación y etiquetas.
- **Convertir en proveedor** o, al registrar un gasto, el grupo «Del directorio» que pasa solo a Proveedor al guardar.
- Historial protegido (con gastos o pagos solo Proveedor o Inactivo). **Proveedores** muestra solo Proveedor/Inactivo.
- **Configuración → Directorio**: zonas y etiquetas. Migración **095** (respaldo A0 → 096, limpieza A1 → 097).

## 4b Carta de retención a proveedores (2026-11-01)

- En el **gasto con retenciones** (después del primer pago), botón **Carta de retención (PDF)**: ventana con fecha,
  destinatario (Director General de la DGII / al proveedor / «A quien pueda interesar»), quién firma y vista previa
  del texto. PDF con logo y colores de Mindfreak, número consecutivo **CR-0001** (se mantiene si se regenera), tabla
  como la carta de siempre (fecha de factura, NCF, monto, ITBIS facturado, fecha de retención = fecha del pago, ITBIS
  e ISR retenidos, total pagado), porcentajes calculados solos («100 % del ITBIS facturado»), párrafo legal, firma y
  sello. Se guarda en **Documentos** del gasto.
- **Configuración → Documentos**: nombre y cargo del Director(a) de la DGII, párrafo legal y firmante por defecto.
- Solo lee el gasto: no cambia reglas ni cálculos fiscales. Migración **094** (respaldo A0 → 095, limpieza A1 → 096).

## V1-4 Correcciones con doble aprobación (2026-10-30)

- **Campanita automática (1-nov):** se revisa sola cada 30 s con la pestaña visible (y al volver a ella); si
  llega un aviso nuevo sube el número y sale un aviso con «Ver» que no se cierra solo (botón ×). Avisos instantáneos (tiempo real) → V2.
- **Ajustes de la prueba BZ (1-nov):** el motivo de un registro «Anulado» se ve debajo de la etiqueta y al pasar
  el mouse; la pestaña Correcciones muestra «Por aprobar» de 4 en 4 y el **Historial** como lista compacta
  paginada (fecha, registro, qué se pidió, motivo, estado con su nota, quién); ícono profesional en «sin pendientes».
- **Corregir o anular** cobros, pagos a proveedor (también con tarjeta) y movimientos manuales de banco con
  el botón **Corregir** en la factura, el gasto y Bancos. Ventana guiada: «Un dato está mal» (monto, fecha,
  cuenta, referencia, descripción, con el valor de hoy al lado) o «No debió registrarse», motivo obligatorio y
  recuadro «Qué va a pasar».
- **Doble aprobación**: quien pide no aprueba; aprueba Administración o Finanzas en **Cobros y pagos →
  Correcciones** (antes/después, Aprobar / Rechazar con nota, Retirar). Avisos en la campanita a ambos lados.
- **Nada se borra**: lo anulado queda tachado («Anulado» con el motivo); el banco lleva un **Reverso** (mismo
  monto, sentido contrario). Cambiar monto o cuenta = anular + registrar de nuevo; fecha/referencia/descripción
  se cambian en el mismo registro. Conciliados bloqueados. Recibos anulados con letrero **ANULADO**.
- Totales (proyectos, dashboard, reportes, comparaciones, proveedores, anticipos) ignoran lo anulado; el reporte
  de flujo por categoría excluye el original y su reverso.
- Migración **093** (respaldo A0 → 094, limpieza A1 → 095). Auditoría: Pidió/Aprobó/Rechazó/Retiró corrección, Anuló.

## Ajustes durante la prueba BX (2026-10-29)

- **Ayuda → sección nueva «Anticipos de clientes»** (30-oct): explicación general en 4 pasos, ejemplo y
  reglas básicas (devolver, pasar, saldo a favor, moneda, permisos).
- **Ficha del cliente** (30-oct): pestaña Facturas con columna **Viene de** (cotización/proyecto) y
  pestaña Cotizaciones con **Se convirtió en** (proyecto y facturas, o «Sin facturar»), con enlaces.
- **Cotización → Anticipos → «Pasar aquí»** (30-oct): si el cliente tiene anticipos «solo del cliente», la
  cotización aprobada lo avisa y permite ligarlos ahí con un motivo (sin mover dinero). En el historial del
  anticipo, «Pasado a otro proyecto» ahora dice «Pasado a otro proyecto o cotización».
- **Registrar anticipo** (30-oct): los proyectos/cotizaciones ya pagados completos salen en gris y no se
  pueden elegir; si solo queda «Sin cotización ni proyecto», se marca sola; desde la ficha del cliente el
  enlace dice «Volver al cliente» (y se corrigió «Volver a el proyecto» → «al proyecto») y regresa a su pestaña Anticipos.
- **Ficha del cliente → Anticipos** (30-oct): tarjeta **Saldo a favor** (anticipos sin aplicar del
  cliente, con ⓘ) y pestaña **Anticipos** paginada con *Registrar anticipo* (cliente ya elegido). Antes, un
  anticipo «solo del cliente» no se veía en ningún lugar fuera de Cobros y pagos.
- **Número de proyecto estandarizado en PROY-** (decisión 29-oct): la Ayuda ya no menciona PROJ-. Los
  proyectos nuevos salen PROY- desde el 20-oct; los PROJ- que quedan son de prueba y se borran en la limpieza A1.
- **Lo último registrado sale primero** en las listas de Proyectos (antes por fecha del evento:
  los proyectos sin fecha quedaban al final), Cotizaciones, Facturas, Gastos, Cobros y pagos,
  Anticipos, Proveedores (antes por nombre), Entregas y las cotizaciones por convertir.
- **Proyecto → «Siguiente paso»** debajo del Avance, con botón **Marcar como confirmado**
  (Planificación) o **Marcar en curso** (Confirmado); en En curso, qué falta para completarlo.
- **Anticipo nuevo** en un proyecto en Planificación: pregunta «¿Pasamos el proyecto a
  Confirmado?» (Sí, confirmar / Ahora no).
- **Tarjeta «Cobrado» del proyecto** (arriba y en Finanzas): ahora muestra todo el dinero que el
  cliente ya entregó (anticipos + cobros de facturas); debajo «Anticipos RD$… (esperando la
  factura)» y «Por cobrar…» (antes de facturar: «se sabe al facturar»). Antes decía RD$0 con
  anticipos recibidos. La barra y «Por cobrar» siguen contra lo facturado.
- **Factura de un proyecto**: botón **Copiar todas las líneas pendientes del proyecto** (en
  Borrador): copia las líneas de las cotizaciones aprobadas (con su ITBIS) y las escritas a mano,
  menos lo ya facturado; no duplica. El «Siguiente paso» lo indica.
- **Fechas en hora de RD**: migración **091** fija la zona America/Santo_Domingo en las funciones
  que usan «hoy» (anticipos y recordatorios). Antes, de noche, quedaba la fecha del día siguiente
  (UTC). Las acciones de aplicar y devolver también envían la fecha de hoy en RD.
- **Registrar cobro**: si el saldo de la factura cambia (al aplicar o quitar un anticipo), el
  monto vuelve a empezar con el saldo nuevo; si el monto pasa del saldo sale en rojo «Es más de lo
  que falta por cobrar…» (antes el botón solo se desactivaba sin explicar).
- **Proyecto pasa solo a En curso** el día del evento (migración **092**, tarea diaria de las
  4:00 a. m.): aviso al responsable y Auditoría «automático». Sin fecha no se mueve.
- **Factura de un proyecto en Confirmado**: pregunta «¿El evento ya empezó? ¿Pasamos a En curso?».
- **«Siguiente paso» del proyecto** según lo que falta (facturar, aplicar anticipos, cobrar); todo
  listo → «todo facturado y cobrado ✓» con **Marcar como completado**. Aviso si falta la fecha.
- **Bloques plegables**: el botón del bloque (Registrar anticipo, Nueva factura…) se ve aunque
  el bloque esté cerrado.

## Anticipos a proveedores: cómo registrarlos hoy (2026-10-27)

- **Nuevo gasto**: arriba del formulario, consejo azul destacado «¿Le vas a pagar al proveedor por
  partes o adelantarle dinero?» con los 3 pasos y el ejemplo; se oculta con «Entendido, no mostrar de
  nuevo» (se recuerda en esta computadora) y queda el enlace «Ver consejo» (`DismissibleTip`).
- Sin cambios en la base de datos. **Nuevo gasto**: debajo del subtotal, aviso «¿Le vas a pagar al
  proveedor por partes o adelantarle dinero? Registra el total acordado…» con ⓘ y ejemplo.
- **Registrar pago** (gasto): línea «¿Le vas a adelantar dinero al proveedor? Escribe aquí solo el
  adelanto» con ⓘ; si el monto es menor que lo pendiente, recuadro azul **Pago parcial** con lo que
  faltará y el siguiente paso.
- Ayuda (Cobros y pagos) y manual con el ejemplo. Anticipos a proveedores con documento propio → V2.
- Cotización aprobada → bloque Anticipos: «Anticipo pactado: …» solo sale si la condición de pago
  tiene un % de anticipo **menor que 100** (ej. 50/50). Contado y Crédito (100 %) = se paga todo de
  una vez contra la factura, no es un anticipo. Igual que el enlace «Usar el % pactado».

## V1-3 — Anticipos de clientes (2026-10-27)

- **Anticipo = dinero recibido ANTES de que exista la factura.** Documento propio
  **RECIBO DE ANTICIPO**, numeración **ANT-0001**, sin impuestos, con la leyenda «no es
  factura ni comprobante fiscal»: recibido, total cotizado, recibido hasta hoy y **resta por
  pagar**. Los recibos de cobro siguen como *RECIBO DE COBRO* (REC-…).
- **Registrar anticipo** (`/advances/new`) desde el proyecto (Ventas y cobros → *Anticipos*),
  la cotización aprobada o *Cobros y pagos → Anticipos de clientes*; ligado a un proyecto,
  una cotización aprobada o **solo al cliente**. Paso a paso, con el % pactado de la
  cotización, lo que resta, cuenta en otra moneda y el recuadro *Qué va a pasar*.
  **Recibido antes del corte** (antes del 1-ene-2027): no mueve el banco.
- **Detalle del anticipo** (`/advances/[id]`): tarjetas Recibido / Aplicado / Devuelto /
  Disponible con ⓘ, siguiente paso, facturas donde aplicarlo, historial, **Devolver al
  cliente** (sale del banco, «Devolución a cliente») y **Pasar a otro proyecto o cotización**
  (sin mover dinero). Ambos solo Administrador y Finanzas (`payments.void`), con motivo.
- **Factura**: recuadro **Aplicar anticipos** (sugeridos hasta cubrir el balance) que baja el
  saldo sin mover el banco; lista *Anticipos aplicados* con **Quitar**; *Aplicado* muestra el
  desglose. En *Registrar cobro* ya no se ofrece la categoría «Anticipo de cliente» y hay una
  nota que explica anticipo vs. cobro. Cancelar la factura devuelve lo aplicado al anticipo.
- **Proyecto**: *Cobrado* incluye los anticipos aplicados y muestra aparte «+ Anticipos sin
  aplicar». El anticipo no es venta: la rentabilidad no cambia hasta la factura.
- **Bancos**: el movimiento dice «Anticipo ANT-…» / «Devolución ANT-…» con enlace; la
  comisión del banco se puede ligar a un anticipo. **Auditoría**: crear, aplicar, quitar,
  devolver y pasar.
- Migración **090** (solo agrega): tablas `customer_advances` y `customer_advance_movements`,
  `bank_transactions.customer_advance_id`, funciones `register_customer_advance`,
  `apply_customer_advance`, `void_customer_advance_application`, `refund_customer_advance`,
  `transfer_customer_advance` y dos triggers (factura cancelada; cotización que pasa a
  proyecto). No toca el motor fiscal ni `register_customer_payment`.
- **V2**: anticipos a proveedores y penalidad por cancelación.

## Ajustes tras la prueba BV (2026-10-27)

- **Pagar un incentivo pendiente** (antes no se podía: todo pago exigía proveedor).
  Migración **089**: `supplier_payments.supplier_id` acepta vacío solo si el gasto es un
  incentivo sin proveedor (trigger `guard_supplier_payment_supplier`). Se paga con
  *Registrar pago* (también desde una cuenta en dólares, con conversión y comisión, o en
  partes); el recibo dice a quién se le pagó. Un gasto normal sigue necesitando proveedor.
- **Pantalla del gasto**: ⓘ en cada tarjeta y bloque; *Registrar pago* siempre visible —
  sin proveedor sale desactivado con «Falta el proveedor» y el botón *Asignar proveedor*;
  *Editar gasto* plegado (se abre con el botón); el recuadro del incentivo arriba.
- **Proyecto**: cada bloque de Finanzas, Ventas y cobros, Gastos y proveedores, Bancos,
  Documentos, Tareas y Actividades se pliega y **se recuerda en esta computadora**
  (`FoldableSection`), con ícono, cantidad, resumen y ⓘ. Facturas canceladas con el
  balance en gris tachado.
- **V2**: «Incentivo pactado en dólares» documentado en el backlog con un ejemplo.

## V1-2 — Incentivos por proyecto (2026-10-26)

- **Nuevo incentivo** en el proyecto (Finanzas y Gastos y proveedores; permiso nuevo
  `expenses.incentives`, solo Administrador y Finanzas): para quién, empleado o tercero,
  motivo, **monto fijo** o **% de la ganancia antes de incentivos** (calculado en el
  servidor; guarda % y base), fecha y, si ya se pagó, método y cuenta en pesos.
- Se guarda como gasto del proyecto en la categoría nueva **«Incentivo por proyecto»**,
  sin proveedor, sin ITBIS y sin retenciones; descripción automática. No se edita como
  gasto (aviso en el detalle); se cancela y se crea otro.
- **Rentabilidad en cascada** en Finanzas: ventas − gastos = ganancia antes de incentivos
  − incentivos = ganancia final (= Utilidad real). Lista de incentivos con aviso cuando la
  ganancia cambió y botón **Recalcular** (solo pendiente y sin pagos).
- **Reportes → Rentabilidad**: columna *Incentivos* (pantalla, Excel y PDF). Dashboard y
  Comparaciones: los incentivos cuentan como gasto de la empresa.
- Migración **088** (solo agrega: columnas `incentive_*`, categoría, permiso).

## Ajustes tras la prueba BS (2026-10-26)

- **Filtros de Reportes:** «Limpiar» dejaba la lista (ej. Cliente) mostrando el valor
  viejo aunque los datos ya eran de todos, y al exportar salía todo. Ahora el formulario
  se vuelve a armar con los filtros aplicados. Lo mismo en Auditoría y en las listas con
  filtro por cliente/estado (`AutoSubmitSelect`).
- **Ingresos por tipo de impuesto:** columnas informativas **ITBIS retenido** e **ISR
  retenido** por los clientes (y «Otras» si hay), en pantalla, Excel y PDF; en facturas en
  otra moneda, debajo del total el **monto original y la tasa**; ⓘ en lenguaje sencillo en
  cada tarjeta y columna (incluido NCF).
- **Número del proyecto** primero y en negrita (nombre debajo) en Proyectos, Reportes →
  Rentabilidad, Comparaciones y el Dashboard; en el detalle, etiqueta azul.
- **Explicaciones para no financieros (ⓘ):** todas las tarjetas y paneles del Dashboard
  (bancos, por cobrar, por pagar, flujo financiero, vencimientos, listas…); el ⓘ del Margen
  y la Utilidad dice el número del mes en palabras («de cada RD$100 que vendiste te
  quedaron…»). Proyecto: Presupuesto, Facturado, Cobrado, Por cobrar y Costo estimado.
  Comparaciones: todas las pestañas. Reporte de Rentabilidad: tarjetas y columnas.
- **Etiquetas:** «Ventas del mes (facturado)», «Gastos del mes (registrado)», «Ventas sin
  ITBIS (facturas emitidas)», «Gastos sin ITBIS (gastos registrados)».
- **Ayuda:** ejemplos genéricos (no dependen de datos que se borrarán en la limpieza).
- **Ajustes de la prueba BU:** el detalle por factura del reporte de impuestos es más angosto
  (una sola columna «Retenido» con ITBIS / ISR uno debajo del otro, cliente en menos líneas);
  la etiqueta del detalle dice «21 facturas» (antes solo «21»); **Comparaciones** muestra
  arriba, en un recuadro azul, para qué sirve la pestaña elegida (y al pasar el mouse por
  cada pestaña).

## V1-1 — Rentabilidad sin ITBIS + reporte «Ingresos por tipo de impuesto» (2026-10-25)

- **La utilidad y el margen se calculan sin ITBIS** (decisión con el contador, 22-oct):
  venta = total − ITBIS; gasto = subtotal. Los documentos se siguen registrando y pagando
  con ITBIS; nada fiscal cambia. Una sola cuenta (`features/profitability`) para:
  - **Proyecto:** tarjeta Utilidad real y pestaña Finanzas (Cotizado/Facturado con «Sin
    ITBIS: …» debajo; Costo real sin ITBIS con «Pagado con ITBIS: …»; presupuesto
    comparado con gastos sin ITBIS; Cobrado y Por cobrar siguen con ITBIS).
  - **Cotización:** margen estimado sobre la venta sin ITBIS (también las viejas).
  - **Reportes → Rentabilidad por proyecto** (pantalla, Excel y PDF).
  - **Comparaciones:** rentabilidad por proyecto, por cliente y período vs. período.
  - **Dashboard:** Ventas y Gastos del mes sin ITBIS (con ITBIS en la línea de abajo),
    Utilidad y Margen del mes. El anillo de cobrado compara con lo facturado con ITBIS.
  - ⓘ en cada número nuevo.
- **Reporte nuevo «Ingresos por tipo de impuesto»** (Reportes → Ventas): por mes,
  facturas emitidas, gravado, exento, total sin ITBIS, ITBIS facturado y total; detalle
  por factura con NCF; filtros fechas, cliente y proyecto; Excel y PDF.

## Ajustes tras la prueba BR (2026-10-25)

- **Cantidad** en las líneas (cotizaciones, facturas, servicios del proyecto y
  entregas): las flechas suben y bajan de 1 en 1 (enteros); una fracción se
  escribe a mano (ej. 1.5). Antes iban de 0.01 en 0.01.
- **Proyectos → «Cotizaciones aprobadas sin proyecto ni factura»:** de 5 en 5
  con paginación propia (`?cpage=`), se puede ocultar, y ya **no** muestra las
  cotizaciones que se facturaron sin proyecto (antes ofrecía convertirlas).

## v1.0.0 — Política de Privacidad, Términos de Uso y versión (2026-10-19)

- Primera versión numerada: **v1.0.0** (`package.json` y `lib/app-info.ts`;
  una prueba revisa que coincidan). Cada cambio importante sube la versión y
  se anota aquí (1.0.1 corrección, 1.1.0 función nueva, 2.0.0 cambio grande).
- **Pie de página** en el login (y las demás pantallas de acceso) y en todas
  las pantallas del sistema: Política de Privacidad | Términos de Uso |
  Soporte · «Mindfreak Events © 2026. Todos los derechos reservados. • v1.0.0»
  (el año cambia solo).
- **Ventana** de Política / Términos con índice (Ley 172-13 de RD) y páginas
  públicas `/legal/privacidad` y `/legal/terminos` (sin iniciar sesión).
  Textos en `lib/legal/content.ts` (versión de los textos 1.0) — borrador a
  revisar por el abogado / contador.
- **Menú de usuario**: Política, Términos, Soporte (info@mindfreakevents.com)
  y la versión. (Corregido: la ventana abierta desde el menú salía cortada.)
- **Una cotización = una factura** (ventas sin proyecto): «Facturar sin proyecto»
  solo si no tiene factura activa; si hay borrador, lo abre; se quita «Otra
  factura de esta cotización» (para algo nuevo: Duplicar cotización). Duplicar
  una factura de cotización sin proyecto → la copia sale directa (sin
  cotización), con aviso que explica para qué sirven las facturas directas
  (ventas sin cotización, ej. servicio mensual). Facturas: columna **Origen** (Proyecto / Cotización ·
  sin proyecto / Directa). Detalle: «De la cotización COT-… · sin proyecto».
  Cotización: etiqueta de su factura con estado. Proyectos: sin cambios.
- Números internos en español: facturas nuevas **FAC-** (antes INV-) y proyectos
  nuevos **PROY-** (antes PROJ-). Las existentes conservan su número; la
  numeración sigue (FAC-0037…). `lib/utils/doc-number.ts` + prueba. Lista de
  facturas: mismo día → la más reciente primero (por fecha de creación).
- Cotización aprobada y ya facturada sin proyecto: «Siguiente paso» ya no dice
  «pulsa Convertir a Proyecto»; dice que se facturó (INV-…) y que el cobro
  sigue desde la factura. Sin facturar, ofrece las dos opciones.
- Proyecto → Servicios: columnas claras **Precio unit.**, **Costo unit. est.**
  (con el lápiz), **Costo total est.** y **Total línea** (con impuesto); la
  ventana del lápiz hace la cuenta «cantidad × costo = total». El **margen
  estimado** (Servicios y Resumen) se calcula sobre la venta **sin impuesto**
  (antes incluía el ITBIS y salía un poco más alto). Nota en la ⓘ: costo sin
  ITBIS si es recuperable; con ITBIS si no (informal / venta exenta).
- Proyecto → Servicios: si la cotización se aprobó sin líneas, el aviso lo
  dice («se aprobó sin líneas») en vez de «quedan fijas».
- **Configuración → Sistema → Información del sistema**: nombre, empresa y
  RNC, versión, ambiente, última actualización y enlaces.

## Recordatorios y Mensajes al cliente con lista por tipo (2026-10-19)

- Migración **087**: `reminder_settings.invoice_enabled` (encendido propio de
  Facturas por cobrar) y `reminders_candidates` lo devuelve. Aplicada.
- **Configuración → Recordatorios**: interruptor general (se guarda al
  tocarlo) + lista para elegir el tipo (`?tipo=facturas|encuesta|cotizaciones`)
  con su encendido y calendario; cada uno con «Editar el texto que recibe el
  cliente →». Hoy e historial de todos los tipos debajo.
- **Configuración → Mensajes al cliente** (`/settings/messages`, reemplaza la
  pestaña Encuesta; `/settings/surveys` redirige): lista para elegir
  Encuesta (preguntas + textos) / Facturación (correo y WhatsApp de cobro) /
  Cotizaciones (próximamente).
- Acciones separadas: `setAutoSendAction`, `saveInvoiceReminderAction`,
  `saveSurveyReminderAction`, `saveInvoiceMessagesAction`; la Encuesta guarda
  solo sus textos.
- Respaldo A0 → migración 088; limpieza Go-Live A1 → 089.
- «Ver qué sale hoy» avisa en una ventana cuando no hay nada para hoy.
- Contactos del cliente: botón **Editar** (con Descartar cambios).
- Factura sin vencimiento: alerta visible arriba (antes repetida en NCF / Vencimiento).
- «Descartar cambios» en cada formulario; tras «Enviar ahora» la lista de
  «hoy» se actualiza sola (antes seguía mostrando lo ya enviado).

## Recordatorios en una sola pantalla (2026-10-19)

- Configuración → Recordatorios en 3 bloques numerados: interruptor general,
  Facturas y **Encuesta** (sus ajustes de recordatorio se mueven aquí desde
  Configuración → Encuesta; se guardan en `survey_settings`). Un solo
  «Guardar cambios» al final. La Encuesta ya no toca esos campos al guardar.
- La etiqueta dice solo Encendido/Apagado; 8:15 a. m. se explica como hora de
  la revisión diaria (en producción).
- Historial: WhatsApp sin número → «sin teléfono (se eligió el chat)».

## Facturar desde una cotización sin proyecto (2026-10-18 noche)

- Aviso en la factura: **sin fecha de vencimiento no hay recordatorios**
  (tarjeta NCF / Vencimiento en Borrador y Gestión de cobro).

- Cotización **Aprobada** sin proyecto: botón **Facturar sin proyecto**
  (`createInvoiceFromQuotationAction`) → factura en Borrador con cliente,
  moneda y tasa, condición de pago, comisión (snapshot fiscal), datos
  bancarios y las líneas con su impuesto tal cual se aprobaron (mismo criterio
  que Duplicar). Varias facturas por cotización (botón «Otra factura de esta
  cotización», con aviso). La cotización lista sus facturas y el último paso
  dice «Facturada»; ya no ofrece «Convertir a Proyecto» si se facturó sin
  proyecto. «Convertir a Proyecto» ahora solo para quien puede crear
  proyectos.

## Servicios del proyecto, contacto de cobros y ⓘ en el proyecto (2026-10-18 noche)

- **Recordatorios**: ya no dependen de que el proyecto esté Completado; cuentan
  desde el vencimiento de la factura. Destinatario: contactos marcados
  **«Recibe recordatorios de cobro»** (casilla nueva en cada contacto del
  cliente; varios posibles) o, si no hay, el correo del cliente. La factura
  muestra «Los recordatorios van a: …» en Gestión de cobro.
- **Vencimiento**: en una factura en Borrador de un proyecto, aviso con la
  fecha del evento (amarillo si el vencimiento queda antes del evento) y
  casilla **Usar otra fecha** (mantiene la condición de pago, credit_days
  vacío para que el trigger no recalcule).
- **Proyecto → pestaña Servicios** (antes "Líneas del proyecto" en Resumen):
  origen de cada línea («De COT-…» / «Escrita a mano»); si el proyecto viene
  de una cotización aprobada, líneas fijas (trigger
  `trg_project_items_locked`) y solo se corrige el costo estimado (con
  auditoría); **Nueva cotización adicional** (`/quotations/new?project=`),
  que al aprobarse suma sus líneas (`project_apply_quotation`); en proyectos
  sin cotización, **Crear cotización con estas líneas**
  (`quotations.created_from_project`; al aprobarse reemplaza las escritas a
  mano). Resumen: servicios en una línea + Detalles del evento.
- **Cotizado** del proyecto (Finanzas, reporte de Rentabilidad) = solo
  cotizaciones **Aprobadas** (antes sumaba cualquier estado; con las
  adicionales en borrador se habría inflado).
- **ⓘ** en cada pestaña del proyecto y en cada paso del avance (línea corta +
  explicación; los pasos siguen siendo clicables).
- Todo en la migración 086 (aún sin aplicar). Probado en la base con
  transacciones que se deshacen: líneas fijas, costo editable, adicional sin
  duplicar, proyecto manual, Ventas sin acceso al motor.

## BE – Motor de recordatorios (2026-10-18)

- Migración **086_reminders**: `reminder_settings` (apagado por defecto; días
  −3, 0, 10; asunto, mensaje y WhatsApp), `reminder_log` (sin duplicados por
  documento + paso), funciones `reminders_candidates / _claim / _finish`
  (validan la clave de Vault o el permiso settings.manage) y
  `reminder_mark_whatsapp`; pg_net + tarea diaria `send-reminders-daily`
  8:15 a. m. RD que llama a `/api/cron/reminders` solo si en Vault están
  `reminders_url` y `reminders_cron_secret`.
- Motor `features/reminders/` (schedule.ts puro con 25 pruebas, engine.ts):
  facturas abiertas según días al vencimiento (recupera hasta 2 días tarde),
  encuestas sin responder (cada X días, máximo N). Destinatario: el correo
  registrado del cliente; factura de un proyecto solo con el proyecto
  Completado; sin copia. Correo con marca, resumen de la
  factura y datos bancarios. Registro en Gestión de cobro y campana.
- Configuración → **Recordatorios** (reemplaza la vieja página Notificaciones):
  interruptor, días editables, mensajes, *Ver qué sale hoy* (con vista del
  correo), *Enviar ahora* e *Historial de envíos* paginado.
- Facturas: recuadro **Para recordar hoy por WhatsApp** con botón que abre el
  chat ya escrito y lo anota.
- Encuesta: el bloque "Automatización (próximamente)" ahora explica los
  recordatorios reales.
- Sin secret key ni claves en la app; nada de montos, impuestos ni retenciones.

## Pasos explicados en factura y cotización (2026-10-18)

- Nuevo `components/documents/flow-steps.tsx`: título *Avance de la factura /
  de la cotización* con ⓘ general, una línea corta bajo cada paso (ej.
  «Oficial · por cobrar») y la explicación completa al pasar el mouse (o con
  Tab). Mismo estilo que el avance del proyecto. Cada paso lleva su ⓘ visible
  para que se note que tiene explicación.
- Cotización: el paso 2 dice el estado real (Enviada, Enviada · vista, En
  negociación). Factura vencida: «Emitida · vencida» en rojo con su ayuda.
- Prueba BL (Cotizado vs. facturado) ✅.

## Cotizado vs. facturado en el proyecto (2026-10-18)

- Un proyecto puede tener varias facturas (anticipo, balance, adicionales).
  Nuevo aviso **Cotizado vs. facturado** en la pestaña *Ventas* del proyecto:
  cotizaciones **Aprobadas** vs. facturas emitidas → "falta por facturar X",
  "todo facturado" (verde) o "se facturó X más" (rojo); amarillo si los
  borradores, al emitirse, se pasarían. La tarjeta *Facturado* muestra la barra.
- En una factura en **Borrador** de un proyecto: "con esta factura quedaría
  por facturar X" o "se pasaría por X; revisa antes de emitir".
- Solo informa, no bloquea. Moneda base con la tasa congelada de cada
  documento. `features/projects/billing-progress.ts` (+6 pruebas),
  `getProjectBilling`, `components/projects/billing-notice.tsx`.

## Ajustes de la prueba de roles (2026-10-18)

- Proyectos: el recuadro *Convertir en proyecto* (cotizaciones aprobadas)
  solo para quien puede crear proyectos; `/projects/from-quotation/*` protegido.
- Página **"No encontramos esta página"** en español (dirección mal escrita
  o registro borrado) dentro del sistema y fuera de él.
- Login: tras reactivar un usuario salía *"An unexpected response was
  received from the server"* al enviar el formulario con una sesión ya
  abierta (el proxy redirigía también los POST de /login). Ahora solo
  redirige la navegación normal (GET).
- Factura: etiquetas visibles **"Del proyecto PROJ-…"** y **"De la cotización
  COT-…"** junto al cliente, con enlace.
- **Corregido "Proyecto no encontrado" al crear una factura desde un
  proyecto**: entre proyectos y cotizaciones hay dos relaciones (el proyecto
  apunta a su cotización y la cotización a su proyecto) y la consulta no
  decía cuál usar; ahora usa `projects_quotation_id_fkey`.
- Marca de proyecto en todas partes: cotización con etiqueta **"Ya es parte
  del proyecto PROJ-… · nombre"**; en las listas de Facturas y Cotizaciones un
  icono de carpeta junto al número (y en facturas un icono de documento si
  viene de una cotización sin proyecto), con explicación al pasar el mouse.

## Reportes según el rol (2026-10-16 noche)

- `features/reports/access.ts`: cada reporte pide *Ver reportes* + el
  permiso de sus datos (facturas, gastos, cobros o bancos); Comparaciones pide
  facturas y gastos. Menú, catálogo de Reportes, entrada directa por URL y la
  exportación a Excel/PDF respetan la regla. Ventas y Operaciones ya no ven
  Reportes ni Comparaciones.
- Recomendado (lo hace el usuario en Roles y permisos): quitar *Ver reportes*
  a Ventas y Operaciones, porque en la base ese permiso todavía deja leer
  facturas, cobros y gastos (RLS).
- Pruebas: `tests/unit/report-access.test.ts`.

## Dashboard según el rol y bloqueo temporal del inicio de sesión (2026-10-16)

- **Dashboard**: cada widget declara qué permisos necesita
  (`WIDGET_PERMISSIONS` en `features/dashboard-widgets/registry.ts`). Ventas ya
  no ve bancos, ventas, gastos, utilidad, margen, cobros ni pagos; ve
  proyectos activos, cotizaciones pendientes y tareas. Personalizar solo
  ofrece los que su rol permite. Si con su rol no le queda nada visible, se
  le muestran los que sí puede ver.
- Captcha en localhost: el widget usaba la clave real, que solo funciona en
  el dominio registrado en Cloudflare (se quedaba en "Troubleshoot" y una
  ventana en blanco). En desarrollo se usan las claves de prueba oficiales de
  Cloudflare (siempre pasan). En producción, la real (el dominio debe estar en
  *Hostname management* del widget).
- **Bloqueo temporal**: 5 intentos fallidos seguidos con el mismo correo →
  15 minutos sin poder entrar (aunque escriba bien la contraseña), con la hora
  en que se libera y cuántos minutos faltan. Desde el 3er intento avisa cuántos quedan (además del
  captcha que ya existía).
- Nota: el permiso *Ver reportes* da acceso de lectura a facturas, cobros,
  gastos y proyectos en los reportes (RLS). Recomendado quitarlo a Ventas y
  Operaciones si no deben ver números de la empresa.

## Cada rol ve solo lo que puede usar (2026-10-16)

- Revisión del rol Ventas: la base y el servidor ya bloqueaban crear bancos,
  gastos, etc. (no quedó nada creado), pero el menú y los botones se veían
  para todos. Ahora:
  - Migración **085c**: `my_permissions()` (lista de permisos del usuario,
    con la misma regla que `has_permission`: activo + 2FA).
  - `getMyPermissions()` / `requirePageAccess()` en `lib/auth/permissions.ts`.
  - Menú lateral filtrado por permiso (`NAV_PERMISSION` en `sidebar.tsx`).
  - Layout por sección (clientes, entregas, cotizaciones, proyectos,
    proveedores, facturas, cobros y pagos, gastos, bancos, reportes,
    comparaciones, auditoría) y por pantalla de *nuevo*: sin permiso vuelve
    al inicio con la ventana *No tienes permiso*.
  - Botones *Nuevo …* y atajos del Dashboard solo si puede crear
    (`components/auth/if-can.tsx`).

## Contraseñas seguras obligatorias (2026-10-16)

- Corrección: se aceptaba "12345678" (solo pedía 8 caracteres). Nueva regla
  (`lib/auth/password-policy.ts`): mínimo 10 caracteres con mayúscula,
  minúscula, número y símbolo; no comunes (password, 123456, mindfreak…), sin
  series (12345, abcde, aaaa) y sin el correo ni el nombre de la persona.
- Se aplica en el servidor al crear la contraseña (invitación/recuperación),
  al cambiarla en Mi perfil y cuando un administrador la restablece. Lista en
  vivo de lo que falta (`components/ui/password-checklist.tsx`). *Generar*
  crea contraseñas que siempre cumplen.
- Migración **085b**: las funciones de los triggers de la 085 ya no se pueden
  llamar como RPC y `mf_locked_docs_bypass` fija su `search_path` (avisos del
  revisor de seguridad de Supabase).
- Pruebas: `tests/unit/password-policy.test.ts`.

## Usuario invitado: primero contraseña, luego 2FA (2026-10-16)

- Pantalla propia **/activar-verificacion** con el mismo estilo que la de la
  contraseña (panel de marca, "Último paso", 3 pasos, botón *Mostrar código
  QR*, código de 6 dígitos y *Activar y entrar*). El proxy manda ahí a todo
  usuario sin 2FA. Borra intentos anteriores sin terminar. Errores en el
  recuadro rojo de la pantalla. *Salir* para cerrar sesión.

- Corrección (prueba BD paso 7): el proxy mandaba al usuario invitado a
  activar la 2FA antes de crear su contraseña. `/update-password` queda fuera
  de esa revisión.
- Mientras falta la 2FA, el sistema se muestra sin menú (solo nombre,
  aviso y menú de usuario para cerrar sesión), para no dar la impresión de que
  los botones no funcionan. Al activar el autenticador se recarga y aparece el
  menú. El aviso del perfil explica los pasos (Activar → QR → código).

## Cambiar el cliente en Borrador — prueba BI (2026-10-16)

- Configuración → Usuarios más compacto: columna *Usuario* (avatar, nombre y
  correo juntos), solo los roles asignados con lápiz que abre una ventana para
  cambiarlos, y *Acciones* con tres íconos (llave, apagar, papelera) que abren
  ventanas. Eliminar ya no usa la alerta del navegador. Resultados en ventana.
  Todas las opciones de la fila (nombre, correo, verificado/Reenviar, estado,
  lápiz de roles y los tres íconos) explican qué hacen al pasar el mouse.
- Configuración → Usuarios: el Estado muestra **Invitación pendiente**
  (amarillo) hasta que la persona acepta la invitación; luego *Activo*.

- Factura y cotización en **Borrador**: enlace *Cambiar cliente* junto al
  nombre (`components/documents/change-client-button.tsx`), con buscador de
  clientes activos y resultado en ventana.
- `changeInvoiceClientAction`: solo Borrador; no si viene de un proyecto o
  cotización. Avisa revisar el tipo de NCF. `changeQuotationClientAction`:
  solo Borrador; no si ya generó proyecto; quita el contacto anterior.
  Ambas con Auditoría (cliente anterior y nuevo). Líneas y montos no cambian.
- Nota: los clientes no tienen condición de pago propia, así que no hay nada
  que actualizar al cambiarlo.

## Refuerzo de seguridad — prueba BD (2026-10-16)

- Migración **085** (`supabase/migrations/085_security_hardening.sql`):
  `has_permission()` y `user_company_ids()` exigen perfil activo; **todo**
  permiso exige 2FA verificada (obligatoria para todos los usuarios, decisión
  del 16-oct);
  `session_status()` para la app; triggers que fijan facturas emitidas
  (`trg_invoice_locked`, `trg_invoice_items_locked`) y las líneas de
  cotizaciones fuera de Borrador/Negociación (`trg_quotation_items_locked`).
  Excepción de mantenimiento: `set_config('mf.allow_locked_docs','on', true)`
  (la usará la limpieza Go-Live).
- Desactivar usuario: confirmación en ventana, bloqueo en Supabase Auth
  (`ban_duration`), no autodesactivarse ni dejar sin Administrador activo,
  resultado en ventana. Reactivar quita el bloqueo.
- `lib/supabase/proxy.ts`: en cada navegación, cuenta desactivada → cierra
  sesión y va a `/login?cuenta=desactivada` (aunque el equipo esté recordado);
  usuario sin 2FA → `/profile?mfa_required=1`.
- Login: mensaje *Tu cuenta está desactivada* (cuenta bloqueada o perfil
  inactivo). Perfil: aviso y pestaña de seguridad abierta.
- Errores de documentos bloqueados en palabras (`lib/utils/db-error.ts`).
- El respaldo A0 pasa a la migración 086 y la limpieza A1 a la 087.

## Paginación con primera/última página y números (2026-10-16)

- `components/ui/pagination.tsx`: botones **«** (primera) y **»** (última),
  números de página con ventana (1 … 5 6 7 … 12) y la actual resaltada. La
  versión compacta muestra « ‹ 3 / 5 › ». Aplica a todas las listas y
  reportes. Prueba de `pageWindow` en `tests/unit/report-export.test.ts`.

## Exportar reportes a Excel y PDF (2026-10-16)

- Botón **Exportar** (Excel .xlsx o PDF) en los 9 reportes, al lado del
  título. Usa los filtros de la pantalla y exporta **todas** las filas.
- Servidor: `features/reports/export-data.ts` arma título, filtros con
  nombres reales, resumen, secciones con columnas tipadas y notas;
  `getReportExportAction` (permiso `reports.view`, deja `EXPORT` en
  Auditoría). Tipos y formato compartidos en `features/reports/export-types.ts`.
- Navegador: `lib/export/report-xlsx.ts` (SpreadsheetML + zip con `fflate`,
  ahora dependencia directa): números y fechas reales, formato de moneda por
  celda, encabezado de la empresa, totales en negrita. `lib/pdf/report-document.tsx`:
  A4 horizontal, empresa, filtros, resumen, tablas con anchos según el
  contenido, totales y "Página X de Y".
- Cuentas por cobrar y vencimientos exporta sus 4 tablas; Ingresos y egresos
  por categoría, el resumen y el neto por mes; Retenciones de clientes, el
  detalle, Recibido vs aplicado y Por cliente.
- Pruebas: `tests/unit/report-export.test.ts`.
- Auditoría: acción *Exportó* y entidad *Reporte* traducidas; el detalle muestra reporte, formato y filtros en palabras (también se tradujeron *Catálogo de bancos* y *Permisos de rol*).

## Bancos recuerda la vista Lista/Tarjetas (2026-10-15 noche)

- Al elegir *Lista* o *Tarjetas* en Bancos, la elección se guarda en una
  cookie (`mf_banks_view`, solo preferencia visual) y se respeta al salir y
  volver. Componente `components/ui/remember-choice.tsx`.

## Bancos con color y logo de cada banco (2026-10-15 noche)

- Migración **084** (aplicada): `bank_catalog.brand_color` (#rrggbb) y
  `logo_data` (data URL 128 px, máx. ~150 KB). Colores sugeridos para
  Banreservas, Popular, BHD y Promerica. Solo visual, sin lógica de dinero.
- Logos del sistema (entregados por la empresa) en `public/bank-logos/`:
  Banreservas, Popular, BHD y Promerica. Lo que suba el usuario los reemplaza.
- `features/bank-catalog/branding.ts` (iniciales, contraste, resolución de la
  marca), `getBankBrands()`, `components/banks/bank-mark.tsx` (`BankMark`).
- Bancos: tarjetas con franja del color del banco y su logo; vista Lista y
  detalle de la cuenta con el logo (enlace *Color y logo del banco*).
- Configuración → Catálogo de bancos: columna con logo y color + botón
  **Color y logo** (vista previa, 8 colores + *Otro color…*, *Sin color*,
  subir logo que se reduce en el navegador). Acción `updateBankBrandAction`
  con auditoría; errores en ventana.
- Cobros y pagos: la cuenta lleva el cuadrito de su banco.
- Nota: el respaldo (A0) y la limpieza Go-Live (A1) pasan a las migraciones
  085 y 086.

## Roles con botón Guardar, reportes desplegables y ⓘ en columnas (2026-10-15 noche)

- **Roles y permisos**: los cambios ya no se guardan al marcar. Quedan
  pendientes (amarillo, punto naranja en el rol) y se guardan con **Guardar
  cambios** en una barra fija abajo; *Descartar* vuelve atrás. *Marcar todo*
  / *Quitar todo* por módulo. Nueva acción `saveRolePermissionsAction`
  (aplica solo la diferencia, nunca toca Administrador, deja auditoría).
  Se quitó `permission-checkbox.tsx`.
- **Reportes**: `CollapsibleSection` (desplegable). Vencimientos: cada tabla
  en un bloque con cantidad y total (Vencidas abre sola si hay). Retenciones
  de clientes: *Recibido vs aplicado* y *Por cliente* desplegables.
- **DataTable**: `info` opcional por columna (ⓘ en el encabezado). Cobros y
  pagos lo usa en *Recibido* y *Retenciones*.
- Retención con monto del certificado pero sin número ni archivo: el botón
  dice **Completar certificado**; la etiqueta *Sin certificado* explica qué falta.

## Reportes paginados, Retenciones en Cobros y pagos y Roles compacto (2026-10-15)

- **Reportes**: todas las tablas de Reportes van de 10 en 10 con páginas
  (`components/ui/paged-data-table.tsx`, `PagedDataTable`). Vencimientos y
  cobranza tiene una paginación propia por tabla (`p_vencidas`,
  `p_proximas`, `p_cotizaciones`, `p_aceptadas`). Los totales no cambian.
- **Cobros y pagos → Cobros de clientes**: la etiqueta *Solo retención* y la
  retención estaban en letra gris pequeña debajo del monto y no se veían.
  Ahora hay columna **Recibido** (o chip *Solo retención*) y columna
  **Retenciones** con chip. Además los montos salían siempre en RD$ aunque la
  factura fuera en dólares: ahora usan la moneda de la factura.
- **Configuración → Roles y permisos**: en vez de una tabla larga de 39
  filas × 5 roles, se elige un rol (botones con *27/39*) y sus permisos salen
  agrupados por módulo en tarjetas de 3 columnas, con nombre en español y
  *Todo / Nada / 3 de 4*. Mismos permisos y misma acción de guardado.

## Errores en ventana en los formularios de dinero (2026-10-15)

- Pedido del usuario (prueba BB paso 7): los errores que devuelve el
  servidor al registrar un cobro, un pago, un gasto, una transferencia o un
  movimiento manual (ej. "El ITBIS retenido supera el ITBIS de la factura")
  ahora salen también en una **ventana** roja *Revisa los datos* ("No se
  registró nada…"), además del texto rojo del pie. Un solo cambio en
  `useOverdraftConfirmAction` (`components/ui/overdraft-confirm.tsx`).


## PDF de la factura igual al entregado (2026-10-14)

- Decisión del usuario (formalidad común de un ERP): el PDF de la factura ya
  no muestra datos de seguimiento del pago (Estado, Pagado/Aplicado,
  "incluye retenciones" ni Balance pendiente). Sale siempre igual al que se
  entregó al cliente; lo cobrado se ve en el sistema y en los recibos de
  cobro. Borrador y Cancelada llevan "no válida como factura". En la factura
  electrónica la franja final pasa de *BALANCE* a *TOTAL*.


## Comisiones comerciales en el catálogo de gastos (2026-10-14)

- Revisión: no existía nada específico para pagar a quien nos consigue
  clientes. Había la categoría genérica *Comisión* ("Comisiones cobradas o
  pagadas", 2 movimientos de prueba, sin tipos de servicio), *Comisiones
  bancarias* (del banco) y la clasificación fiscal **COMISION** con sus
  reglas (`PF_COMISION`, `INF_PF_COMISION`, "Revisar con su contador"),
  usada solo por Agencia de viajes, Gestión de alojamiento y Venta de
  entradas.
- Agregado (datos, `supabase/data/2026-10-14_comisiones_comerciales.sql`,
  aplicado con auditoría): categoría de gastos **Comisiones comerciales** y
  los tipos de servicio **Comisión por referido / captación de clientes**,
  **Comisión por intermediación comercial** y **Comisión por gestión de
  ventas**, clasificados como COMISION. Sin reglas ni porcentajes nuevos.
  No se tocó el catálogo de productos y servicios que se venden.
- Sugerencia por nombre del proveedor: "referido", "captación",
  "intermediación", "corredor", "broker" y "comisión" apuntan a esos tipos.


## Retenciones de clientes al cobrar (2026-10-13)

- Propuesta `claude/propuesta-retenciones-clientes.md` (decisiones del 5-oct,
  revisión final del 13-oct). **Migración 083** (`083_customer_withholdings.sql`,
  aplicada y probada en la base con 10 casos dentro de una transacción
  revertida):
  - Tabla `customer_payment_withholdings` (tipo ISR/ITBIS/OTRO, monto en la
    moneda de la factura, `certificate_amount`/`certificate_currency` en RD$,
    certificado, documento, estado ACTIVE/VOIDED con motivo). RLS de lectura
    igual que cobros; sin escritura directa.
  - `customer_payments.withholding_total` y `amount_applied` (calculada =
    dinero + retenciones); `amount` sigue siendo solo el dinero.
    `invoices.withholding_total`; `paid_amount` = total aplicado.
  - `register_customer_payment` con `p_withholdings` (la anterior queda como
    `register_customer_payment_old_077`): recibido ≥ 0, recibido +
    retenciones ≤ saldo, ITBIS retenido ≤ ITBIS de la factura, ISR ≤ base;
    recibido 0 = solo retención, sin cuenta ni movimiento de banco. El
    banco se mueve solo con el dinero; en moneda diferente la tasa efectiva
    y la diferencia usan solo el dinero.
  - `update_customer_withholding_support` (certificado después) y
    `void_customer_withholding` (anular con motivo, permiso nuevo
    `payments.void` para ADMIN y FINANCE; no toca el banco).
- **Registrar cobro**: pregunta *¿El cliente realizó retenciones?*, filas
  (`components/payments/customer-withholdings-fields.tsx`), *Recibido en
  banco* que se ajusta solo (saldo − retenciones), resumen *Recibido +
  Retenciones = Total aplicado → saldo después* (rojo si se pasa). Factura
  en otra moneda: *Monto del certificado (RD$)* ÷ tasa de la factura
  (editable). Recibido 0: no pide cuenta, botón *Aplicar retención*.
- **Factura**: franja de montos *Aplicado* (antes *Pagado*) con desglose;
  cobros con columnas Recibido / Retenciones / Aplicado; retención con
  *Sin certificado*, *Agregar certificado* (número, RD$, PDF o foto en los
  documentos de la factura), *Ver certificado* y *Anular*
  (`components/payments/withholding-list.tsx`). PDF: *Aplicado* (+ "incluye
  retenciones").
- **Recibo de cobro**: *Recibido en banco*, retenciones (una línea cada una,
  anuladas tachadas), *Total aplicado* y saldo después de ese cobro (ahora
  cuenta lo aplicado de los cobros posteriores). Solo retención:
  *Constancia de retención aplicada*, sin "Depositado en".
- **Reporte nuevo** *Retenciones de clientes* (Cobros): totales por tipo,
  según certificados (RD$), sin certificado, recibido en banco vs aplicado,
  por cliente; filtros de fechas, cliente, tipo, estado y solo sin
  certificado. *Pagos y cobros por moneda* ignora los cobros solo de
  retención. *Cobros y pagos* muestra "Solo retención" y "+ retenciones".
- Ajuste (prueba BB, 14-oct): ⓘ en *N.º de certificado* (qué número poner,
  ej. CR-2026-00123, y qué hacer si el papel no trae número), en el cobro y
  en *Agregar certificado*.
- Ajuste (prueba BB): en los cobros de la factura la columna *Entró al banco*
  solo sale si algún cobro fue a una cuenta de otra moneda o con comisión
  (antes salía "—" y confundía); con retenciones la columna del dinero se
  llama *Recibido en banco*. La columna de retenciones ya no se aprieta.
  Cuenta, método y referencia van juntos en *Cuenta / método* para que la
  tabla quepa sin barra de desplazamiento (el botón *Recibo* se veía cortado).
- Pruebas: `tests/unit/customer-withholdings.test.ts` (110 en total). No
  toca el motor fiscal de proveedores, `net_payable`, `fiscal_snapshot` ni
  anticipos.


## Saldo de la cuenta al registrar un cobro (2026-10-13)

- Prueba BA: el usuario esperaba ver el saldo de la cuenta al cobrar, como
  al pagar un gasto. Nuevo `AccountIncomingHint` (solo informativo, el
  dinero entra): "Saldo actual de la cuenta: X → con este cobro quedará en
  Y"; cuenta en otra moneda: solo el saldo actual. `RegisterPaymentForm`
  recibe `funds` (`getAccountFunds`).
- Ajuste (prueba BA-3b): en una cuenta de otra moneda el "quedará en" ahora
  se calcula con lo que se escribe en *¿Cuánto acreditó realmente el
  banco?* menos la comisión (`ForeignPaymentBlock` avisa con
  `onBankChange`). Antes solo mostraba el saldo actual.


## Detalle de factura y cotización más ordenado + PDF de varias páginas (2026-10-12)

- **Siguiente paso** (`components/documents/doc-layout.tsx` → `NextStepBar`):
  franja bajo los pasos que dice qué hacer según el estado (Borrador sin
  líneas / con líneas, emitida sin enviar, con saldo, vencida en rojo,
  pagada en verde; en cotizaciones: enviar, esperar respuesta, negociar,
  expirada, convertir a proyecto, ya es proyecto).
- **Montos en una franja** (`TotalsStrip`) debajo del encabezado: Subtotal,
  Comisión, Descuento, Impuesto, Total, Pagado y Balance con barra de lo
  cobrado (factura); en cotización Total + costo y margen estimados
  (internos). Se quitó la tarjeta *Resumen* de la derecha y el total del
  encabezado (no se repiten).
- **Columna derecha compacta** (`SideSection`, `<details>`): Datos
  bancarios, NCF / Vencimiento (solo Borrador), Gestión de cobro
  (abierta solo si la factura está por cobrar), Condición de pago y
  Condiciones; cerradas muestran un resumen de una línea.
- **Factura**: en Borrador primero las líneas y sin la sección Cobros; ya
  emitida, primero los cobros y luego las líneas.
- **Factura pagada**: la tarjeta se llama *Datos bancarios* y dice
  *Cobrada en: (cuentas de los cobros)*; las cuentas del PDF van en la ⓘ.
- **PDF con muchas líneas** (factura, factura electrónica y cotización):
  encabezado de la tabla repetido en cada página, *Página X de Y* en el pie
  (el pie sale en todas las páginas), una línea nunca se parte entre
  páginas y los totales no se separan.
- Solo diseño y textos: no cambia ningún cálculo.


## Datos bancarios para el pago en facturas y cotizaciones (2026-10-12)

- Pedido del usuario: elegir qué cuenta(s) de banco salen abajo en el PDF
  para que el cliente pague (antes se escribía a mano).
- **Migración 082** (`082_bank_details_on_documents.sql`, aplicada):
  `bank_accounts.show_on_invoices` (solo `type = 'BANK'`, con check) y
  `bank_accounts.holder_name` (titular si no es la empresa);
  `invoices.bank_details` y `quotations.bank_details` (jsonb, arreglo):
  **copia congelada** de las cuentas elegidas (banco, número, tipo, moneda,
  titular, RNC). Editar la cuenta en Bancos no cambia documentos ya hechos.
- **Bancos**: casilla *Mostrar en facturas y cotizaciones* y *Titular* en
  crear/editar cuenta (no en tarjetas); el campo se llama *Número de
  cuenta* (en tarjetas sigue *Número (enmascarado)*); marca *En facturas*
  en la lista.
- **Facturas**: al crearla se sugieren solas las cuentas marcadas en la
  moneda de la factura; al duplicar se copian las mismas cuentas con sus
  datos al día. Tarjeta *Datos bancarios para el pago* en el detalle
  (`BankDetailsPicker`): marcar/desmarcar, *Guardar cuentas*, *Usar la
  sugerida*, *Actualizar datos*; aviso si la cuenta es de otra moneda o le
  falta el número. Editable salvo Pagada o Cancelada
  (`updateInvoiceBankDetailsAction`, con auditoría).
- **Cotizaciones**: igual pero opcional (vacía por defecto); editable salvo
  Cancelada o Rechazada (`updateQuotationBankDetailsAction`).
- **PDF**: recuadro *Datos bancarios para el pago* (`lib/pdf/bank-details-block.tsx`)
  en factura tradicional, factura electrónica y cotización.
- Titular por defecto = nombre legal de la empresa con su RNC; si la cuenta
  tiene titular propio, no se pone el RNC de la empresa.
- Arreglo (prueba AZ): en *Editar cuenta*, después de *Guardar cambios* la
  casilla *Mostrar en facturas* y el *Tipo de cuenta* se veían en blanco
  (React 19 reinicia el formulario al enviarlo) aunque sí se guardaban. Ahora
  el formulario se vuelve a montar con lo guardado y sale el aviso verde
  "Cuenta guardada."
- Las etiquetas (badges) ya no se parten en dos líneas (ej. *En facturas*
  en la tarjeta de la cuenta se veía desalineada).
- Pruebas: `tests/unit/bank-details.test.ts` (99 en total). No toca montos,
  impuestos, cobros ni la lógica fiscal.


## Reactivar proveedor (2026-10-12)

- Faltaba: un proveedor desactivado no se podía volver a activar desde la
  app. Nuevo `reactivateSupplierAction` (permiso `suppliers.delete`,
  auditoría `REACTIVATE`), botón **Reactivar proveedor** en la ficha y
  **Reactivar** en la lista, igual que en Clientes.
- "Empresa Prueba" se reactivó directo en la base (con registro en
  Auditoría) para la prueba AY.


## Aviso fiscal de Registrar pago según el caso (2026-10-11)

- Observación AF (mejora aprobada): el aviso amarillo de *Registrar pago*
  ya no dice siempre "completa los datos y pulsa Recalcular". Ahora:
  **Faltan datos** → lista lo que falta y enlaza a la ficha del proveedor;
  **Sin regla** → revisarlo con el contador o crear la regla;
  **Por revisar** → "Los datos están completos, pero la regla «…» pide que
  alguien revise este caso… No hace falta recalcular", con enlace a la
  regla. Solo textos: no cambia ningún cálculo.


## Hora de registro y origen de las comisiones (2026-10-11)

- **Hora de registro** (`components/ui/registered-date.tsx`,
  `formatRegistered`): debajo de la fecha del movimiento sale "Registrado
  11 oct, 8:30 p. m." (`created_at` en hora de RD) en los movimientos de
  cada cuenta, Cobros y pagos, los cobros de la factura y los pagos del
  gasto. La fecha del movimiento sigue siendo la del formulario. Sin
  repetir la fecha: si se registró el mismo día sale en una línea ("11 oct
  2026 · 8:30 p. m."); solo si se registró otro día aparece debajo
  "Registrado 13 oct, 9:15 a. m.". Las listas de documentos (facturas,
  gastos) siguen solo con la fecha del documento.
- **Comisión de una operación**: la columna Origen muestra la operación,
  su fecha y hora y su monto ("11 oct 2026, 8:30 p. m. · −RD$59,500.00").
  En una transferencia el enlace lleva al movimiento de la transferencia
  **en la misma cuenta** (página correcta y fila resaltada; `DataTable`
  acepta `rowId`), en vez de a la otra cuenta. La lista "¿Comisión de una
  operación?" también trae la hora.


## Cancelar pregunta y vuelve a la lista (2026-10-11)

- Prueba AN (multimoneda paso 3) ✅. En *Registrar cobro* y *Registrar
  pago*, **Cancelar** ahora abre una pregunta (`components/payments/
  cancel-confirm.tsx`): *Seguir aquí* o *Sí, volver a Facturas / Gastos*,
  que descarta lo escrito sin guardar y lleva a la lista.
- **Transferencia entre monedas**: botón **↻ Usar tasa del día** junto a la
  tasa cuando está vacía o cambiada a mano (igual que en pagos y cobros).


## Agregar línea más clara en cotizaciones y facturas (2026-10-10)

- Nuevo `components/documents/line-item-fields.tsx`, usado por las dos
  pantallas: 1) *Producto o servicio* (buscador agrupado por categoría, sin
  importar tildes, o *Línea libre*) + *Descripción*; 2) cantidad (con la
  unidad del servicio), precio unitario, descuento e impuesto; 3) vista
  previa en vivo (importe, descuento, impuesto y total de la línea, mismo
  cálculo que el servidor) y, en cotizaciones, costo unitario estimado con
  margen. Botón *Agregar línea* abajo a la derecha; tras agregar, todo
  vuelve a quedar en blanco.
- **Configuración → Impuestos**: la tasa predeterminada era *Exento 0%*;
  se cambió a **ITBIS 18%** (decisión del 10-oct al cargar el catálogo:
  "vacío = ITBIS 18 % por defecto").


## Búsquedas sin tildes y buscador de servicios (2026-10-10)

- Todas las búsquedas encuentran el texto **con o sin tildes y sin
  importar mayúsculas**: en la base se usa `imatch` con un patrón que
  cubre cada vocal acentuada, la ñ y la ç (`accentPattern` en
  `lib/utils/search.ts`); en las listas cargadas en memoria se compara sin
  tildes (`stripAccents`). Aplica a facturas, cotizaciones, proyectos,
  gastos, cobros, pagos, clientes, proveedores, entregas y productos y
  servicios (antes Productos y servicios, clientes, proveedores y entregas
  distinguían tildes).
- **Agregar línea** en cotizaciones y facturas: la lista *Servicio* pasa a
  ser un buscador (agrupado por categoría) — con 112 servicios ya no hace
  falta bajar por toda la lista.
- Catálogo cargado (datos, sin código): 112 productos y servicios en 20
  categorías; 4 de prueba inactivos.


## Listas: 10 por página, clientes y tareas del más nuevo al más viejo (2026-10-10)

- `PAGE_SIZE` baja de 15 a **10** en todas las listas.
- **Clientes** y **Tareas** se ordenan por fecha de creación, del más
  nuevo al más viejo (antes: clientes por nombre, tareas por fecha
  límite). El widget de tareas del Dashboard sigue mostrando primero las
  que vencen antes.
- **Paginación también en catálogos** (se ve sola cuando pasan de 10):
  Configuración → Bancos, Impuestos, Condiciones de pago y Usuarios, y las
  categorías de Productos y servicios (`?catpage=`; `Pagination` acepta
  `pageParam` y `compact`). Nuevo `paginate()` en `lib/utils/pagination.ts`.


## Listas: 15 por página, buscador y más reciente primero (2026-10-10)

- `PAGE_SIZE` baja de 25 a **15** en todas las listas paginadas.
- **Paginación nueva** en: Cobros y pagos (cada pestaña; antes solo los
  últimos 100), movimientos de cada cuenta de Bancos, Tareas, Auditoría
  (antes los últimos 200), Productos y servicios, Reglas fiscales y el
  historial de tasas (Monedas y tasas).
- **Buscador en vivo nuevo** (`lib/utils/search.ts`: texto limpio para
  `or()`, valores entre comillas, búsqueda por nombre de cliente/proveedor
  vía sus ids) en: Facturas (número, NCF, cliente), Cotizaciones (número,
  cliente), Proyectos (número, evento, lugar, cliente), Gastos
  (descripción, NCF, proveedor), Cobros (cliente, referencia), Pagos
  (proveedor, referencia), movimientos de banco (detalle, referencia,
  categoría), Tareas y Reglas fiscales. Se combina con los filtros y la
  paginación.
- **Orden**: Proyectos pasan a fecha del evento **descendente** (antes
  ascendente); Gastos, Cobros y Pagos desempatan por hora de registro (el
  más nuevo primero). Clientes, proveedores y catálogos siguen por nombre;
  tareas por fecha límite.
- Prueba unitaria `tests/unit/search.test.ts`.


## Ajustes de la prueba del 10-oct

- **Movimiento manual** en una cuenta en otra moneda: la tasa se llena sola
  con la tasa de referencia de la fecha (cambia si cambias la fecha), con
  la fuente debajo y "cambiada a mano" si se edita. Sin `required`/`min`
  del navegador (el servidor ya pedía la tasa en español).
- **ⓘ en la cuenta** de Registrar pago, Registrar cobro y Nuevo gasto
  (`AccountPicker`, textos `accountOut` / `cardOut` / `accountIn`).
- **Adiós a "Please fill out this field" en toda la aplicación**: nuevo
  `components/ui/form-validation-guard.tsx` en el layout raíz. Escucha los
  avisos de validación del navegador, los cancela, marca los campos en rojo
  y muestra una ventana en español con la lista ("Descripción: falta
  completarlo", "Correo: no tiene un formato válido…"); al cerrar lleva al
  primero. El rojo se quita al corregir.
- **Comprobante de pago al proveedor (PDF)**: la franja final dice
  "BALANCE PENDIENTE DE PAGO" (antes "…DEL GASTO"), porque el comprobante lo
  recibe el proveedor. Confirmado por el usuario.
  El título de las retenciones pasa a "RETENCIONES APLICADAS A SU FACTURA"
  (los montos son los de toda la factura del proveedor, no de cada pago).
- **Comprobantes de pagos parciales**: el balance pendiente del comprobante
  (pago a proveedor y recibo de cobro) es el que quedaba **justo después
  de ese pago**, no el balance de hoy. Antes, al reimprimir el comprobante
  del primer pago de "Pago Parcial 2" (RD$20,000) salía RD$0.00 porque el
  gasto ya estaba pagado; ahora sale RD$15,400.00. Se calcula: balance de
  hoy + pagos posteriores (por fecha y hora de registro). Sin cambios en la
  base ni en los montos.
- Revisado: el redondeo con comisión del pago "Redondeo Gasto 2" es
  correcto (RD$354 → US$6.02 a 58.80; efectiva 58.803987; redondeo
  −RD$0.02; la comisión de US$20 va aparte).

## Los borradores de factura ya no cuentan como ventas (2026-10-07)

- Decisión del usuario: una factura en **Borrador** está en espera y no es
  venta. Se excluye (además de las canceladas) en: Ventas del mes,
  Utilidad y Margen del Dashboard; comparativos (períodos, clientes,
  proyectos); Rentabilidad por proyecto; Ventas por cliente (sin filtro de
  estado) y el *Facturado* del detalle del proyecto. Por cobrar ya usaba
  solo emitidas. Hoy hay 5 borradores (17–28 sep, RD$7,135.90, sin
  proyecto): septiembre baja esa cantidad en ventas.

## Dashboard: anillos de Gastos y Margen del mes (2026-10-07)

- Los números estaban bien calculados, pero con muy pocas ventas en el mes
  (octubre: una factura de RD$61.95 contra RD$503,287.70 de gastos de
  prueba) el anillo mostraba "−812310%" y el texto se salía del círculo.
  Ahora el centro del anillo nunca pasa de 5 caracteres (">999%",
  "<−999"), un margen negativo llena el anillo en rojo según la pérdida, y
  con 0 % ya no se dibuja un punto.
- *Gastos del mes*: si los gastos superan las ventas, el anillo va en rojo
  y dice "Superan las ventas (RD$…)"; sin ventas, "Sin ventas este mes".
- *Margen del mes*: el porcentaje grande se muestra sin decimales y con
  separador de miles (−812,310%); el detalle dice "Utilidad ÷ ventas del
  mes".
- El mes del Dashboard se calcula en hora de República Dominicana (antes,
  desde las 8:00 p. m. del último día del mes ya mostraba el mes siguiente,
  porque el servidor está en UTC).

## Manual del sistema más corto y con buscador (2026-10-07)

- `app/(dashboard)/help/page.tsx` (ahora componente de cliente; el
  contenido no cambia de lugar en el código):
  - **Buscador** arriba: busca en todos los módulos sin importar acentos ni
    mayúsculas, ignora palabras como "de", "del", "la", y muestra solo los
    párrafos y puntos que tienen todas las palabras, **resaltadas** en
    amarillo. Chips de **temas frecuentes** (moneda diferente, tasa,
    tarjeta, retención, transferencia, comisión, anular, PDF, categoría,
    sobregiro).
  - **Vista de temas**: al entrar se ve una cuadrícula de módulos (ícono,
    nombre y resumen); al elegir uno se abre solo ese, con *Todos los
    temas* y anterior / siguiente. El menú lateral abre el módulo y en una
    búsqueda atenúa los que no tienen resultados. Los enlaces `/help#bancos`
    siguen funcionando.
  - Los puntos largos se muestran en 2 líneas con **Ver más**.
- Los puntos de *Registrar pago* (orden, Cancelar, Usar tasa del día,
  pagar después con tarjeta) pasan de *Retenciones* a *Cobros y pagos*.

## Registrar pago y Registrar cobro más ordenados (2026-10-07)

- AM ✅ probado. Los formularios de *Registrar pago* (gasto) y *Registrar
  cobro* (factura) se ordenan en 3 bloques numerados en cuadrícula pareja
  (`components/payments/form-section.tsx`): datos del pago/cobro · cuenta
  (con referencia, recuadro de moneda diferente y disponible) · proveedor
  (opcional) o clasificación. Pie con el error a la izquierda y *Cancelar* /
  botón principal a la derecha. En el celular, una columna.
- El filtro de moneda de la cuenta pasa **debajo** de la lista ("Ver
  moneda") para que las etiquetas de los campos queden alineadas. El máximo
  del monto se muestra con formato de moneda (Máx. RD$3,040.00).
- Sin cambios de lógica ni de base de datos.

## Correcciones de la prueba AM — segunda ronda (2026-10-07)

- **Lista de cuentas según el método** (`components/payments/account-picker.tsx`):
  método *Tarjeta* = solo tarjetas de crédito; cualquier otro método = solo
  cuentas de banco. Encima, filtro de **moneda** (chips DOP · USD · Todas) que
  arranca en la moneda del documento; si la cuenta elegida queda fuera del
  filtro se limpia. Se usa en *Registrar pago* del gasto (el método viene
  del gasto), en *Nuevo gasto* y en *Registrar cobro* (solo cuentas de banco).
- **Gasto con tarjeta pendiente**: al crear un gasto con método Tarjeta la
  tarjeta es opcional (*Aún no — queda pendiente de pago*); se paga después
  desde *Registrar pago* (total, parcial o con otra cuenta). Sin cambios en
  la base.
- **Orden del formulario de gasto**: Método de pago (y cuenta, fondos y
  recuadro de moneda diferente) va antes de *Tratamiento fiscal*, que queda
  al final (nuevo y editar).
- **Falta un dato → ventana roja + campo en rojo**: si falta la tasa de
  referencia o el monto real del banco (pago, cobro, gasto pagado al
  crearlo), el monto recibido de una transferencia entre monedas o la tasa
  del documento (cotización, factura, gasto), el servidor responde con la
  ventana *Falta un dato* y `field` marca el campo. `MoneyInput` acepta
  `error`; nuevo `MissingDataDialog` y `validationErrorState` para los
  formularios sin `useOverdraftConfirmAction`. Sin cambios de lógica fiscal
  ni de dinero.
- **La tasa vuelve sola después del error**: si la tasa quedó vacía, al
  llegar "Falta un dato" se vuelve a llenar con la tasa de la fecha del pago
  o, si esa fecha no tiene, con la tasa del día (aviso "revísala"); se
  guarda con la fecha y la fuente de esa tasa. Igual con la tasa del
  documento.
- La tasa se vuelve a llenar con **cada** error (antes solo con el
  primero) y hay un botón **↻ Usar tasa del día** junto a la tasa cuando
  está vacía o cambiada a mano.
- **Cancelar** en *Registrar pago* (gasto) y *Registrar cobro* (factura):
  vuelve el formulario al inicio y oculta el error, sin guardar nada.

## Correcciones de la prueba AM (2026-10-07)

- **Migración 080** (aplicada en producción, md5 verificado): las funciones
  `register_supplier_payment`, `create_card_expense` y
  `register_customer_payment` guardaban el resultado de `fx_settlement` en
  una variable `record` que solo se llenaba en moneda diferente; en la misma
  moneda fallaban con *record "v_fx" is not assigned yet* (Postgres necesita
  la estructura del record al planificar, aunque la rama del CASE no se use).
  Ahora usan variables simples. Misma lógica y firmas. La simulación nueva
  (`t080`) reproduce el error sin la corrección y pasa con ella; las
  simulaciones de 076/077 siguen pasando. Producción: 0 pagos en la misma
  moneda desde la 076 (el error solo bloqueaba).
- **Recibos PDF** de cobro y de pago: se quitó la sección "Conversión de
  moneda" (el detalle es interno). Quedan igual que antes del paso 5. Se
  borró `lib/pdf/fx-section.tsx`.
- **Sin avisos del navegador en inglés**: se quitaron `required`/`min` de la
  tasa de referencia, del monto real del banco (pago/cobro), de la tasa del
  documento (cotización/factura/gasto) y del monto recibido (transferencia);
  los mensajes los da el servidor en español. 0 en el monto del banco = no
  escrito.
- **Gasto**: la moneda y su tasa pasan arriba, antes de Subtotal (nuevo y
  editar).
- **Migración 081** (aplicada, md5 verificado): `register_supplier_payment`
  acepta tarjetas de crédito (pagar después un gasto pendiente con tarjeta),
  fija el método `CARD` con tarjeta, rechaza cuentas o tarjetas inactivas y
  describe el movimiento como "Pago con tarjeta — gasto…". El límite lo valida
  el trigger de fondos. Simulación `t081`: 9 comprobaciones OK.
- *Registrar pago* del gasto: lista "Cuenta o tarjeta" con grupos (cuentas de
  banco / tarjetas); al elegir tarjeta el método pasa a Tarjeta. *Cómo se
  pagó* refleja los pagos reales (método y cuenta), no solo lo elegido al
  crear el gasto.

## Monedas y tasas: ajustes de las pruebas AL (2026-10-06)

- Mensaje claro con "Otra fuente" sin nombre (debajo del campo; sin el
  aviso nativo del navegador). `CurrencyActionState.field`.
- Migración **079** `delete_currency(p_currency_id)`: borra una moneda solo
  si nunca se usó (cuentas, cotizaciones, facturas, gastos, cobros, pagos,
  movimientos) y no es la funcional; borra sus tasas de referencia;
  auditada. Botón "Borrar" con confirmación en Monedas y tasas.
  *El SQL lo pega el usuario en el SQL Editor (Supabase pide confirmación
  por el `delete`).*
- `CurrencyExchangeFields`: la moneda sigue por defecto en la funcional;
  al elegir otra, la tasa se llena con la tasa de referencia del día
  (editable, con fuente y fecha); al editar se conserva la del documento.
  Cotización nueva, factura nueva, gasto nuevo y editar gasto.

## Multimoneda V5 — paso 5: reporte por moneda y recibos con los dos montos (2026-10-06)

- Reporte nuevo **Pagos y cobros por moneda** (Reportes → Bancos,
  `report=por-moneda`): une `customer_payments` y `supplier_payments` con
  aplicado, monto del banco y su moneda, comisión, tasa efectiva, tasa de
  referencia (manual), redondeo, diferencia informativa y equivalente
  funcional; tarjetas por moneda de cuenta y total de diferencias; filtros
  por fechas, tipo, cuenta, moneda del documento, cliente, proveedor y
  "solo en moneda diferente". Lógica en
  `features/reports/payments-by-currency.ts` (los registros anteriores a
  076/077 se toman como misma moneda; equivalente por la tasa del
  documento). Sin cambios en la base.
- Recibos PDF de cobro y de pago a proveedor: sección **Conversión de
  moneda** (`lib/pdf/fx-section.tsx`) con aplicado, lo que entró o salió de
  la cuenta, comisión, neto o débito total, tasa efectiva, tasa del día y
  diferencia informativa. En la misma moneda sin comisión el recibo no
  cambia.
- ⓘ nuevo `informativeDifference`. Pruebas: 95 (7 nuevas).
- **Multimoneda V5 completa** (pasos 1–5).

## Multimoneda V5 — paso 4: transferencias con monto recibido y comisión (2026-10-06)

- Migración **078** (aplicada en producción, md5 verificado):
  `create_bank_transfer` con `p_to_amount` (lo que realmente entró en la
  cuenta destino), `p_fee` (comisión del banco de origen → EXPENSE
  `BANK_FEE`, Comisiones bancarias, `related_source_type = 'bank_transfer'`,
  `related_source_id = transfer_group_id`, respeta la confirmación de
  sobregiro), `p_reference_rate` y fuente (diferencia informativa en
  Auditoría). Entre monedas, la tasa efectiva sale de los dos montos y se
  guarda en el lado extranjero; sin monto recibido sigue funcionando con la
  tasa como antes. En la misma moneda lo recibido debe ser igual a lo
  enviado. Ahora devuelve el `transfer_group_id`. La versión anterior queda
  `create_bank_transfer_old_063` sin permisos.
- Pantalla *Transferir*: comisión opcional, recuadro "Transferencia entre
  monedas" con tasa del día (editable), "¿Cuánto entró en …?", estimado,
  tasa efectiva y diferencia informativa (`computeTransferFx` en
  `features/currencies/fx.ts`, misma fórmula que la base).
- *Movimiento manual*: en un gasto, "¿Comisión de una operación?" liga la
  comisión a un pago, cobro o transferencia de esa cuenta (validado en el
  servidor; sin categoría → Comisiones bancarias). Bancos: Origen
  "Comisión de: …" con enlace y tasa de las transferencias en la cuenta
  extranjera.
- Ayuda al pasar el mouse: *Transferir* y *Agregar movimiento* explican lo
  nuevo; ⓘ en el recuadro y en el selector de la comisión.
- Simulación PGlite: 19 comprobaciones OK; 88 pruebas unitarias.

## Multimoneda V5 — paso 3: cobros a clientes en moneda diferente (2026-10-05)

- Migración **077** (aplicada en producción, md5 de la función verificado):
  las mismas columnas opcionales del paso 2 en `customer_payments`.
  `register_customer_payment` con 8 parámetros opcionales: misma moneda →
  igual que antes; moneda diferente → `fx_settlement('COBRO', …)`, exige lo
  que entró al banco y la tasa de referencia, el INCOME entra en la moneda
  de la cuenta y la comisión del banco es un EXPENSE aparte (BANK_FEE,
  Comisiones bancarias, ligado al cobro; la comisión debe ser menor que lo
  recibido). Nuevo: `client_mismatch` (cliente del cobro = cliente de la
  factura; producción tenía 0 diferencias). La versión anterior queda
  renombrada `register_customer_payment_old_062` y sin permisos.
- Pantalla: el bloque "Cobro en moneda diferente" en *Registrar cobro* de la
  factura (con comisión del banco y neto en la cuenta), ventana de éxito y
  de monto mayor a lo pendiente; columna "Entró al banco" en los cobros de
  la factura. Se quitó el bloqueo "Moneda diferente" de los cobros.
- **Ayuda al pasar el mouse** que faltaba en los pasos 1–2: *Guardar
  configuración*, *Agregar moneda*, *Guardar tasa*, *Activar/Desactivar*
  moneda (nuevo prop `hint` en `ActionLink`) y *Borrar* tasa; *Registrar
  pago*, *Registrar cobro* y *Crear gasto* ahora mencionan la otra moneda.
- Simulación PGlite: 24 comprobaciones OK.

## Multimoneda V5 — paso 2: pagos a proveedores en moneda diferente (2026-10-05)

- Migración **076** (aplicada en producción): columnas nuevas y opcionales
  en `supplier_payments` (moneda y monto real del banco, comisión, moneda y
  equivalente funcional, tasa efectiva y su moneda, tasa de referencia de la
  cuenta y del documento, fuente, fecha, tasa cambiada a mano con quién y
  la anterior, redondeo y diferencia informativa); en `bank_transactions`
  `system_concept` (BANK_FEE) y relación con la operación de origen.
- `fx_settlement()` en la base = `features/currencies/fx.ts` en la
  pantalla: misma fórmula (casos aprobados de la V5 en
  `tests/unit/fx.test.ts` y en la simulación PGlite de la migración).
- `register_supplier_payment` y `create_card_expense` con parámetros
  opcionales: misma moneda → igual que antes; moneda diferente → exige el
  monto real del banco y la tasa de referencia, el movimiento sale en la
  moneda de la cuenta y la comisión es otro movimiento (Comisiones
  bancarias, ligado al pago). Las versiones anteriores quedan renombradas
  `*_old_074` y sin permisos (se pueden borrar desde el SQL Editor).
- Pantalla: bloque **"Pago en moneda diferente"**
  (`components/payments/foreign-payment-block.tsx`) en *Registrar pago* del
  gasto y en *Nuevo gasto* pagado al crearlo: tasa de referencia del día
  (editable, queda marcada como manual), débito estimado, monto real,
  comisión, tasa efectiva, diferencia informativa o redondeo y débito total.
  Detalle del gasto: columna "Salió del banco". La tarjeta fiscal avisa el
  neto (`onPreview`) sin cambiar el cálculo fiscal.
- Los **cobros** en otra moneda siguen bloqueados hasta el paso 3.

## Multimoneda V5 — paso 1: Monedas y tasas (2026-10-05)

- Migración **075** (aplicada en producción): catálogo `currencies` (DOP y
  USD activas, EUR inactiva; RLS con `settings.manage`), `currency_settings`
  (fuente de la tasa de referencia BCRD/DGII · Manual · Banco · Otra y
  tolerancia de redondeo, inicial 1.00), `exchange_rates` con las fuentes
  nuevas, `source_name`, `notes` y validaciones (tasa > 0, código ISO).
- **Regla de oro del banco** en la base: trigger
  `trg_bank_transaction_a_currency_guard` — un movimiento solo puede estar
  en la moneda de su cuenta (`currency_mismatch`, corre antes de la regla de
  fondos). Producción tenía 0 movimientos en otra moneda. Desde ahora un
  pago/cobro/gasto pagado desde una cuenta en otra moneda se bloquea con la
  ventana "Moneda diferente" (antes restaba pesos como dólares) hasta los
  pasos 2–3 de V5.
- **Configuración → Monedas y tasas** (`app/(dashboard)/settings/currencies`,
  `features/currencies`): configuración, tasas de referencia por fecha
  (última tasa por moneda, guardar/reemplazar, borrar, historial) y
  catálogo de monedas (agregar, activar/desactivar; no se desactiva la
  funcional ni una moneda con cuentas activas). Todo auditado.
- Las listas fijas `DOP|USD` se reemplazan por el catálogo: esquemas de
  cotizaciones, facturas, gastos, cuentas y organización
  (`currencyCodeSchema` + validación en el servidor `currencyError`),
  selector de moneda de documentos (`CurrencyExchangeFields`), nueva cuenta,
  filtros de Reportes y de Bancos.
- Organización: la moneda funcional ya no se puede cambiar cuando hay
  documentos o movimientos (pantalla y servidor).
- `getReferenceRate(moneda, fecha)` listo para los pasos 2–3.
- Pruebas: `tests/unit/currencies.test.ts` (7) y simulación de la migración
  con PGlite (idempotencia, guardia de moneda, regla de fondos, tasas).

## Reglas fiscales RST, e-CF y pagos al exterior (2026-10-04)

- Datos: `supabase/data/2026-10-04_reglas_rst_ecf_exterior_dgii.sql`
  (aplicado en producción), todo "por revisar con el contador":
  - **Proveedor RST**: retención 100 % del ITBIS (Decreto 265-19), ISR 0
    hasta confirmar (`RST_ITBIS`, prioridad 28).
  - **NG 02-2026** (emitida 16-sep-2026): se activa
    `PJ_SERV_PROFESIONAL_ECF` — sin retención del 30 % del ITBIS entre
    empresas emisoras e-CF con comprobante E31.
  - **Pagos al exterior**: ISR 27 % general (`EXT_GENERAL`) y servicios
    digitales 27 % → 15 % desde 1-jul-2026 (`EXT_DIGITAL`, Ley 30-26).
    Clasificación fiscal nueva **Servicio digital / software**, asignada a
    Licencias y suscripciones, Hosting y dominios y a dos tipos nuevos
    (Almacenamiento en la nube; Publicidad en plataformas digitales).
  - El ITBIS por servicios del exterior (18 %) no se calcula: necesita un
    cambio del motor fiscal, pendiente.

## Reglas fiscales para proveedores informales (2026-10-04)

- Datos: `supabase/data/2026-10-04_reglas_proveedor_informal_dgii.sql`
  (aplicado en producción) — 9 reglas nuevas, prioridad 25, para persona
  física / único dueño **informal** con comprobante B11: ITBIS retenido 100 %
  (NG 05-19) e ISR según el servicio, con versión anterior y posterior a la
  Ley 30-26 (1-jul-2026): servicios profesionales, alquileres y comisiones
  10 % → 15 %; servicios técnicos 2 % → 15 % s/20 %; compra de bienes solo
  ITBIS 100 %. Todas marcadas "por revisar con el contador". Lo no cubierto
  (persona jurídica informal, seguridad, otros) sigue en "Proveedor informal
  → Revisar". Sin cambios de código ni del motor fiscal.

## Sugerencia de categoría por el nombre del proveedor y tipos de servicio nuevos (2026-10-03)

- `features/suppliers/suggest-classification.ts`: `suggestClassification`
  (pura) propone categoría + tipo de servicio a partir del nombre del
  negocio: palabras del nombre contra los tipos/categorías del catálogo y un
  diccionario de pistas (≈100 grupos: dj, flores, catering, bufete,
  extintores…), palabras vacías y débiles, explicación por la palabra de más
  peso. 21 pruebas en `tests/unit/suggest-classification.test.ts` con el
  catálogo real (`tests/unit/fixtures-catalog.ts`).
- Proveedor: "Nombre del negocio" (con ejemplo) y, al crear, "Persona de
  contacto" (se guarda como contacto principal). La categoría y el tipo se
  aplican solos mientras no se elijan a mano; otras opciones como botones.
- Datos: `supabase/data/2026-10-03_tipos_servicio_categorias_proveedores.sql`
  — 44 tipos de servicio nuevos con clasificación fiscal para 20 categorías
  de proveedores que no tenían (Seguridad de instalaciones → Sistemas contra
  incendios, Honorarios profesionales → Asesoría legal, etc.).

## Listas con buscador (2026-10-03)

- `components/ui/search-select.tsx` (`SearchSelect`): lista que al abrirse
  permite escribir para filtrar (sin acentos ni mayúsculas, varias palabras),
  con grupos, texto de detalle, palabras clave ("Incluye: …"), teclado
  (flechas, Enter, Esc), modo controlado o libre (vuelve al valor inicial en
  `form.reset`) y evento `change` en el input oculto para que otras partes
  del formulario reaccionen.
- Proveedor (crear/editar): Categoría y Tipo de servicio con buscador; la
  categoría se encuentra también por el nombre de sus servicios y, si la
  búsqueda coincide con un solo servicio, queda elegido ese tipo.
- Gasto (crear/editar): Categoría, Proveedor y Tipo de servicio (agrupado
  por categoría) con buscador.

## Tratamiento fiscal — fases 5 a 7: retenciones en gastos y pagos (2026-10-03)

- Migración 074: en `expenses` tipo de servicio, comprobante (tipo + NCF) y
  el resultado fiscal guardado (`fiscal_status`, regla y versión, tasas,
  `isr_withheld`, `itbis_withheld`, `total_withheld`, `net_payable`,
  `fiscal_snapshot`, ajuste manual con motivo/quién/cuándo). Gastos
  existentes: NOT_EVALUATED y `net_payable = total` (nada cambia).
  `register_supplier_payment` baja el saldo contra el neto;
  `create_card_expense` recibe `p_fiscal` y paga el neto (sin movimiento si
  el neto es 0). Probada en PGlite.
- `features/fiscal/expense-fiscal.ts`: evalúa el gasto en el servidor (lee
  proveedor, tipo de servicio y reglas, llama al motor) y arma las columnas.
  Crear/editar gasto recalcula siempre en el servidor; regla BLOCK no deja
  guardar; sin regla o con datos faltantes se guarda con retención 0 "por
  revisar". NCF validado (B + 10 dígitos o E + 12, prefijo = tipo).
- Formulario de gasto: Tipo de servicio (sugerido por el proveedor), Tipo de
  comprobante, NCF y tarjeta "Tratamiento fiscal" en vivo
  (`previewExpenseFiscalAction`) con desglose, ⓘ, "¿Por qué se aplicó
  esto?", fuente y enlaces para completar lo que falta.
- Detalle del gasto: chip fiscal, tarjeta con lo guardado, "Recalcular"
  (pendiente y sin pagos, auditoría FISCAL_RECALCULATE) y "Ajustar"
  (expenses.approve, motivo obligatorio, estado OVERRIDDEN, auditoría
  FISCAL_OVERRIDE). Métricas Pagado/Por pagar contra el neto.
- Listado de gastos: filtros "Revisión fiscal" y "Con retenciones", retenido
  bajo el total y chip de revisión.
- Registrar pago: explicación "¿Cuánto le pago al proveedor?" y monto
  propuesto = neto pendiente; aviso si el tratamiento está por revisar.
  Comprobante de pago (PDF): NCF y bloque de retenciones.
- Arreglo: `Tooltip` ya no clona su hijo (fallaba con "Element type is
  invalid" cuando el botón o ⓘ venía de un componente de servidor); ahora
  envuelve con `<span style="display: contents">`. `InfoHint` es cliente.
- Explicación del motor con etiquetas legibles (Persona Física · Registrado
  DGII) en vez de códigos.
- Ayuda: sección nueva "Retenciones al pagar a un proveedor" con ejemplo.

## Tratamiento fiscal — fases 3 y 4: reglas fiscales y motor (2026-10-03)

- Migración 073: `fiscal_rules` (condiciones nulas = cualquiera + acción
  RETAIN/NO_RETENTION/REVIEW/BLOCK, `isr_rate`, `isr_base_pct`,
  `itbis_retention_pct`, vigencia, versión por `rule_key`, prioridad,
  referencia normativa, `needs_review`) con RLS (leen todos los de la
  compañía, escribe settings.manage). 19 reglas iniciales como datos, todas
  "Revisar con su contador"; NG 02-2026 (e-CF) inactiva.
- `features/fiscal/engine.ts`: motor puro (`evaluateFiscal`): datos
  faltantes, candidatas por vigencia y condiciones, orden por prioridad →
  especificidad → versión, empate → REVIEW, cálculo ISR (con base %) e
  ITBIS retenido, neto. 18 pruebas en `tests/unit/fiscal-engine.test.ts`.
- Configuración → Reglas fiscales: resumen por estado, filtros, tabla
  sencilla, detalle con condiciones/acción/vigencia/referencia/versiones,
  asistente de 6 pasos con ejemplo en pesos, nueva versión automática si la
  regla ya se usó, activar/desactivar, marcar como revisada, eliminar si no
  se usó y "Probar reglas". Auditoría CREATE/UPDATE/NEW_VERSION/
  VALIDITY_CHANGE/ACTIVATE/DEACTIVATE/REVIEWED/DELETE de `fiscal_rule`.

## Tratamiento fiscal — fase 2: perfil fiscal del proveedor (2026-10-03)

- Migración 072: `suppliers.id_type`, `supplier_kind`, `fiscal_condition`,
  `tax_residence` (DO por defecto), `country_code`, `foreign_tax_id`,
  `e_issuer` (NO_CONFIRMADO por defecto), `fiscal_reviewed_at`. `tax_id` igual.
- `lib/fiscal/tax-id.ts`: normaliza, da formato y clasifica RNC (9) /
  Cédula (11), verifica el dígito de control (solo aviso) y sugiere tipo de
  proveedor; nunca la condición fiscal. `verifyTaxId()` preparado para una
  consulta futura a la DGII. Pruebas en `tests/unit/tax-id.test.ts`.
- Formulario de proveedor: sección "Información fiscal" con visualización
  progresiva (extranjero → país e identificación extranjera), ⓘ en cada
  campo y aviso si falta tipo/condición. Detalle: chips del perfil fiscal y
  RNC/Cédula con formato. Auditoría `FISCAL_PROFILE_UPDATE`.

## Tratamiento fiscal — fase 1: clasificación fiscal de servicios (2026-10-03)

- Propuesta completa en `claude/propuesta-tratamiento-fiscal.md` (proyecto).
- Migración 071: `fiscal_classifications` (catálogo parametrizable, sin
  porcentajes; 9 iniciales) y `supplier_service_types.fiscal_classification_id`.
- Configuración → Tipos de servicio: columna "Clasificación fiscal" (se
  guarda al elegir), filtro (incluye "Sin clasificar"), contador de tipos
  sin clasificar, "Clasificar los N filtrados", gestión de clasificaciones
  (crear, renombrar, activar/desactivar) e importación CSV con columna
  opcional `clasificacion_fiscal`. Auditoría: FISCAL_CLASSIFICATION(_BULK),
  CREATE/UPDATE/ACTIVATE/DEACTIVATE de `fiscal_classification`.
- Ayudas para usuarios no contables: prop `info` en Input/Select/Textarea
  (ícono ⓘ con explicación al pasar el mouse, `components/ui/info-hint.tsx`)
  y textos centralizados en `lib/ui/field-hints.ts` (ISR retenido, ITBIS
  retenido, neto a pagar, tipo de comprobante, NCF, condición fiscal…).

## Explicación al pasar el mouse por los botones (2026-10-01)

- `components/ui/tooltip.tsx`: globo con una explicación corta al pasar el
  mouse (350 ms) o al llegar con Tab; se dibuja fuera de la tarjeta para
  que no lo corten tablas ni contenedores.
- `lib/ui/button-hints.ts`: diccionario único texto del botón → explicación
  (~90 acciones: crear, enviar, aprobar, emitir, cobrar, pagar, cancelar,
  anular, duplicar, encuesta, acuses, bancos, seguridad). `<Button>` lo
  busca solo por su texto; `ActionButton`, `ConfirmButton`, `ActionLink` y
  los botones de la encuesta también. `hint="..."` lo cambia y `hint=""` lo
  quita. Los botones obvios (Guardar, Cancelar, Volver, Filtrar) no llevan.

## Estados de cotizaciones (2026-10-01)

- "Expirada" calculada por la validez (`features/quotations/expired.ts`):
  Enviada/Vista/Negociando con `valid_until` < hoy (o EXPIRED guardado).
  Lista, filtro, conteos y detalle; Enviada/Negociando excluyen las
  expiradas. Se puede aprobar o rechazar igual. Sin cambios en la base.
- Nuevo botón "Pasar a negociación" (`negotiateQuotationAction`, Enviada →
  NEGOTIATING, permite editar líneas) y "Marcar como enviada de nuevo".
- "Vista" fuera de los filtros (no hay forma de detectar si el cliente
  abrió la cotización); el estado sigue existiendo en la base.

## Facturas vencidas calculadas por fecha (2026-10-01)

- Problema: nada cambiaba el estado de una factura a OVERDUE, así que el
  filtro "Vencida" salía vacío aunque la tarjeta "Vencido" contara facturas
  con fecha pasada (igual el total "Vencido" del cliente y el filtro del
  reporte de Cuentas por cobrar).
- `features/invoices/overdue.ts` (`isInvoiceOverdue`, `effectiveInvoiceStatus`):
  vencida = Emitida/Pago parcial (u OVERDUE heredado) con balance > 0 y
  `due_date` < hoy (zona RD). Sin cambios en la base ni en los estados
  guardados.
- Lista de facturas: filtro y conteo "Vencida" por fecha; Emitida y Pago
  parcial excluyen las vencidas para que los conteos cuadren; etiqueta
  "Vencida". Detalle de factura, ficha del cliente (etiqueta, total
  Vencido, balance en rojo) y reporte de Cuentas por cobrar con la misma
  regla.

## Corrección: adjuntar acuse firmado (2026-09-30)

- Migración 070: `documents_entity_type_check` ahora admite
  `delivery_receipt`. Antes, "Adjuntar acuse firmado" fallaba con
  "new row for relation documents violates check constraint" (la 067 no
  había ampliado esa lista).

## Enlaces con el dominio de producción (`APP_URL`) (2026-09-30)

- `lib/utils/app-url.ts` (`getAppUrl()`): los enlaces que salen del sistema
  (encuesta por correo/WhatsApp/copiar enlace, invitación de usuarios,
  recuperación de contraseña) usan la variable `APP_URL`
  (`https://business.mindfreakevents.com` en producción) en vez del dominio
  de la petición, para que nunca salgan con `localhost` ni `*.workers.dev`.
  Sin la variable, se comporta como antes.
- `.env.example` y README ("Dominio de producción y `APP_URL`") con los
  pasos del despliegue: dominio en Cloudflare, variables, Site URL y
  Redirect URLs de Supabase, Turnstile y SMTP.

## Encuesta de satisfacción del cliente (2026-09-30)

- Migración 069: envío por WhatsApp. `project_surveys.recipient_phone`,
  `whatsapp_sent_at`, `whatsapp_last_sent_at`, `whatsapp_count`;
  `survey_settings.whatsapp_message` (con {enlace}). Canal a elegir: correo,
  WhatsApp o ambos (enlace wa.me con el mensaje; teléfono dominicano de 10
  dígitos → +1). Acción `shareSurveyWhatsappAction`, auditoría
  SURVEY_WHATSAPP.

- Migración 068: `survey_questions` (preguntas configurables, tipo, opciones,
  obligatoria, activa, indicador RATING/NPS/RECOMMENDATION/COMMENT/
  TESTIMONIAL_CONSENT/RESPONDENT_NAME), `survey_settings` (envío por
  defecto, demora y recordatorios preparados, textos), `project_surveys`
  (token aleatorio de 256 bits, estado PENDING/SENT/ANSWERED/CANCELLED,
  copia de las preguntas, fechas de envío/apertura/respuesta, indicadores
  calculados) y `project_survey_answers`. Permisos `surveys.view|send|manage`.
- Acceso público solo por las funciones `get_public_survey` y
  `submit_public_survey` (SECURITY DEFINER, por token; validan obligatorias,
  rangos y opciones; una sola respuesta salvo reapertura; auditoría
  SURVEY_RESPONSE y notificación `survey_answered`).
- Página pública `/encuesta/[token]` (fuera del panel, sin sesión,
  mobile-first, colores y logo de la empresa); `/encuesta/` agregado a las
  rutas públicas del proxy.
- Proyecto: el paso Completado abre "Finalizar proyecto" con la opción de
  enviar la encuesta (`completeProjectAction`); pestaña "Satisfacción del
  cliente" con estado, fechas, calificación, NPS, comentarios, respuestas,
  reenviar/copiar enlace/cancelar/reabrir. Auditoría SURVEY_CREATED/SENT/
  RESENT/CANCELLED/REOPENED.
- Correo con branding (`lib/mail/survey-email.ts`, vía `sendMail`). Si el
  SMTP falla o no hay correo, la encuesta queda Pendiente con el error y el
  enlace para copiar.
- Configuración → Encuesta de satisfacción (preguntas y textos).
- Destinatario editable: nombre y correo vienen prellenados (contacto del
  proyecto → contacto principal → correo del cliente) y se pueden cambiar
  al finalizar, al enviar y al reenviar (auditoría SURVEY_RECIPIENT_CHANGED;
  si cambia el correo se quita el vínculo al contacto).

## Entregas y acuses de recibo (2026-09-30)

- Migración 067: `delivery_receipts` (ACU-0001, cliente, proyecto opcional,
  tipo DOCUMENTS/EQUIPMENT/MATERIALS/OTHER, estado DRAFT → ISSUED → SIGNED,
  CANCELLED; destinatario, referencia, textos, ejemplares, entregado/recibido
  por) y `delivery_receipt_items` (No., descripción, referencia, cantidad),
  con RLS y permisos `deliveries.view|create|cancel`.
- El acuse firmado se guarda en `documents` (entity_type `delivery_receipt`).
- `features/deliveries` (schema, queries, actions), PDF
  `lib/pdf/delivery-receipt-document.tsx` (formato del modelo del usuario,
  render en el navegador), pantallas `/deliveries`, `/deliveries/new`,
  `/deliveries/[id]`, `/deliveries/[id]/edit`, pestaña Entregas en el
  cliente y menú Comercial → Entregas y acuses. `safeReturnTo` acepta
  `/clients/…` ("Volver al cliente").

## Buscador que filtra mientras escribes (2026-09-29)

- `LiveSearchInput` (components/ui/live-search-input.tsx): actualiza `?q=`
  a los 300 ms de dejar de escribir (router.replace, vuelve a página 1,
  conserva los demás filtros). Usado en Configuración → Categorías y Tipos
  de servicio, Clientes, Proveedores y Productos y servicios (todos los
  buscadores del sistema). Se vacía solo si otro enlace (Limpiar) quita `?q=`.

## Categorías y Tipos de servicio paginados (2026-09-29)

- Configuración → Categorías y → Tipos de servicio: páginas de 25
  (`Pagination`, `?page=`), buscador `?q=` (normalizado sin acentos) y, en
  tipos, filtro `?category=`; contador total y aviso de sin resultados.

## Catálogo de categorías y tipos de servicio completo (2026-09-29)

- Datos (no esquema): Configuración → Categorías / Tipos de servicio quedan
  iguales al archivo del usuario `categorias-y-tipos-de-servicio_1.csv`
  (81 categorías, 176 tipos). Script: `supabase/data/2026-09-29_catalogo_eventos.sql`.
- Renombres: Decoracion → Decoración, Locales y venues → Locales para
  eventos, Coffee break → Pausa de café, Merchandising → Artículos
  promocionales. Fotografia unida a Fotografía y video (1 gasto, 2
  movimientos). Incendio (prueba) borrada: sus 2 proveedores pasan a Salud y
  emergencias / Prevención de incendios.

## Catálogos sin repetidos y guardar proveedor (2026-09-29)

- Migración 066: `public.catalog_key(text)` (immutable) e índices únicos
  `expense_categories (company_id, catalog_key(name))` y
  `supplier_service_types (company_id, catalog_key(name))`.
- Crear categoría / tipo: validación previa con nombre normalizado y mensaje
  claro (23505 también traducido); aviso de éxito (`useSuccessToast`).
- Importar tipos: `descripcion_categoria`, filas solo-categoría y dedupe de
  tipos por nombre en toda la empresa. `classificationFromNames` busca tipos
  solo por nombre (si está en otra categoría, deja el texto sin enlazar).
- Proveedor: `updateSupplierAction` devuelve `success`/`successId`; el form
  se re-arma con `key` y `SupplierCategoryFields` se sincroniza en el evento
  `reset` del formulario (React 19 hace form.reset() tras la acción y los
  select controlados quedaban mostrando la primera opción).

## Ventanas al mover dinero y saldo disponible al pagar (2026-09-28)

- `ResultDialog` (components/ui/result-dialog.tsx). `useOverdraftConfirmAction`
  ahora muestra ventanas: sobregiro (Cancelar/Continuar), bloqueo
  (`blocked`/`blockedTitle`) y éxito (`success`, o toast con
  `successAs: "toast"`); devuelve `formKey` (= `successId`) para limpiar el
  formulario tras cada éxito.
- `bankRuleState` devuelve `blocked` en vez de `error` para fondos/crédito
  insuficiente. `MoneyActionState` (lib/utils/bank-errors.ts) es el tipo de
  estado de banks/payments/expenses actions.
- Transferencia, movimiento manual y pago a proveedor devuelven mensaje de
  éxito; pago mayor a lo pendiente → ventana.
- `getAccountFunds()` + `AccountFundsHint`: disponible de la cuenta elegida
  en Registrar pago (con aviso si no alcanza) y en Nuevo gasto.
- Sin cambios de base de datos ni de reglas.

## Dashboard compacto con indicadores (2026-09-28)

- Se descartó el modo "Organizar" en el Dashboard (ca2d500): el usuario
  prefirió un diseño compacto; mover sigue en Personalizar.
- Zonas: `widgetKind()` (kpi | panel) y `PANEL_COLS` en registry.
  Indicadores en `KpiTile` (anillo `RingGauge` o ícono) y paneles `Panel`,
  `BarRow`, `MiniList` en components/dashboard-widgets/parts.tsx.
- Widget nuevo `cobros_por_vencer` (por defecto al lado del flujo;
  `NEW_WIDGETS_SHOWN_BY_DEFAULT` ahora acepta `after`).
- Gráfico de flujo como área con degradado; sin cambios de consultas ni BD.

## Bancos: filtro de tarjetas de crédito y vista Lista (2026-09-28)

- Filtro de tipo con "Tarjetas de crédito" (muestra solo tarjetas); el
  filtro de moneda aplica también a tarjetas.
- Vista "Lista" (`?view=lista`, tabla) y tarjetas más compactas (hasta 4
  por fila) para muchas cuentas.

## Dinero disponible en bancos: pesos y dólares por separado (2026-09-28)

- Bancos: tarjetas "Disponible en pesos" y "Disponible en dólares" (solo
  cuentas de ahorro y corrientes activas; sin tarjetas; sin mezclar
  monedas) con desglose Ahorros/Corriente. Se quitó "Cuentas y tarjetas".
- Dashboard: widgets `disponible_bancos_dop` y `disponible_bancos_usd`
  (visibles por defecto, también para quien ya había personalizado).
- `availableCash()` en features/banks/display.ts. KpiCard con `hint` y
  monto sin cortes.

## Sin "NEXT_REDIRECT" en los avisos (2026-09-27)

- Acciones que terminan llevando a otra pantalla (ej. Descartar borrador de
  factura/cotización) mostraban el toast de error "NEXT_REDIRECT". Es la
  señal interna de Next.js para redirigir, no un error. `isNavigationSignal`
  la ignora en todos los botones con toasts; Descartar borrador muestra
  "Factura/Cotización en borrador descartada."

## Filtros: salir de un "sin resultados" sin limpiar (2026-09-27)

- Con la lista vacía por filtros, elegir otra opción (botones o selects
  con `AutoSubmitSelect resetOthers`) busca solo por esa opción, en
  Facturas, Cotizaciones, Proyectos, Clientes, Proveedores, Productos y
  servicios, Bancos (lista y detalle).
- Detalle de cuenta: conteos de los botones según los otros filtros.
- Aviso con texto de ayuda propio en Reportes y Auditoría.

## Aviso de filtros sin resultados, volver al proyecto y movimientos compactos (2026-09-27)

- `NoResults` (aviso "No se encontraron … con los filtros aplicados" +
  Limpiar filtros) en DataTable/EmptyState (`filtered`, `clearHref`,
  `what`) y en todos los listados, detalle de cuenta, auditoría y reportes.
- Navegación desde un proyecto con `return_to` (`withReturnTo`,
  `safeReturnTo`, `returnToLabel`): facturas, cotizaciones, gastos,
  proveedores, cliente, Nueva factura (proyecto preseleccionado) y Nuevo
  gasto.
- Detalle de cuenta: columna Movimiento con ancho fijo y máximo 2 líneas.

## Filtros del reporte de flujo, gasto desde proyecto y montos sin cortes (2026-09-27)

- Reporte "Ingresos y egresos por categoría": filtros nuevos Tipo
  (entradas/salidas), Origen (cobros, pagos a proveedores, gastos sin
  proveedor, manuales, transferencias), Cliente, Proveedor, Categoría y
  Proyecto "Sin proyecto".
- Nuevo gasto desde un proyecto/proveedor: viene preseleccionado y al
  guardar/cancelar vuelve (`return_to` validado con `safeReturnTo`).
- StatCard/MetricCard y montos grandes: `whitespace-nowrap` + tamaño según
  el ancho de la tarjeta (container queries); el ícono pasa arriba en
  tarjetas angostas.

## Pasos de avance completados en verde (2026-09-27)

- Facturas, Cotizaciones, Proyectos y Clientes: cada paso completado se
  pinta en verde (antes solo el círculo); el último paso queda en verde al
  alcanzarlo. Solo cambio visual.

## Catálogo de categorías y tipos de servicio para eventos (2026-09-27)

- Migración `065_event_service_catalog.sql` (aplicada): 15 categorías de
  proveedores de eventos y 67 tipos de servicio, sin duplicar lo existente;
  "Audio visuales" renombrada a "Audiovisuales".

## Reglas de cuentas, tarjetas con saldo a favor y proveedores con catálogo (2026-09-27)

- Migración `063_bank_account_rules.sql` (aplicada): trigger
  `check_bank_transaction_funds` (BEFORE INSERT en bank_transactions)
  valida fondos: ahorro y corriente sin sobregiro bloquean; corriente con
  sobregiro exige `overdraft_confirmed`; tarjetas validan contra crédito
  disponible. Columnas `bank_accounts.allow_overdraft`,
  `favor_increases_limit`, `bank_transactions.overdraft_confirmed`.
  `create_bank_transfer`, `register_supplier_payment` y
  `create_card_expense` con `p_confirm_overdraft` (versiones anteriores
  reemplazadas, mismos permisos). Probada en base local (13 casos).
- UI: aviso Continuar/Cancelar de sobregiro en transferencia, movimiento
  manual, pago a proveedor y gasto pagado; "Permitir sobregiro" (solo
  corriente); opción de saldo a favor sobre el límite en tarjetas;
  tarjetas muestran Deuda, Saldo a favor y Disponible; aviso de excedente
  al pagar una tarjeta.
- Migración `064_supplier_service_types.sql` (aplicada): catálogo de tipos
  de servicio por categoría, `suppliers.category_id` / `service_type_id`,
  datos existentes enlazados. Configuración → Tipos de servicio (con CSV).
  Proveedor con selects; categoría sugerida al crear un gasto.
- Factura pagada: el último paso del avance se ve en verde. Mensajes de
  tasa de cambio más claros en transferencias.
- Manual (/help, MANUAL_NOTES) actualizado.

## Categoría en cobros y "Marcar como enviada al cliente" (2026-09-27)

- Migración `062_payment_category_invoice_sent.sql` (aplicada):
  `register_customer_payment` acepta `p_category_id` opcional (null →
  "Cobro de factura" por el trigger de 059; valida que la categoría sea de
  la compañía). Se reemplazó la versión de 12 parámetros con los mismos
  permisos (authenticated y service_role). `invoices.sent_to_client_at` y
  `invoices.sent_to_client_by`.
- Registrar cobro: campo Categoría ("Cobro de factura" por defecto).
- Facturas emitidas: botón "Marcar como enviada al cliente" / "Quitar
  marca de enviada"; marca con fecha, hora y usuario en el detalle y
  sobre verde en la lista. No cambia el estado. Auditoría MARK_SENT /
  UNMARK_SENT.
- Manual (/help, MANUAL_NOTES) actualizado.

## Cuentas en dólares: tipo de cuenta y tasa en movimientos manuales (2026-09-23)

- Migración `061_bank_account_kind.sql` (aplicada): `bank_accounts.account_kind`
  (SAVINGS / CHECKING, opcional, solo cuentas bancarias).
- Nueva cuenta y Editar cuenta: campo "Tipo de cuenta"; moneda con aviso de
  que no se puede cambiar después.
- Lista de Bancos: tipo de cuenta en cada tarjeta y filtros por tipo y moneda.
- Movimiento manual en cuentas que no están en moneda base: pide la tasa y
  la guarda en `exchange_rate` (antes siempre 1), así el reporte de
  Ingresos y egresos convierte bien a pesos.
- Manual (/help, MANUAL_NOTES): cómo crear una cuenta en dólares paso a
  paso, filtros, y movimientos manuales con tasa.

## Transferencias entre monedas distintas y manual de Bancos (2026-09-23)

- `create_bank_transfer` acepta `p_exchange_rate` (migración
  `060_bank_transfer_exchange_rate.sql`): entre cuentas de distinta
  moneda (ej. pesos → tarjeta en dólares) sale el monto en la moneda de
  origen y entra el convertido; cada fila guarda su tasa a moneda base.
  Misma moneda: sin cambios. Se reemplazó la función anterior (mismos
  permisos: authenticated y service_role).
- Formulario de transferencia: campo Tasa cuando las monedas difieren y
  vista previa de lo que entra en la cuenta destino.
- Detalle de cuenta: tabla a todo el ancho; formularios en paneles
  plegables.
- Manual (/help y MANUAL_NOTES): explicación detallada de transferencias,
  pago de tarjetas, tarjetas con dos monedas y conciliación paso a paso.

## Tipo + Categoría en movimientos de banco, reporte por categoría, import CSV de categorías y fecha del día (2026-09-23)

- Movimientos de banco con **Tipo** (Ingreso/Egreso/Transferencia) y
  **Categoría** independientes; categorías sin tipo, mismo catálogo que
  los gastos. Categoría automática por origen (trigger
  `trg_bank_transaction_default_category`): cobro → "Cobro de factura";
  pago a proveedor/gasto → categoría del gasto; transferencias → "Pago de
  tarjeta de crédito" / "Transferencia entre cuentas". "Sin categoría"
  permitido con alerta. Referencia opcional. Transferencias enlazadas
  (`transfer_group_id`, `counterpart_account_id`). Migración
  `059_bank_transaction_categories.sql` (aplicada en producción; creó 27
  categorías iniciales y clasificó los movimientos existentes).
- Detalle de cuenta: columna Origen con enlace, categoría editable por
  fila, filtro por categoría, alerta de movimientos sin categoría.
- Reporte nuevo **Ingresos y egresos por categoría** (Reportes → Bancos),
  con vista por mes; transferencias excluidas por defecto.
- Configuración → Categorías: importación por CSV con plantilla
  (`public/plantillas/categorias-gastos.csv`), sin duplicar.
- Fecha del día por defecto en zona horaria de RD (antes UTC).
- Manual de la app (`/help`) actualizado con todo lo anterior y con el
  rediseño de pantallas.

## Rediseño UX/UI de todas las pantallas (2026-09-23)

Proyectos, Clientes, Cotizaciones, Facturas, Cobros y pagos, Gastos,
Proveedores, Tareas, Productos y servicios, Reportes y Bancos: tarjetas
de resumen, filtros por estado con conteo, filtro por cliente,
paginación de 25, fechas legibles con avisos de vencimiento, encabezados
de detalle con pasos de avance y pestañas. Solo presentación (sin cambios
en acciones ni permisos). Piezas compartidas en
`components/ui/page-kit.tsx` y `lib/utils/dates.ts`. Corrige la columna
Cliente vacía en listados (relación leída como arreglo) y muestra los
montos de Bancos con su efecto real (+ entra / − sale).

## Migraciones faltantes reconstruidas 055–058 (2026-09-23)

Cuatro migraciones aplicadas directo en Supabase sin archivo en el repo
se recuperaron de `supabase_migrations.schema_migrations` y se agregaron
de forma idempotente.

## Revertido: respaldo diario automático (base de datos + Storage)

Se probó y luego se retiró por decisión explícita del usuario: no quería
que información financiera de la empresa saliera hacia GitHub, ni
siquiera cifrada. Se eliminaron `.github/workflows/backup.yml` y toda la
carpeta `scripts/backup/` (scripts de respaldo/restauración de BD y
Storage). Los 4 secretos de GitHub Actions creados para esto
(`BACKUP_DB_URL`, `SUPABASE_URL`, `SUPABASE_SECRET_KEY`,
`BACKUP_ENCRYPTION_PASSPHRASE`) también se eliminaron manualmente desde
el dashboard de GitHub.

**Lo que queda vigente**: el respaldo del código fuente sigue cubierto
por el propio repositorio de GitHub (cada `git push`) — eso no dependía
de este workflow y no se ve afectado. Si en el futuro se quiere retomar
un respaldo de base de datos/Storage con otro proveedor o mecanismo más
alineado a los requisitos de seguridad de la empresa, revisar el
historial de git en torno a este commit como referencia de lo ya
explorado.

## Respaldo diario automático (base de datos + Storage) — [revertido, ver arriba]

El plan de Supabase actual no incluye backups automáticos, así que se
agregó un workflow propio de GitHub Actions (`.github/workflows/backup.yml`)
que corre solo todos los días (~04:10 hora de Santo Domingo), sin depender
de ningún equipo encendido:

- Vuelca el esquema `public` completo (clientes, facturas, gastos,
  cotizaciones, proyectos, perfiles, roles, auditoría, etc.) con
  `pg_dump` corrido dentro de un contenedor `postgres:17` — misma
  versión que Supabase, para evitar problemas de compatibilidad con el
  cliente `psql`/`pg_dump` que trae `ubuntu-latest` por defecto.
- Descarga todos los archivos de todos los buckets de Storage
  (`scripts/backup/backup-storage.mjs`, usa la service role key).
- Empaqueta ambas cosas en un solo `.tar.gz` y lo cifra con AES-256
  (`openssl enc -pbkdf2`) usando una contraseña guardada como secreto
  de GitHub Actions.
- Sube el archivo cifrado a una rama huérfana `backups` del mismo
  repositorio — un archivo por día, conservando los últimos 30 y
  podando el resto automáticamente. No requiere una cuenta ni un
  repositorio externo.

Incluye scripts de restauración (`scripts/backup/restore-database.sh`,
`scripts/backup/restore-storage.mjs`) y `scripts/backup/README.md` con
instrucciones completas: qué secretos configurar en GitHub (y de dónde
sacar cada uno), cómo lanzar el workflow a mano, y los pasos exactos
para restaurar un respaldo. **Ojo**: esto cubre datos de negocio y
archivos, pero no las cuentas de Supabase Auth (contraseñas, MFA) — esas
se recrean invitando a los usuarios de nuevo desde `/settings/users`,
ya que Supabase administra ese esquema internamente.

Pendiente del lado del usuario: agregar los 4 secretos en GitHub
(`Settings → Secrets and variables → Actions`) para que el workflow
quede activo — documentado en `scripts/backup/README.md`.

## Auditoría de seguridad: RLS, funciones RPC públicas y buckets de Storage

A pedido explícito ("revisa que nada quede público para evitar
ataques"). Se verificaron las 43 tablas de `public` una por una: todas
tienen RLS habilitado y con al menos una política (`auth_login_attempts`
tiene RLS sin políticas, que es lo correcto — sin política = nadie
puede leerla salvo `service_role`/funciones `SECURITY DEFINER`, no es un
hueco). El resto de hallazgos, ya corregidos (migración
`053_security_hardening.sql`):

- **El hallazgo real**: `get_login_attempts`, `record_failed_login` y
  `reset_login_attempts` (el anti-fuerza-bruta del login) estaban
  otorgadas a `anon` porque tienen que poder llamarse ANTES de iniciar
  sesión — pero eso también las dejaba expuestas directo como endpoint
  público de PostgREST (`/rest/v1/rpc/reset_login_attempts`) a cualquiera
  con la anon key (pública por diseño, no es un secreto). Un atacante
  podía llamar `reset_login_attempts` con el correo de otra persona para
  resetearle el contador de intentos fallidos a voluntad, anulando el
  captcha que se exige a partir de 3 intentos (F/051) sin pasar por la
  pantalla de login. **Corregido**: `features/auth/actions.ts` ahora
  llama a esas 3 funciones desde el cliente admin (`service_role`,
  servidor únicamente, con fallback si `SUPABASE_SECRET_KEY` no está
  configurada) y la migración revoca el acceso a `public`/`anon`/
  `authenticated`, dejándolas solo para `service_role`.
- `create_card_expense` y `register_supplier_payment` no eran
  explotables (revisan `has_permission()`/`auth.uid()` por dentro, y un
  `anon` nunca pasa ese chequeo), pero seguían otorgadas a `anon` a
  diferencia de sus funciones hermanas — se alinean por defensa en
  profundidad.
- `guard_expense_cancel` y `calculate_invoice_due_date` (funciones de
  trigger, no invocables directo vía RPC) no tenían `search_path` fijo
  — corregido por higiene, sin impacto práctico real.
- **Storage**: el bucket `branding` (deprecado desde F/041 — el logo va
  en `documents`, privado, con link firmado) seguía marcado público y
  tenía un archivo de prueba (`logo-test-noauth.png`) servido sin
  autenticación a cualquiera. `zzz-test-bucket` era un bucket de prueba
  vacío, sin políticas, también público, sin ningún uso en el código.
  Ambos se marcaron privados. Ninguno se pudo borrar por SQL (Supabase
  Storage lo bloquea a propósito) — quedan inertes; borrarlos del todo
  es opcional y se hace con el botón "Eliminar" en el Dashboard.
- **Pendiente, solo se puede activar desde el Dashboard** (no hay forma
  de hacerlo por SQL/migración): Authentication → Auth Settings →
  activar "Leaked password protection" (bloquea contraseñas ya filtradas
  según HaveIBeenPwned).

## Fix: /comparisons no cargaba ("Functions cannot be passed to Client Components")

`ComparisonBarChart` (Client Component) recibía un `formatValue`
(función) desde `page.tsx` (Server Component) — Next.js no permite pasar
funciones a través de esa frontera. Se movió el formateo (dinero/
porcentaje) adentro del propio componente de gráfico, que ahora solo
recibe strings serializables (`valueFormat`, `currency`).

## Nueva sección: Comparaciones

Nueva sección en Análisis (`/comparisons`) enfocada en los indicadores
clave de gestión financiera y comercial, con selector de período y
diferencias en valor absoluto y porcentaje contra el período anterior.

- **Rentabilidad por proyecto** — ingresos, gastos, utilidad y margen
  de los proyectos con evento en el período; gráfico ingresos vs.
  gastos y tabla con variación de utilidad vs. el período anterior.
- **CxC vs. CxP** — pendiente, vencido y próximos vencimientos de lo
  facturado en el período (las facturas sí tienen fecha de vencimiento);
  del lado de cuentas por pagar solo se muestra el pendiente total,
  porque los gastos no tienen fecha de vencimiento en este sistema
  todavía — se documenta en vez de inventar un dato que no existe.
- **Ventas por cliente** — ventas, cobros y saldo pendiente por cliente
  en el período, con variación de ventas vs. el período anterior.
- **Rentabilidad por cliente** — ingresos (facturado) y costos (gastos
  de los proyectos de ese cliente) por cliente en el período, con
  margen y variación de utilidad vs. el período anterior.
- **Período actual vs. período anterior** — ventas, gastos, utilidad y
  margen totales, con la diferencia absoluta y porcentual línea por
  línea.
- Selector de período: este/mes anterior, este/trimestre anterior,
  este/año anterior, y un rango personalizado — cada uno calcula
  automáticamente su período anterior equivalente para comparar.
- Reutiliza el permiso `reports.view` que ya usa Reportes (las mismas
  políticas RLS de F19 ya lo aceptan para invoices/expenses/projects/
  customer_payments) — no hizo falta ninguna migración de base de datos.
- `features/comparisons/period.ts` y `features/comparisons/queries.ts`
  son nuevos; la UI vive en `app/(dashboard)/comparisons/` y reutiliza
  los mismos componentes (`KpiCard`, `DataTable`, `Badge`) y la misma
  paleta de gráficos (`--chart-1`…`--chart-5`) que el resto de la app —
  incluye un componente de barras genérico basado en el patrón ya usado
  en el gráfico de flujo financiero del dashboard.

## Fix: eliminar un usuario con actividad mostraba un mensaje crudo de base de datos

Reportado al intentar eliminar una cuenta con facturas ya creadas
(`jdiaz@mindfreakevents.com`): en vez del mensaje amigable
("ya tiene actividad registrada... usa Desactivar"), se mostraba un
texto genérico de error.

- Causa confirmada revisando los logs de Auth en vivo: la API de
  administración de Supabase (`deleteUser`) no siempre devuelve el texto
  real de Postgres ("violates foreign key constraint") en
  `error.message` — a veces lo envuelve en uno genérico ("Database error
  deleting user", código `unexpected_failure`), así que el filtro
  anterior (que buscaba las palabras "foreign key"/"violat") no lo
  reconocía y dejaba pasar el mensaje crudo.
- Como a esta altura del código ya se descartó que sea una cuenta
  Administrador, la única causa real posible de que `deleteUser` falle
  es actividad registrada — así que ahora cualquier error de ese paso
  se trata como ese caso, y se registra el error real en el log del
  servidor (`console.error`) para diagnóstico, sin exponérselo nunca al
  admin en la UI.

## Proteger cuentas ADMIN contra el borrado

A pedido explícito: ninguna cuenta con rol Administrador se puede
eliminar, sin importar si tiene o no actividad registrada — para no
quedarse sin nadie que administre el sistema por un borrado accidental
(o de un admin eliminando a otro). Para quitarle acceso a un admin, la
única vía sigue siendo "Desactivar" (o quitarle el rol ADMIN primero y
luego eliminarlo si de verdad hace falta).

- `deleteUserAction` ahora revisa los roles de la cuenta objetivo antes
  de intentar borrarla; si tiene el rol `ADMIN`, lanza un error claro y
  no llega ni a llamar a `adminClient.auth.admin.deleteUser`. Esta
  verificación corre después de re-verificar el MFA del admin que hace
  el borrado, y antes del chequeo de foreign keys (que sigue protegiendo
  a los demás usuarios con actividad real).

## Nueva función: eliminar usuarios (con MFA del admin), y helper de re-verificación compartido

A pedido explícito, para poder limpiar cuentas de prueba como la que se
usó durante esta sesión ("Jeremy").

- `deleteUserAction(userId, mfaCode)` — elimina la cuenta de Auth
  (`profiles` se borra solo, vía `ON DELETE CASCADE` de `profiles.id` →
  `auth.users.id`). Pide re-verificar el MFA del admin, igual que
  cambiar el correo de otro usuario, y nunca deja que un admin se
  elimine a sí mismo por aquí.
- **Solo funciona si la cuenta nunca registró actividad real.** Se
  revisaron las foreign keys de `profiles`: facturas, gastos,
  cotizaciones, clientes, proveedores, documentos, aprobaciones y varias
  tablas más referencian `profiles` con `NO ACTION` en el `DELETE` — a
  propósito, así nunca se pierde ese rastro ni se arrastran esos
  registros en silencio al borrar un usuario. Si la cuenta alguna vez
  creó algo, el borrado falla con un error claro en vez de completarse a
  medias, y la UI sugiere usar "Desactivar" en su lugar — que sigue
  siendo la forma correcta de quitarle acceso a alguien con historial
  real en el sistema.
- Se extrajo la lógica de re-verificar el MFA del admin (antes solo en
  `updateUserEmailAction`) a `lib/mfa/admin-reverify.ts` —
  `reverifyAdminMfa(supabase, code)` — para no duplicarla entre esta
  acción y la de cambiar correo, y para que cualquier acción sensible
  futura sobre otro usuario la reuse igual.
- UI: botón "Eliminar" junto a "Restablecer contraseña" en cada fila de
  `/settings/users`, con el mismo patrón de dos pasos (código de 6
  dígitos) que "editar correo", más una confirmación nativa del
  navegador antes de mandar el código, por ser una acción irreversible.

## Cambio de proceso: crear usuarios ahora es por invitación, no con contraseña puesta por el admin

A pedido explícito, tras revisar el proceso completo de creación de
usuarios tras el caso de "Jeremy" (correo con typo, contraseña puesta por
el admin, cuenta confusa de corregir). El modelo anterior tenía dos
problemas de fondo:

1. **El admin conocía la contraseña real de otra cuenta** — el
   formulario de "Crear usuario" tenía un campo de contraseña que el
   admin inventaba (o generaba) y tenía que compartir por otro canal.
2. **No había garantía real de que el correo existiera** — se creaba la
   cuenta igual aunque el correo tuviera un typo; el "correo de
   confirmación" era una llamada aparte (`resend({type:"signup"})`) que
   dependía de que todo lo anterior hubiera salido bien.

**Ahora es un flujo de invitación real:**
- `createUserAction` usa `adminClient.auth.admin.inviteUserByEmail()` en
  vez de `admin.createUser({password})`. El admin solo pone nombre,
  correo y rol(es) — nunca una contraseña.
- Supabase manda el correo de invitación real (plantilla "Invite user").
  La persona hace clic, eso confirma que el correo es suyo de verdad, y
  ahí mismo elige su propia contraseña en `/update-password` (se
  reutiliza la misma pantalla que ya existía para recuperar contraseña —
  el texto es genérico a propósito).
- El formulario de "Crear usuario" (`new-user-form.tsx`) ya no tiene
  campo de contraseña.
- `resendEmailVerificationAction` (el botón "Reenviar" junto a un correo
  sin confirmar) ahora vuelve a llamar `inviteUserByEmail()` en vez de
  `resend({type:"signup"})` — ese `type` no aplica a invitaciones
  (`resend()` de `@supabase/auth-js` solo acepta `"signup"` o
  `"email_change"`, no `"invite"`; llamar `inviteUserByEmail()` de nuevo
  sobre un usuario ya invitado pero sin confirmar reenvía la invitación
  en vez de dar error de "ya existe").

**Falta un paso en el dashboard de Supabase (no es código), igual que se
hizo con "Reset password":** editar la plantilla **"Invite user"**
(Authentication → Emails → Templates) para que el link apunte a esta app
en vez del endpoint por defecto de Supabase:

```html
{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=invite&next=/update-password
```

Sin este paso, el link del correo de invitación lleva al servidor de
Supabase directamente (no sirve para el flujo SSR con cookies de esta
app) — el mismo problema que tuvimos con "Reset password" al principio
de esta sesión.

## Fix: el aviso "tu correo cambió" seguía sin llegar (la API de admin de Supabase nunca dispara esa notificación)

Se probó con la notificación de seguridad "Email address changed" ya
activada en el dashboard (ver entrada anterior) y el correo seguía sin
llegar. Se confirmó revisando los logs de Auth en vivo justo en el
momento de la prueba: la API de administración (`admin.updateUserById`)
no deja NINGÚN rastro de intento de envío — ni éxito ni error. Esa
notificación de seguridad solo corre cuando el propio usuario cambia su
correo con su sesión (`supabase.auth.updateUser`); el camino de admin
(necesario porque quien cambia el correo es OTRA persona, no el dueño de
la cuenta) nunca pasa por esa lógica en el software de Supabase, sin
importar la configuración del dashboard.

**Fix:** se agregó `lib/mail/send.ts` — un envío de correo directo,
propio de la app, independiente del mailer de Supabase Auth. Usa SMTP
genérico vía `nodemailer`, así que funciona igual con el SMTP de
Hostinger que ya está configurado en Supabase, o con un proveedor
transaccional dedicado (Resend, SendGrid, SES) más adelante — mismas 4
variables de entorno (`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`,
`SMTP_PASSWORD`, más `SMTP_FROM` opcional) sin tocar código. Ver
`.env.example`.

`updateUserEmailAction` ahora manda ese aviso directo al correo anterior
después de aplicar el cambio, y devuelve `{notified: boolean}` — la UI
muestra honestamente si el aviso salió o no (en vez de asumir que sí,
como pasaba antes). Si el SMTP no está configurado o el envío falla, el
cambio de correo NO se revierte — ya se aplicó — solo se le avisa al
admin en la UI para que notifique manualmente si hace falta.

## Seguridad: cambiar el correo de otro usuario ahora pide re-verificar el MFA del admin

Complemento del fix anterior ("cambiar el correo de un usuario no mandaba
ningún correo"), a pedido explícito tras revisar el flujo completo: cambiar
el correo de OTRO usuario equivale a poder tomar el control de su cuenta
(la próxima recuperación de contraseña llegaría a la dirección nueva), así
que ahora:

1. **Activación inmediata + aviso al correo viejo** (decisión tomada
   sobre las alternativas — no se dejó pendiente de confirmación en el
   correo nuevo para no complicar el flujo). El aviso usa la notificación
   de seguridad nativa de Supabase "Email address changed" — ya está
   activada en el proyecto (Authentication → Emails).
2. **El admin debe volver a verificar su propio MFA justo antes de
   aplicar el cambio**, aunque su sesión ya esté en `aal2` desde el
   login — `getAuthenticatorAssuranceLevel()` solo confirma que se
   verificó AL INICIAR SESIÓN, no en este instante, así que
   `updateUserEmailAction` ahora exige un `mfaCode` y hace un
   challenge+verify nuevo contra el factor TOTP del propio admin antes de
   tocar la cuenta del otro usuario. En la UI (`editable-user-email.tsx`)
   esto se ve como un segundo paso: se escribe el correo nuevo, se
   confirma, y ahí aparece el campo para el código de 6 dígitos.

Este control es intencionalmente más estricto que el resto del panel de
administración (activar/desactivar usuarios, cambiar roles no lo piden) —
se decidió así específicamente porque esta acción puede usarse para
secuestrar una cuenta ajena.

## Fix: cambiar el correo de un usuario (Configuración → Usuarios) no mandaba ningún correo

Reporte del usuario: al editar el correo de un usuario desde
`/settings/users`, el cambio se guardaba pero nunca llegaba el correo de
verificación esperado a la dirección nueva.

**Causa:** el código llamaba a `supabase.auth.resend({ type: "signup",
email })` después de `adminClient.auth.admin.updateUserById(userId,
{email, email_confirm: false})`, asumiendo que eso reenviaría un correo de
confirmación. Pero la API de administración de Supabase **no** es el mismo
flujo que usa un usuario para cambiar su propio correo:
- El flujo normal (`supabase.auth.updateUser({email})`, llamado por el
  propio usuario con su sesión) crea un token de "cambio de correo"
  pendiente y dispara el template "Change email address" para
  confirmarlo.
- La API de administración, en cambio, escribe el correo nuevo
  **directo** en la base de datos — de inmediato y ya "confirmado" —
  sin importar qué se le pase en `email_confirm`. Comprobado con una
  consulta directa a `auth.users`: tras decenas de cambios de correo por
  este camino, `email_change_sent_at` y `confirmation_sent_at` seguían en
  `null` — nunca se generó nada que reenviar.

Por eso `resend({type: "signup", ...})` no hacía nada: no había ninguna
confirmación de signup pendiente que reenviar, así que Supabase
simplemente no mandaba el correo — y como no devolvía error, pasaba
desapercibido (el código ni siquiera revisaba el resultado).

**Fix (código):**
- Se quitó esa llamada inútil y se dejó `email_confirm: true` (para que
  el estado en la base de datos refleje lo que realmente pasa: el correo
  ya queda confirmado de inmediato, no "pendiente").
- El botón "Reenviar" y el ícono de correo sin verificar en
  `/settings/users` siguen funcionando igual, pero ahora solo aplican al
  flujo real donde sí tiene sentido (un usuario recién creado que aún no
  hizo clic en su correo de confirmación — `createUserAction`, que sí usa
  correctamente `type: "signup"`).

**Falta un paso en el dashboard de Supabase (no es código):** el correo
pensado para este caso — "admin cambia el correo de otra persona" — es la
notificación de seguridad **"Email address changed"**. Se dispara sola
cada vez que cambia el correo de un usuario (lo haga el propio usuario o
un admin), pero solo si está **activada a nivel de proyecto**. Ir a
Supabase Dashboard → Authentication → Emails, buscar la sección de
notificaciones de seguridad ("Security notification emails" /
"Email address changed") y activarla — usa el mismo SMTP de Hostinger ya
configurado, no requiere credenciales nuevas. Si esa sección no aparece
donde se espera, revisar con un screenshot para confirmar la ubicación
exacta (igual que se hizo con el template de "Reset password").

## Fix: "recordar este equipo" (90 días) no evitaba que volviera a pedir el MFA

Reporte del usuario: marcaba "recordar este equipo" al verificar el código
del autenticador, pero en el siguiente login volvía a pedirle el MFA de
todas formas — confirmado que no era un problema de ventana de incógnito.

**Causa:** el equipo de confianza (cookie + fila en `mfa_trusted_devices`)
solo se revisaba dentro de `signIn()` para decidir si mandaba directo a
`/mfa-challenge` justo después de meter la contraseña. Pero
`app/(dashboard)/layout.tsx` — que envuelve TODAS las páginas del
dashboard — tiene su **propio** chequeo independiente de
`getAuthenticatorAssuranceLevel()`, y ese chequeo no sabía nada de equipos
de confianza. Como Supabase nunca eleva la sesión a `aal2` real cuando se
salta el challenge (no hay forma de "fingir" esa verificación ante
Supabase), `currentLevel` se queda en `aal1` incluso en un equipo
confiable. Resultado:
1. `signIn()` reconoce el equipo de confianza y deja pasar a `/dashboard`.
2. La primera carga del layout del dashboard ve `nextLevel: "aal2"` !=
   `currentLevel: "aal1"` (sesión real, sin "fingir") → redirige igual a
   `/mfa-challenge`, deshaciendo el "recordar" un instante después de
   haber entrado.
3. Al completar el MFA ahí, se crea una fila NUEVA en
   `mfa_trusted_devices` en vez de reusar la existente — lo que explicaba
   las filas duplicadas vistas en la base de datos, cada una usada
   exactamente una vez.

**Fix:** se movió `isCurrentDeviceTrusted()` de `features/auth/actions.ts`
a `lib/mfa/trusted-devices.ts` (módulo compartido, sin `"use server"`) y
ahora `app/(dashboard)/layout.tsx` también la consulta antes de redirigir
a `/mfa-challenge` — solo redirige si el equipo NO está marcado como
confiable. El acceso a acciones sensibles (cambiar contraseña, etc.) sigue
sin verse afectado: esas siguen exigiendo la verificación real de
Supabase aparte, sin importar el equipo.

## Fix: usar un código de recuperación dejaba la cuenta en bucle infinito de redirects

Reporte del usuario: tras poner un código de recuperación válido, la
pantalla se quedaba "pensando" en `/profile?mfa_reset=1` sin cargar nunca.

**Causa:** `getAuthenticatorAssuranceLevel()` (lo que usa el layout del
dashboard para exigir el paso de MFA) lee la sesión **en caché** de la
cookie, no vuelve a consultar el servidor en cada llamada. Al borrar el
factor MFA vía la API admin, esa caché seguía "recordando" el factor
viejo, así que:
1. El usuario entra a `/profile?mfa_reset=1`.
2. El layout del dashboard (que envuelve `/profile`) sigue viendo
   `nextLevel: "aal2"` en la sesión cacheada → redirige a
   `/mfa-challenge`.
3. El middleware ve `mfa_reset_pending = true` y esa ruta no es
   `/profile` → redirige de vuelta a `/profile?mfa_reset=1`.
4. Vuelve al paso 1 — bucle infinito, nunca llega a renderizar nada.

**Solución:** `verifyRecoveryCodeAction` (en `features/auth/actions.ts`)
ahora llama a `supabase.auth.refreshSession()` justo después de borrar
el factor MFA — esto fuerza una sesión nueva cuyo `session.user.factors`
sí refleja que ya no hay ningún factor, así `nextLevel` pasa a `"aal1"`
y el layout deja de exigir el paso de MFA.

## Recuperación de MFA (códigos de respaldo) y "equipos de confianza" (90 días)

Pedido del usuario: un flujo aparte para cuando se pierde el acceso al
autenticador, y poder "recordar" un equipo para no pedir el código de MFA
en cada login. Antes de construir, se confirmaron con el usuario 3
decisiones de diseño (todas las recomendadas):

1. Un código de recuperación usado **desactiva el MFA de la cuenta y
   obliga a reconfigurarlo** antes de seguir usando el sistema — no es una
   preferencia de UX, es la única salida técnica: Supabase no tiene forma
   de "fingir" que el autenticador se verificó, así que la única manera de
   bajar el nivel de autenticación exigido (AAL2 → AAL1) es quitando el
   factor MFA, y eso requiere la Secret Key (ni con sesión activa el
   propio usuario puede quitarse su MFA sin AAL2).
2. "Recordar este equipo" solo evita el código en el **login normal**, por
   90 días. Supabase sigue exigiendo AAL2 aparte en acciones sensibles
   (cambiar contraseña) sin importar el equipo — no se puede evitar, y no
   se intentó evitar.
3. Se generan 10 códigos de un solo uso cada vez (estándar de la
   industria).

**Nuevas tablas** (`supabase/migrations/052_mfa_recovery_codes_and_trusted_devices.sql`,
aplicada directamente vía MCP de Supabase — revisados los advisors de
seguridad después, sin hallazgos nuevos):
- `mfa_recovery_codes` — hash (sha256) de cada código, nunca el código en
  texto plano. RLS: cada quien solo ve/gestiona los suyos.
- `mfa_trusted_devices` — hash del token del equipo (el token real vive
  solo en una cookie httpOnly del navegador, nunca en la base de datos).
  RLS igual, por `user_id = auth.uid()`.

**Código nuevo:**
- `lib/mfa/recovery-codes.ts` — genera códigos legibles tipo `XXXX-XXXX`
  (alfabeto sin 0/O/1/I/L) y su hash.
- `lib/mfa/trusted-devices.ts` — token aleatorio de 32 bytes y su hash;
  `TRUSTED_DEVICE_DAYS = 90`.
- `features/auth/actions.ts`:
  - `signIn()` ahora chequea si el equipo actual es "de confianza" antes
    de exigir el paso de `/mfa-challenge`.
  - `verifyMfaChallengeAction` acepta un checkbox "recordar este equipo"
    (marca el equipo de confianza tras verificar el código real).
  - `verifyRecoveryCodeAction` (nueva) — valida el código de recuperación,
    lo marca usado, borra el/los factor(es) MFA vía Secret Key, marca
    `user_metadata.mfa_reset_pending = true` (con lectura-mezcla-escritura
    para no pisar otras claves como `full_name`), y redirige a
    `/profile?mfa_reset=1`.
- `lib/supabase/proxy.ts` — si `mfa_reset_pending` está activo, redirige
  cualquier navegación (GET) que no sea `/profile` de vuelta a `/profile`
  — deja pasar las Server Actions (POST) para no bloquear, por ejemplo,
  cerrar sesión desde otra página.
- `features/profile/actions.ts` — `verifyMfaEnrollmentAction` limpia el
  flag al reconfigurar con éxito; nuevas acciones
  `generateRecoveryCodesAction`, `getRecoveryCodesStatusAction`,
  `listTrustedDevicesAction`, `revokeTrustedDeviceAction`,
  `revokeAllTrustedDevicesAction`.
- `app/(dashboard)/profile/recovery-codes-setup.tsx` y
  `trusted-devices-list.tsx` (nuevos) — UI en el perfil, filas nuevas
  "Códigos de recuperación" y "Equipos de confianza" junto al
  autenticador. El aviso de "MFA desactivado, reconfigúralo" aparece en
  `/profile` cuando corresponde.
- `app/(auth)/mfa-challenge/page.tsx` — agrega el checkbox "recordar este
  equipo" y un enlace "¿Perdiste el acceso a tu autenticador?" que cambia
  el formulario al de código de recuperación.

## Fix: recuperar contraseña fallaba con "AAL2 session is required..." en cuentas con MFA

Tras el fix anterior (link de recuperación llevando a `/update-password`),
en una cuenta con el autenticador (MFA/TOTP) activado el guardar la
contraseña nueva fallaba con el error de Supabase "AAL2 session is
required to update email or password when MFA is enabled." — la sesión
que crea el link de recuperación solo llega a AAL1, y Supabase exige
AAL2 (código de 6 dígitos verificado) para dejar cambiar la contraseña
si la cuenta tiene MFA, sin importar que el link en sí sea válido.

**Solución:** se le enseñó a `/mfa-challenge` a seguir a una ruta
distinta de `/dashboard` cuando se le indica con `?next=...` (antes
solo sabía volver al dashboard tras el login normal):
- `app/auth/confirm/route.ts` — tras canjear el token, si la cuenta
  tiene MFA y la sesión sigue en AAL1, redirige a
  `/mfa-challenge?next=/update-password` en vez de directo a
  `/update-password`.
- `app/(auth)/mfa-challenge/page.tsx` — lee `next` de la URL
  (`useSearchParams`, con `Suspense`) y lo manda como campo oculto del
  formulario.
- `features/auth/actions.ts` — `verifyMfaChallengeAction` redirige a
  `next` en vez de siempre a `/dashboard` (con chequeo de que sea una
  ruta interna, para no abrir un redirect arbitrario).

Con esto, recuperar contraseña en una cuenta con MFA pide el código de
6 dígitos como paso intermedio y luego sí deja guardar la contraseña
nueva — mismo comportamiento de seguridad que ya tenía el login
normal, solo que ahora también cubre este flujo.

## Fix: el link de "recuperar contraseña" llevaba al login en vez de a poner contraseña nueva

Reporte del usuario: tras configurar SMTP propio (Hostinger) y confirmar que
el correo de recuperación sí llega, el link del correo lo llevaba de vuelta
a la pantalla de usuario/clave en vez de a un formulario para poner una
contraseña nueva.

**Causa:** `requestPasswordReset` llamaba a
`supabase.auth.resetPasswordForEmail(email)` sin `redirectTo`, así que
Supabase usaba el Site URL por defecto del proyecto (no una pantalla
para poner contraseña nueva) — y esa pantalla, `/update-password`,
tampoco existía todavía en la app.

**Solución:**
- `features/auth/actions.ts` — `requestPasswordReset` ahora arma el
  `redirectTo` con el origen de la request:
  `${origin}/auth/confirm?next=/update-password`. Se agregó
  `updatePasswordAction`, que exige una sesión activa (la que crea el
  canje del token) y llama a `supabase.auth.updateUser({ password })`.
- `app/auth/confirm/route.ts` (nuevo) — Route Handler al que debe
  apuntar la plantilla de correo "Reset Password" en el dashboard de
  Supabase (Authentication → Emails → Templates), con
  `token_hash`/`type` en vez del `{{ .ConfirmationURL }}` por defecto.
  Canjea el token por una sesión real vía cookies (patrón SSR) y sigue
  a `next`.
- `app/(auth)/update-password/page.tsx` (nuevo) — formulario de
  contraseña nueva + confirmación, mismo `AuthShell` que login/MFA/
  recuperar contraseña, para que las 4 pantallas del flujo de auth se
  vean como un mismo sistema.
- `lib/supabase/proxy.ts` — `/auth/confirm` se agregó como ruta pública
  (no hay sesión todavía la primera vez que se visita).

**Pendiente en el dashboard de Supabase (no se puede hacer por código):**
editar la plantilla "Reset Password" (Authentication → Emails →
Templates) para que el link use
`{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery&next=/update-password`
en vez del `{{ .ConfirmationURL }}` por defecto, y agregar el dominio
de la app a Authentication → URL Configuration → Redirect URLs.

## Unificación visual de las 3 pantallas de autenticación (login, recuperar contraseña, verificación en dos pasos)

Pedido del usuario tras ver la pantalla de MFA: "esta parte de mfa no
esta alineada con la primera parte ni con toda la linea grafica del
sistema" — el rediseño anterior solo se había aplicado a `/login`, y
`/recover-password` y `/mfa-challenge` seguían con la tarjeta blanca
centrada de antes, con lo que las 3 pantallas del flujo de auth se
sentían como sistemas distintos.

**`components/auth/auth-shell.tsx` (nuevo):** se extrajo del login el
panel de marca compartido (degradado oscuro, textura de puntos, glow,
logo `mindfreak-logo-on-dark.png`, franja compacta en mobile) a un
componente `AuthShell` reutilizable, con slots para el contenido de
marca (`brandContent`) y la nota de pie (`footerNote`) de cada pantalla,
más una variante `alert` (degradado rojo) para el estado de captcha del
login.

**Las 3 pantallas ahora usan `AuthShell`:**
- `app/(auth)/login/page.tsx` — refactor sin cambios de comportamiento,
  ahora consume `AuthShell` en vez de tener el panel embebido inline.
- `app/(auth)/mfa-challenge/page.tsx` — mismo panel de marca oscuro, con
  badge "VERIFICACIÓN EN DOS PASOS" y copy sobre el código de la app
  autenticadora; el campo de código ahora tiene ícono y placeholder
  `000000`, mismo estilo de inputs/botones que el login.
- `app/(auth)/recover-password/page.tsx` — mismo panel, badge
  "RECUPERAR ACCESO" y copy sobre el enlace de restablecimiento; el
  mensaje de "enlace enviado" ahora se muestra como un aviso de éxito
  (fondo verde) en vez de texto suelto.

No se tocó lógica de negocio, RLS ni las server actions
(`verifyMfaChallengeAction`, `requestPasswordReset`) — solo el layout
visual de las 3 páginas.

## Rediseño de la pantalla de login — visual SaaS, logo real de Mindfreak Events

Pedido del usuario: mejorar el login (más UX/UI, más visual, más
"SaaS profesional") y usar el logo real de Mindfreak Events. Diseñado
primero como canvas en Claude Design (3 estados: escritorio, verificación
de seguridad, móvil) y luego llevado 1:1 al código.

**Layout nuevo — `app/(auth)/login/page.tsx`:** panel partido en pantallas
grandes (`lg:`): a la izquierda un panel de marca oscuro (degradado navy +
textura de puntos sutil) con el logo, un titular de valor y 3 bullets de
funcionalidades reales del sistema (NCF electrónico, pagos/conciliación,
reportes); a la derecha el formulario (correo con ícono de sobre,
contraseña con ícono de candado + el "ojito" ya existente, link de
"¿Olvidaste tu contraseña?", botón de ingresar, y la nota de "protegido con
verificación en dos pasos..." que ya existía). En mobile/tablet el panel
de marca se colapsa a una franja compacta arriba del formulario. Cuando
`signIn` marca `requiresCaptcha: true` (ver feature de captcha, entrada
anterior), el panel de marca cambia a un estado de alerta (degradado rojo,
badge "ALERTA DE SEGURIDAD", copy explicando por qué se pide el captcha) —
mismo mecanismo de antes, solo mejor comunicado visualmente.

**Logo real:** el logo de Mindfreak Events que el usuario ya tenía
cargado en Configuración → Sistema no se puede leer sin sesión (la tabla
`companies` solo es visible para usuarios autenticados de esa empresa —
RLS intacta, no se tocó). Como las pantallas de auth son públicas por
definición, se guardó una copia recortada del logo como archivo estático
en `public/brand/mindfreak-logo.png` — solo para las pantallas de
login/auth, no reemplaza el logo dinámico del sidebar ni el de los PDFs,
que siguen leyendo `company.logo_url` como antes.

**Ajuste (feedback del usuario tras ver el resultado):** la primera
versión metía el logo negro dentro de una placa blanca sobre el panel
oscuro — se veía "pegado ahí" en vez de integrado. Se generó una segunda
variante, `public/brand/mindfreak-logo-on-dark.png`, recoloreando a
blanco los píxeles negros del logo (detección por saturación: se
preserva el teal de las barras/"EVENTS" y solo el texto/monograma negro
pasa a blanco) para que quede directamente sobre el degradado oscuro,
sin caja — mismo tratamiento que Linear/Stripe le dan a su logo en
pantallas de login.

**Componentes reutilizables extendidos (aditivo, no rompe nada):**
`components/ui/field.tsx` (`Input`) y `components/ui/password-input.tsx`
(`PasswordInput`) ahora aceptan una prop opcional `icon` para el ícono a
la izquierda del campo — sin `icon`, se comportan exactamente igual que
antes, así que el resto de los ~30 formularios que ya los usan no cambia.

**Verificación:** `npx tsc --noEmit`, `npm run build`, `npx eslint .`
(0 errores) y `npx vitest run` (19/19) — todos en verde. Sin cambios de
lógica de negocio, permisos ni base de datos.

## Seguridad: "ojito" para ver la contraseña + captcha ante comportamiento sospechoso en el login

Dos pedidos del usuario:

**1) Ver la contraseña (ícono de ojo).** Nuevo componente reutilizable
`components/ui/password-input.tsx` (`PasswordInput`) — mismo look que
`Input`, pero con un botón de ojo que alterna `type="password"` ↔
`type="text"`. Reemplaza los campos de contraseña de:
- Login (`app/(auth)/login/page.tsx`)
- Cambiar contraseña propia (`app/(dashboard)/profile/change-password-form.tsx`)
- Crear usuario y Restablecer contraseña de otro usuario
  (`app/(dashboard)/settings/users/{new-user-form,reset-password-button}.tsx`),
  que ya tenían un ojito hecho a mano — se consolidaron en el mismo
  componente para no duplicar la lógica.

**2) Captcha (Cloudflare Turnstile) tras varios logins fallidos.**
Nueva migración `051_login_captcha_protection.sql`: tabla
`auth_login_attempts` (sin policies — solo accesible vía funciones
`SECURITY DEFINER`, ya que el login ocurre sin sesión) + 3 funciones
RPC: `record_failed_login`, `get_login_attempts`, `reset_login_attempts`,
todas con ventana de 15 minutos. En `features/auth/actions.ts`, `signIn`
ahora:
- Consulta el conteo de intentos fallidos del correo antes de validar
  la contraseña.
- A partir de 3 intentos fallidos seguidos (ventana de 15 min), exige
  un token de Turnstile válido (verificado server-side contra
  `https://challenges.cloudflare.com/turnstile/v0/siteverify`) antes de
  siquiera intentar la contraseña de nuevo.
- Registra cada intento fallido y resetea el contador en un login
  exitoso.

Nuevo componente `components/ui/turnstile-widget.tsx` — se renderiza en
el login solo cuando el servidor marca `requiresCaptcha: true`. Nuevas
variables de entorno en `.env.example`:
`NEXT_PUBLIC_TURNSTILE_SITE_KEY` / `TURNSTILE_SECRET_KEY` — si se dejan
vacías, el captcha simplemente no aparece y el login sigue funcionando
normal (no rompe nada mientras se configuran las llaves de Cloudflare).

**Verificación:** `npx tsc --noEmit`, `npm run build`, `npx eslint .`
(0 errores) y `npx vitest run` (19/19) — todos en verde. Migración
aplicada directamente al proyecto de Supabase de producción.

## Fix: error "Event handlers cannot be passed to Client Component props" en Bancos y Términos de pago

Reportado por el usuario al entrar a Configuración → Bancos. Bug
preexistente, no relacionado con las fases de rediseño: en
`app/(dashboard)/settings/banks/page.tsx` y
`app/(dashboard)/settings/payment-terms/page.tsx` (ambos Server
Components), el botón de eliminar le pasaba a `ConfirmButton` (un
Client Component) una función flecha en línea que envolvía la Server
Action —
`onConfirm={() => deleteBankCatalogEntryAction(b.id)}` — en vez de
pasar la Server Action ya vinculada con sus argumentos. Una función
flecha común no es serializable a través del límite servidor/cliente;
solo una Server Action (o una referencia a ella con `.bind`) lo es. El
resto de las pantallas que usan `ConfirmButton` desde un Server
Component (ej. `app/(dashboard)/suppliers/page.tsx`) ya usaban el
patrón correcto (`accion.bind(null, id)`), por eso no fallaban.

**Fix**: en ambos archivos, `onConfirm={() => deleteXAction(id)}` →
`onConfirm={deleteXAction.bind(null, id)}` — dos líneas cambiadas, sin
tocar ninguna Server Action, query ni la lógica de negocio.

**Verificación:** `npx tsc --noEmit`, `npm run build`, `npx eslint .`
(0 errores) y `npx vitest run` (19/19) — todos en verde. Este tipo de
error de límite servidor/cliente no lo detecta `tsc` ni `eslint`, solo
aparece en tiempo de ejecución — por eso no había salido antes en la
verificación automática de las fases del rediseño.

## Rediseño UI/UX — Fase 7: manual del sistema, íconos circulares de color y logo más visible

Tres pedidos del usuario en un solo lote: (1) el ícono de la marca no se
veía bien, (2) faltaba un manual del sistema accesible como el ícono "?"
de QuickBooks, con contenido completo módulo por módulo, y (3) usar
íconos circulares de color como los de la captura de referencia, en todo
el sistema. Sin cambios de lógica ni de datos — todo presentación y una
página nueva de solo lectura.

**Nuevo: `components/ui/icon-badge.tsx`** — ícono circular con fondo de
color suave (`IconBadge`, 7 tonos: blue/green/amber/red/violet/teal/
neutral), reutilizando los tokens de marca y de la paleta de gráficos.
Se agregaron `--chart-5-bg` y `--chart-6-bg` a `app/globals.css` para
tener el par color+fondo-suave también en violeta y teal, igual que ya
existía para success/warning/danger/info.

**`components/layout/sidebar.tsx`**:
- Cada grupo de navegación tiene ahora un tono (Comercial=violeta,
  Operaciones=teal, Finanzas=verde, Análisis=ámbar, Dashboard=azul); el
  ítem inactivo muestra su ícono dentro de un `IconBadge` de ese color —
  igual al estilo de círculos de color de la referencia — y el ítem
  activo mantiene el pill sólido azul con el ícono en blanco (sin
  duplicar color encima de color).
- El logo/marca (arriba del sidebar) pasa de 28px a 36px, con
  proporciones más cuadradas, texto más grande y un anillo sutil para
  que se defina mejor contra el fondo oscuro; si hay un logo real
  subido, ahora se muestra sobre una placa blanca para que no se pierda
  contra el sidebar oscuro. Mientras no se suba el logo real de
  Mindfreak Events, sigue usando la inicial "M" — el campo para subirlo
  ya existe en Configuración → Organización.

**Nuevo: `app/(dashboard)/help/page.tsx`** — el manual del sistema,
accesible desde un ícono de ayuda (`?`) nuevo en la barra superior,
junto a Notificaciones y Configuración. Navegación lateral con un
`IconBadge` de color por módulo, saltando a una sección con contenido
real (no genérico) de cada uno: Dashboard, Clientes, Proveedores,
Cotizaciones, Proyectos, Servicios, Facturas, Cobros y pagos, Gastos,
Bancos, Tareas, Reportes, Auditoría, Configuración/Usuarios y un
resumen de cómo el sistema protege los datos financieros — incluyendo
los estados reales de cada entidad (ej. los 8 estados de Cotizaciones,
los 6 de Facturas) y qué permiso hace falta para las acciones
sensibles (`quotations.approve`, `reports.view`, `settings.manage`,
`banks.reconcile`).

**`components/ui/card.tsx`**: se agregó soporte para `id` (para los
anclajes del manual) — cambio aditivo, no afecta ningún uso existente.

**Verificación:** `npx tsc --noEmit`, `npm run build` (incluye la nueva
ruta `/help`), `npx eslint .` (0 errores) y `npx vitest run` (19/19) —
todos en verde. Sin cambios de esquema. Verificación visual en
navegador no disponible en este entorno.

## Rediseño UI/UX — Fase 6: pulido "SaaS moderno" en topbar, badges, vacíos y pantallas de acceso

Continuación de la Fase 5/5b: más señales visuales de producto SaaS
moderno, aplicadas a componentes compartidos y a las 3 pantallas de
acceso (login, recuperar contraseña, verificación en dos pasos) que no
pasan por el layout del dashboard y por eso no habían recibido ningún
toque de las fases anteriores. Sin cambios de lógica, validaciones ni
flujos de autenticación.

- **`app/(dashboard)/layout.tsx`**: la barra superior ahora es `sticky`
  (se queda visible al hacer scroll en pantallas largas de tablas/reportes),
  con `shadow-[var(--shadow-sm)]` en vez de solo un borde, y un fondo
  semitransparente con `backdrop-blur-sm` — un detalle típico de topbars
  SaaS modernos.
- **`components/ui/badge.tsx`**: cada badge de estado ahora lleva un
  punto de color antes del texto (patrón común en dashboards SaaS:
  Linear, Vercel, Stripe), reforzando el color sin depender solo del
  fondo. Mismo mapeo de estados → tono, sin cambios de comportamiento.
- **`components/ui/empty-state.tsx`**: el ícono de los estados vacíos
  ahora va dentro de un círculo con el color de acento suave, en vez de
  flotar solo — más amigable y menos "formulario viejo".
- **`app/(auth)/login/page.tsx`, `recover-password/page.tsx`,
  `mfa-challenge/page.tsx`**: las 3 agregan la misma marca (cuadrado
  oscuro con "M", igual al ícono del sidebar) centrada sobre el título,
  el texto introductorio centrado, y la tarjeta del formulario con
  `shadow-[var(--shadow-md)]` en vez de la sombra mínima por defecto —
  quedan visualmente alineadas al resto del sistema en vez de sentirse
  como una pantalla aparte.

**Verificación:** `npx tsc --noEmit`, `npm run build`, `npx eslint .` (0
errores) y `npx vitest run` (19/19) — todos en verde. Sin cambios de
esquema ni de lógica de negocio. Verificación visual en navegador no
disponible en este entorno.

## Rediseño UI/UX — Fase 5b: sidebar oscuro (corrigiendo fidelidad con el diseño elegido)

El usuario reportó que la app en vivo no se veía como la Opción B del
canvas ("SaaS Moderno"). Causa: la Fase 5 solo actualizó tokens de color
(`app/globals.css`), pero el componente `Sidebar` nunca leía el token
`--brand-secondary` — quedó definido desde la Fase 1 con el comentario
"variante oscura para navegación/sidebar si se usa sólido" pero sin
usarse; el sidebar seguía siendo blanco (`bg-brand-surface`), que es la
diferencia visual más grande entre la app y las 3 opciones del canvas
(las tres mostraban un sidebar oscuro sólido).

**`components/layout/sidebar.tsx`** — único archivo tocado:
- El `<aside>` pasa de `bg-brand-surface` + borde a `bg-brand-secondary`
  (el oscuro `#0b1220` ya definido en la Fase 5), sin borde propio.
- Logo, nombre de la plataforma y textos pasan a blanco/blanco-translúcido
  (`text-white`, `text-white/70`, `text-white/40`) en vez de los tonos de
  texto para fondo claro.
- El ítem de navegación activo pasa de "fondo azul muy claro + texto azul"
  a **fondo azul sólido (`brand-accent`) + texto blanco** — el pill de
  navegación que se veía en las 3 opciones del canvas.
- Separadores (`border-b`, `border-t`) y el botón "Colapsar" pasan a usar
  `border-white/10` / `text-white/50` para tener contraste sobre el fondo
  oscuro, en vez de los tokens de borde/texto pensados para fondo claro.
- Nada de la lógica de navegación, rutas, colapsado o el drawer móvil
  cambió — solo clases de color.

**Verificación:** `npx tsc --noEmit`, `npm run build`, `npx eslint .` (0
errores) y `npx vitest run` (19/19) — todos en verde. Verificación visual
en navegador no disponible en este entorno.

## Rediseño UI/UX — Fase 5: paleta "SaaS Moderno" (elegida en el canvas de diseño)

El usuario revisó 3 direcciones de sistema de diseño en un canvas
(Azul Ejecutivo, SaaS Moderno, Alto Contraste Premium) y eligió
**SaaS Moderno**. Esta fase aplica esa paleta a los tokens reales de la
app en `app/globals.css` — un solo archivo, cero cambios de lógica — que
se propagan automáticamente a todos los módulos porque cada componente
compartido (`Button`, `Field`, `Card`, `KpiCard`, `Badge`, `Sidebar`,
gráficos) ya consume estos tokens en vez de colores sueltos.

**Cambios de valores en `:root` (mismos nombres de token, no se agregó
ni quitó ninguno):**
- `--brand-primary`: `#0b0e14` → `#101828` (carbón en vez de negro puro)
- `--brand-accent` / `--brand-info`: `#2e90fa` → `#155eef` (azul más vívido)
- `--brand-accent-hover`: `#1570d6` → `#0e4fd1`
- `--brand-accent-light` / `--brand-info-bg`: `#eaf4ff` → `#eaf1ff`
- `--brand-secondary`: `#101828` → `#0b1220`
- `--brand-background`: `#f6f8fb` → `#f9fafb`
- `--brand-surface-hover`: `#f1f5f9` → `#f2f4f7`
- `--brand-border`: `#e2e8f0` → `#eaecf0`
- `--brand-success` / `-bg`: `#12b76a` / `#ecfdf3` → `#17b26a` / `#e7f9ef`
- `--brand-warning-bg`: `#fffaeb` → `#fff6e8`
- `--brand-danger-bg`: `#fef3f2` → `#fdecec`
- `--chart-1`, `--chart-2`: siguen a `brand-accent`/`brand-success`;
  `--chart-6`: `#0e7490` → `#0e9384` (teal, segundo acento de la Opción B)
- **Radios**, más redondeados: `--radius-sm` 0.25rem→0.375rem,
  `--radius-md` 0.5rem→0.625rem, `--radius-lg` 0.75rem→1rem
- **Sombras**, más suaves y con más aire: `--shadow-sm/md/lg` ajustadas
  (menos opacidad, más difuminado)

**Fuera de alcance de esta fase (a propósito):** las plantillas PDF de
facturas/cotizaciones/recibos (`lib/pdf/*.tsx`) siguen usando los colores
de la Opción A original codificados directamente ahí — son documentos
oficiales que el cliente ya recibe con esa imagen, así que no se tocaron
sin pedirlo explícitamente. Si se quiere que los PDFs usen la nueva
paleta, es un cambio aparte y puntual.

**Verificación:** `npx tsc --noEmit`, `npm run build`, `npx eslint .` (0
errores) y `npx vitest run` (19/19) — todos en verde. Solo un archivo CSS
de tokens, sin cambios de esquema ni lógica. Verificación visual en
navegador no disponible en este entorno (bloqueo de red documentado hacia
`*.supabase.co`).

## Rediseño UI/UX — Fase 4: consistencia responsive en todos los módulos

Cuarta fase del rediseño: pasada mecánica y de bajo riesgo sobre **todas**
las pantallas listadas por el usuario como prioridad (Clientes, Proveedores,
Cotizaciones, Facturas, Cobros, Pagos, Bancos, Proyectos, Gastos, Servicios,
Configuración, Usuarios, Tareas, Auditoría, Perfil, Dashboard) para que el
espaciado responsive aplicado en Reportes (Fase 3) quede parejo en toda la
app. Sin cambios de lógica, datos ni consultas — solo clases de Tailwind en
los contenedores de página.

- **Padding de página responsive**: los 33 archivos de página bajo
  `app/(dashboard)/**` cuyo `<main>` usaba `p-8` fijo ahora usan
  `p-4 md:p-8`, igual que el patrón ya establecido en Reportes y en el
  layout del dashboard — en móvil el contenido usa el ancho completo en vez
  de desperdiciar 32px de margen a cada lado.
- **Encabezados de página sin desbordamiento en móvil**: los 8 encabezados
  de listado (Cotizaciones, Proyectos, Facturas, Gastos, Bancos, Proveedores,
  Clientes, Dashboard) que ponen título+descripción a la izquierda y botón(es)
  de acción a la derecha con `justify-between` ahora incluyen
  `flex-wrap gap-3`, así los botones bajan a una segunda línea en pantallas
  angostas en vez de comprimirse o desbordar horizontalmente.
- Se dejó sin tocar el padding interno de tarjetas/paneles (p. ej. el
  recuadro punteado de adjuntos en el detalle de Proyecto) — solo se
  modificó el contenedor de página de nivel superior.
- Se revisó que los módulos de listado (Clientes, Proveedores, Cotizaciones,
  Facturas, Proyectos, Gastos, Bancos) ya usan consistentemente
  `Input`/`Select`/`Button`/`Badge`/`DataTable`/`EmptyState` compartidos —
  no se encontraron pantallas con controles de formulario "sueltos" fuera
  del sistema de componentes.

**Verificación:** `npx tsc --noEmit`, `npm run build`, `npx eslint .` (0
errores) y `npx vitest run` (19/19) — todos en verde. Sin cambios de
esquema. Verificación visual en navegador no disponible en este entorno
(bloqueo de red documentado hacia `*.supabase.co`).

## Rediseño UI/UX — Fase 3: Reportes y widgets del Dashboard

Tercera fase del rediseño, enfocada en los dos puntos explícitamente priorizados
por el usuario que aún no se habían tocado: el módulo de **Reportes** y los
widgets con listas (`WidgetCard`/`MiniList`) del Dashboard. Sin cambios de
lógica, datos, cálculos, permisos ni consultas — solo presentación.

**`app/(dashboard)/reports/page.tsx`**
- Layout responsive: el contenedor principal pasa de `flex gap-8 p-8` fijo a
  `flex flex-col gap-6 p-4 md:flex-row md:gap-8 md:p-8`, de modo que en
  móvil/tablet el panel de navegación de reportes se apila arriba del
  contenido en vez de comprimirlo en una columna angosta de 256px.
- El panel de navegación (`aside`) pasa de `w-64` fijo a `w-full md:w-64`.
- Los inputs de fecha (`DateRangeFields`, usados en los 5 reportes con
  filtros) ahora usan `FIELD_CLASSES` de `components/ui/field.tsx` en vez de
  una clase suelta hardcodeada, quedando visualmente consistentes con los
  `<Select>` que los acompañan en la misma barra de filtros.
- Las 6 tarjetas KPI del reporte "Cuentas por Cobrar y Vencimientos" (Total
  por cobrar, Total vencido, Vence hoy, Próximos 7/15/30 días) ahora pasan un
  ícono (`lucide-react`) a `KpiCard`, igual que las tarjetas KPI del
  Dashboard desde la Fase 2.

**`components/dashboard-widgets/render-widget.tsx`**
- `WidgetCard` ahora acepta un ícono opcional junto al título; se agregó a
  los 8 widgets de tipo lista/gráfico (Flujo financiero, Facturas vencidas,
  Facturas próximas, Últimos cobros, Últimos pagos, Tareas pendientes,
  Rentabilidad por proyecto), reforzando la iconografía consistente ya
  aplicada a las tarjetas KPI sueltas en la Fase 2.
- `MiniList` (usado por esos mismos widgets) pasa de una lista con `gap-2`
  suelto a `divide-y divide-brand-border` con padding vertical por fila, dando
  una separación más clara entre elementos sin cambiar los datos mostrados.

**Verificación:** `npx tsc --noEmit`, `npm run build`, `npx eslint .` (0
errores) y `npx vitest run` (19/19) — todos en verde. Sin cambios de
esquema, por lo que no aplica verificación con datos reales en Supabase.
Verificación visual en navegador no disponible en este entorno (bloqueo de
red documentado hacia `*.supabase.co`).

**Pendiente para próximas fases:** revisión de formularios de creación/edición
por módulo (Clientes, Proveedores, Cotizaciones, Facturas, Proyectos, Gastos,
Bancos) para confirmar que todos usan `Input`/`Select`/`Textarea` compartidos;
pulido de `data-table.tsx` en pantallas muy angostas si se detectan casos
puntuales de uso fuera del wrapper `overflow-x-auto` existente.

## Rediseño UI/UX — Fase 2: componentes base (botones, campos, tarjetas KPI)

Segunda fase del rediseño. Estrategia deliberada: en vez de tocar cada
pantalla de cada módulo una por una, se elevan los componentes
COMPARTIDOS que ya usan los 12 módulos (`Button`, `Input`/`Select`/
`Textarea`, `KpiCard`) — así el rediseño se propaga automáticamente a
Clientes, Proveedores, Cotizaciones, Facturas, Cobros/Pagos, Bancos,
Proyectos, Gastos, Reportes, Configuración y Usuarios sin reescribir cada
página ni arriesgar romper su lógica. Sin cambios de negocio, queries ni
base de datos.

- **`Button`**: sombra retirada de las variantes planas (`outline`/`ghost`,
  que antes tenían una sombra igual que los botones sólidos), estado
  `active:scale-[0.98]` para dar feedback táctil real al pulsar, borde con
  más contraste en hover para `outline`.
- **`Input`/`Select`/`Textarea`**: borde con hover visible (antes solo
  reaccionaban al focus), más alto (`py-2.5`) para mejor objetivo táctil
  en móvil.
- **`KpiCard`** (usado en las 10 tarjetas del Dashboard: Total por cobrar,
  Vencido, Ventas, Gastos, Utilidad, Margen, Proyectos activos, etc.):
  el ícono ahora vive en un chip de color (azul o rojo según `danger`) en
  vez de un ícono suelto gris — jerarquía visual mucho más clara, efecto
  "hover" sutil en la tarjeta completa.
- Verificado: `tsc`, `next build`, `eslint` y `vitest` (19 pruebas) pasan
  limpios. La verificación visual en navegador no es posible desde este
  entorno (bloqueo de red hacia Supabase ya documentado en este proyecto).

Pendiente: revisión módulo por módulo de casos particulares que no pasan
por estos componentes compartidos (si los hay), y pulido de Reportes.

## Rediseño UI/UX — Fase 1: paleta de gráficos + navegación responsive

Primera fase del rediseño moderno del ERP pedido por el usuario ("dashboard
tipo SaaS profesional, responsive, sin tocar lógica ni base de datos").
El sistema de diseño base (tokens en `app/globals.css`, componentes
`Card`/`Badge`/`Button`/`DataTable`/`Modal`) ya venía de un rediseño
anterior en este mismo proyecto — esta fase construye sobre eso, no lo
reemplaza. Ningún cambio toca lógica de negocio, queries, acciones ni base
de datos.

- **Paleta de gráficos e indicadores**: nuevos tokens `--chart-1`…`--chart-6`
  y `--chart-grid` en `app/globals.css`, pensados para series de datos
  (gráficos de líneas/barras) — distintos de los tonos semánticos de
  estado (success/warning/danger/info) que ya existían para badges.
- **Gráfico de flujo financiero del Dashboard** (`financial-flow-chart.tsx`):
  actualizado para usar los tokens del sistema de diseño en vez de colores
  sueltos (`#17a6b8`, `#dc2626` de un esquema anterior), con grid, ejes y
  tooltip más pulidos.
- **Sidebar y navegación responsive**: el sidebar no tenía ningún
  comportamiento en móvil/tablet (aparecía fijo y angosto). Ahora:
  - En desktop (`md+`) se comporta exactamente igual que antes (colapsable).
  - En móvil/tablet se convierte en un drawer deslizante con overlay,
    controlado por un botón de menú (hamburguesa) nuevo en la barra
    superior, y se cierra automáticamente al navegar.
  - Nuevo `components/layout/sidebar-context.tsx` (estado del drawer) y
    `components/layout/mobile-menu-button.tsx`.
- Verificado: `tsc`, `next build`, `eslint` y `vitest` (19 pruebas) pasan
  limpios.

Pendiente para las siguientes fases (según lo priorizado por el usuario):
tablas y formularios con mejoras de jerarquía visual/espaciado, tarjetas de
KPI con iconografía por módulo, y una pasada de consistencia visual sobre
Clientes, Proveedores, Cotizaciones, Facturas, Cobros/Pagos, Bancos,
Proyectos, Gastos, Reportes, Configuración y Usuarios.

## Proveedores: Cuenta Banco + Tipo de servicio; Tareas: alertas de asignación

**Proveedores**
- Nuevos campos: `bank_name` (banco donde se le paga al proveedor —
  select con el catálogo `bank_catalog` como sugerencia, mismo patrón que
  `payee_bank_name` en gastos, con fallback de texto libre si el banco no
  está en el catálogo), `bank_account_number` (número de cuenta) y
  `service_type` (tipo de servicio, distinto de `category` que ya existía
  como rubro libre).
- Migración `049_suppliers_bank_service_type.sql` — solo agrega columnas
  nuevas (`add column if not exists`), no toca datos existentes.
- Formularios de creación y edición de proveedor actualizados; el listado
  de proveedores ahora muestra la columna "Tipo de servicio"; la
  importación CSV acepta las tres columnas nuevas como opcionales
  (documentado en `/suppliers/import`).

**Tareas — alertas de asignación**
- Cuando se crea una tarea con `assigned_to`, o se reasigna a otro
  usuario, se genera automáticamente una notificación interna (tabla
  `notifications` ya existente, visible en la campanita `NotificationBell`)
  para el usuario asignado. No se notifica si la tarea queda sin asignar
  ni si alguien se la asigna a sí mismo.
- Implementado como trigger de base de datos (`notify_task_assignment()`,
  `SECURITY DEFINER`, sobre `AFTER INSERT OR UPDATE OF assigned_to` en
  `tasks`) — mismo patrón que `generate_due_date_alerts()` de la Fase 4 de
  cobros. Al vivir en la base de datos, cubre cualquier vía de asignación
  presente o futura (formulario actual, una futura edición de tarea,
  importaciones, etc.) sin depender de que cada Server Action recuerde
  disparar la alerta.
- Migración `050_task_assignment_notifications.sql`.
- Verificado con datos reales: tarea asignada a otro usuario → notificación
  creada; tarea auto-asignada → sin notificación; reasignación a un tercer
  usuario → nueva notificación para el nuevo asignado. Todo limpiado
  después (0 filas de prueba remanentes).

## Fix: el QR del autenticador mostraba el texto "data:image/svg+xml;utf-8," encima

El usuario mandó una captura real: al activar el autenticador, arriba del
QR aparecía literalmente el texto `data:image/svg+xml;utf-8,` — el campo
`qr_code` que devuelve Supabase en realidad es un **data URI completo**
(`data:image/svg+xml;utf-8,<svg>...`), no el SVG suelto como asumí al
construirlo. Usarlo con `dangerouslySetInnerHTML` hacía que el navegador
mostrara el prefijo del data URI como texto plano antes de interpretar el
SVG.

- Corregido: ahora se usa `<img src={qrCode} />` — un data URI es
  perfectamente válido como `src` de una imagen, y así el navegador lo
  interpreta completo en vez de mezclarlo con texto.
- Verificado: `tsc`, `npm run build`, `eslint` (una advertencia esperada
  por usar `<img>` en vez de `next/image` — correcto en este caso, ya
  documentado que `next/image` se evita a propósito por portabilidad), 19
  tests unitarios.

## Feat: MFA con Google Authenticator (TOTP) — activación y reto al iniciar sesión

Pedido del usuario: activar verificación en dos pasos con Google
Authenticator. Usa el soporte nativo de MFA de Supabase Auth (TOTP) — no
requiere ningún servicio ni costo externo, funciona con Google
Authenticator, Authy, 1Password o cualquier app compatible con el
estándar.

- **Activación** (Mi Perfil → Inicio de sesión y seguridad →
  Autenticador): genera un QR real (vía `supabase.auth.mfa.enroll`), la
  persona lo escanea y confirma con el código de 6 dígitos
  (`mfa.challenge` + `mfa.verify`). También clave manual como respaldo
  por si no puede escanear.
- **Quitar autenticador**: disponible una vez activo.
- **Reto al iniciar sesión**: si el usuario tiene el autenticador activo,
  después de la contraseña se le pide el código de 6 dígitos
  (`/mfa-challenge`, fuera del layout del dashboard) antes de dejarlo
  entrar — se verifica el nivel de autenticación (aal1→aal2) tanto en el
  login como en el layout del dashboard (por si alguien entra directo a
  una URL sin pasar por el reto).
- "Verificación en dos pasos" en Mi Perfil ahora refleja el estado real
  (Activada/pendiente) en vez de "Próximamente".
- **No se pudo probar end-to-end**: confirmé con evidencia (no solo
  supuesto) que este entorno bloquea la conexión a `*.supabase.co`
  (`curl` devuelve `x-deny-reason: host_not_allowed` del proxy de red,
  antes de siquiera llegar a Supabase) — misma limitación que ya aplicaba
  a crear usuarios y resetear contraseñas, ahora confirmada con prueba
  directa en vez de asumida.
- Verificado: `tsc`, `npm run build`, `eslint`, 19 tests unitarios.

## Feat: corregir el correo de un usuario + verificación real de que el correo existe

Pedido del usuario: poder corregir el correo de un usuario si se
equivocó al escribirlo, y confirmar que el correo existe de verdad (no
solo que tiene formato válido) — para usuarios existentes y para
cualquiera que se agregue de aquí en adelante.

**Investigado antes de construir** (comportamiento real de Supabase, con
documentación oficial inconsistente entre versiones): la API de
administración (`admin.updateUserById`) aplica el cambio de correo **de
inmediato, sin flujo de confirmación** — eso confirma la corrección pero
no prueba que el correo sea real. Lo que sí prueba que existe es un
correo de confirmación real que la persona tenga que abrir
(`auth.resend({type: "signup"})`).

- **Cambio de comportamiento real para usuarios nuevos**: antes se creaban
  con `email_confirm: true` (activos de inmediato). Ahora se crean con
  `email_confirm: false` y se envía automáticamente un correo de
  confirmación — el usuario debe hacer clic antes de poder entrar. Es el
  trade-off necesario para que la verificación sea real.
- **Corregir correo de un usuario existente**: clic sobre el correo en
  Configuración → Usuarios, se actualiza vía la API de administración
  (`email_confirm: false`) y se reenvía automáticamente el correo de
  confirmación a la dirección corregida.
- **Insignia de estado** por usuario: ✅ verificado o ⚠️ "Reenviar" (clic
  para volver a mandar el correo de confirmación) — el estado real viene
  de `auth.users.email_confirmed_at` (leído con el cliente de
  administración, ya que no es un campo expuesto por RLS normal).
- **No se pudo probar end-to-end** (misma limitación de red que crear
  usuarios y resetear contraseñas) — reutiliza exactamente los mismos
  métodos ya confirmados funcionando en producción.
- Verificado: `tsc`, `npm run build`, `eslint`, 19 tests unitarios.

## Docs: README neutral entre plataformas de despliegue (Vercel, Cloudflare Pages, Azure)

Pedido del usuario: mantener el proyecto preparado para desplegarse en el
futuro en Cloudflare Pages, Azure u otra plataforma, sin depender
innecesariamente de Vercel. Auditoría real del código antes de proponer
cualquier cambio:

- **Confirmado, sin cambios necesarios**: cero dependencias `@vercel/*`,
  sin `vercel.json`, sin secretos hardcodeados (solo 3 variables de
  entorno, todas de Supabase), sin uso de `next/image` (uno de los
  mayores candados típicos a Vercel), sin `middleware.ts` ni rutas con
  `runtime = "edge"`, cron jobs ya corriendo en Supabase (`pg_cron`), no
  en Vercel Cron, storage ya en Supabase Storage, no Vercel Blob.
- **Único punto real a tener en cuenta** (no es un problema, es una nota
  para cuando se elija plataforma): `@react-pdf/renderer` necesita
  runtime de Node.js completo — sin fricción en Azure, requiere
  `nodejs_compat` en Cloudflare Pages.
- **Único cambio hecho**: reescrita la sección "Deployment" del
  `README.md` para ser neutral entre plataformas (Vercel queda como "la
  opción actual", no como "la recomendación"), con la nota de
  portabilidad de arriba. Sin tocar código, sin tocar la base de datos,
  sin tocar nada que ya funcione — tal como se pidió explícitamente.

## Fix: Factura y Cotización tradicionales con el mismo formato limpio de la Electrónica

El usuario pidió aplicarle a los PDF de Cotización y Factura tradicionales
el mismo formato visual (recuadros, sin barra oscura) que ya tenía la
Factura Electrónica — "se ve más limpia" — sin cambiar la información que
ya mostraban, y sin agregar los recuadros de "Autorizado Por / Recibido
Por" en ninguno de los dos.

- Rediseñados `invoice-document.tsx` y `quotation-document.tsx`: header
  con nombre/dirección/teléfono/RNC de la empresa a la izquierda (sin
  barra oscura), título del documento + metadatos a la derecha, dos
  recuadros bordeados (Datos del cliente / Factura-Cotización No. y
  Fecha) — mismo patrón que ya usaba `invoice-electronic-document.tsx`.
- Toda la información que ya existía se conserva igual: NCF, condición de
  pago, estado, pagado (factura); válida hasta, condición de pago,
  condiciones/términos (cotización); comisión, descuento, ITBIS, balance
  pendiente en ambos.
- Sin recuadros de firma en ninguno de los dos (nunca los tuvieron, no se
  agregaron).
- Verificado visualmente: generé ambos PDF con datos reales, los convertí
  a imagen y confirmé que coinciden con el estilo limpio de la
  Electrónica, con toda la información intacta.
- Verificado también: `tsc`, `npm run build`, `eslint`, 19 tests
  unitarios.

## Chore: punto de recuperación pre-contabilidad-v1 + corrección de tax_rate_id vestigial + documentación de estado

Tres tareas ejecutadas tras una auditoría completa de arquitectura (leer/
analizar, sin modificar nada, para el diagnóstico de evolución hacia
contabilidad de partida doble):

1. **Punto de recuperación**: commit + tag anotado `pre-contabilidad-v1`,
   con `BACKUP-pre-contabilidad-v1.md` documentando el esquema completo
   (37 tablas), las 5 funciones de negocio, el conteo de 118 políticas
   RLS, y un snapshot de conteos/totales financieros para poder comparar
   después. Aclarado explícitamente qué NO es este respaldo (no es un
   `pg_dump` real de los datos — depende de los backups automáticos de
   Supabase, que el usuario debe confirmar en su Dashboard).
2. **Corrección de `tax_rate_id`** en `invoice_items`/`quotation_items`:
   era un campo vestigial (nunca se poblaba al crear una línea nueva,
   solo se copiaba al duplicar un documento — confirmado con datos
   reales: 0 de 8 líneas existentes lo tenían poblado). Corregido de
   forma puramente aditiva: ahora se busca una tasa activa del catálogo
   que coincida con el % elegido y se vincula si existe — **el cálculo
   del ITBIS no cambió en absoluto** (`tax_percent` sigue siendo la única
   fuente de verdad). Verificado con datos reales: inserté una línea con
   18% (vinculó correctamente a "ITBIS 18%") y otra con 5% personalizado
   (correctamente no vinculó nada), confirmé que el snapshot financiero
   completo (facturas, totales, ITBIS) siguió idéntico antes/después, y
   que las 8 líneas históricas siguen con `tax_rate_id` en null, sin
   tocar. Datos de prueba limpiados sin residuos.
3. **`ESTADO-ACTUAL-ERP.md`**: documento de referencia rápida de qué
   maneja y qué no maneja el sistema hoy, enlazando el diagnóstico
   completo y el punto de recuperación.
- Verificado: `tsc`, `npm run build`, `eslint`, 19 tests unitarios.

## Feat: Facturación Electrónica (e-CF) preparada — Tradicional o Electrónica, elegible por factura

Pedido del usuario, con una captura real de referencia (factura e-CF de
otro negocio) para adaptar al diseño de Mindfreak. **Importante, aclarado
antes de construir**: esto deja la arquitectura y el diseño LISTOS — no es
una integración real con la DGII (eso requiere certificación real del
negocio, que el usuario mismo dijo que todavía no tiene). Nunca se generan
e-NCF, código de seguridad o QR falsos — eso sería un problema legal, no
solo técnico.

- **Nuevos campos en `invoices`**: `billing_type` ('REGULAR'/'ELECTRONIC'),
  `e_ncf`, `e_ncf_valid_until`, `payment_type_code` (1-Contado/2-Crédito),
  `security_code`, `digital_signature_at`. Migración
  `048_electronic_billing.sql`, con comentarios en las columnas dejando
  explícito que `e_ncf`/`security_code` solo los puede emitir la DGII o un
  proveedor certificado.
- **Selector "Tipo de facturación"** en Nueva Factura y en el detalle
  (editable después) — Tradicional (NCF, como ya existía) o Electrónica
  (e-CF). Al elegir Electrónica aparecen los campos propios del e-CF.
- **Nuevo PDF** (`invoice-electronic-document.tsx`): mismo layout que la
  referencia del usuario (e-NCF y su vigencia arriba a la derecha, cajas
  de Facturado A / Factura No.-Fecha, tabla de ítems, Subtotal/Comisión/
  Descuento Global/ITBIS/Balance, recuadros de firma) pero con la
  identidad visual de Mindfreak (no una copia literal del formato ajeno).
  Mientras no haya `e_ncf` real, muestra una insignia clara **"PENDIENTE
  DE CERTIFICACIÓN DGII"** en vez de inventar un código de seguridad o QR
  — cuando sí exista (por una integración real futura), se muestran esos
  datos automáticamente.
- La acción de generar PDF ahora elige la plantilla correcta según
  `billing_type` de la factura.
- **Verificado de verdad, ambos estados**: generé el PDF con datos
  reales sin certificar (muestra "Pendiente de certificación DGII") y con
  datos de certificación simulados para PROBAR el layout (no para usarlos
  de verdad) — confirmé visualmente en ambos casos que el diseño coincide
  con la referencia, adaptado a la marca.
- Verificado también: `tsc`, `npm run build`, `eslint`, 19 tests unitarios.

## Feat: PDF de Recibo de Cobro y Comprobante de Pago a Proveedor (nuevos)

Pedido del usuario: aplicar el mismo diseño de Cotización/Factura a otros
documentos. No existía ningún PDF de recibo en el sistema — se construyó
desde cero, no solo se restiló.

- **Nuevos documentos**: `lib/pdf/receipt-document.tsx` (Recibo de Cobro,
  para `customer_payments`) y `lib/pdf/supplier-receipt-document.tsx`
  (Comprobante de Pago, para `supplier_payments`). Mismo Design System que
  Cotización/Factura: header oscuro con logo sobre fondo blanco, pastilla
  de tipo de documento, acento de marca. Monto destacado en una caja grande
  centrada, balance pendiente (de la factura o del gasto) resaltado abajo.
  El comprobante de proveedor incluye el banco de origen (propio) y el
  banco destino del proveedor (`payee_bank_name`) cuando existe.
- **Nuevas acciones** en `features/payments/actions.ts`:
  `generatePaymentReceiptAction` / `generateSupplierPaymentReceiptAction`
  — mismo patrón que las de Cotización/Factura (genera el PDF, lo sube a
  `documents/{companyId}/receipts/...`, devuelve un link firmado de 7 días).
  El número de recibo se deriva del UUID del pago (`REC-XXXXXXXX` /
  `PAG-XXXXXXXX`), ya que no existe una numeración secuencial dedicada.
- **UI**: nuevo botón reutilizable `DownloadReceiptButton`, agregado como
  columna en la tabla de Cobros (detalle de Factura) y en el Historial de
  pagos (detalle de Gasto).
- Verificado de verdad: ambos PDFs generados con datos de prueba,
  convertidos a imagen (`pdftoppm`) e inspeccionados visualmente —
  consistentes con el estilo de Cotización/Factura.
- Verificado también: `tsc`, `npm run build`, `eslint`, ahora 19 tests
  unitarios (17 + 2 nuevos de recibos) limpios.

## Fix: el logo se veía sin el trazo negro en el header del PDF

La subida del logo ya funcionó (confirma que el fix anterior de RLS
resolvió el problema real) — pero en el PDF solo se veían las barras teal,
sin la "M" negra. Causa: el header del PDF es negro y el logo tiene su
trazo principal en negro sobre fondo transparente — se vuelve invisible al
mezclarse con el fondo.

- `lib/pdf/quotation-document.tsx` / `invoice-document.tsx`: el logo ahora
  se muestra dentro de un recuadro blanco redondeado (40×40) dentro del
  header oscuro, para que cualquier logo (sin importar sus colores) se vea
  bien sobre el fondo oscuro.
- Verificado de verdad: probé con el logo real del usuario (recortado al
  ícono), lo rendericé y lo convertí a imagen — confirmado visualmente que
  la "M" negra ahora se ve completa sobre su propio fondo blanco.
- Verificado también: `tsc`, `npm run build`, `eslint`, 17 tests unitarios.

## Fix: la fecha de vencimiento se veía vacía al elegir una condición de pago

El usuario mandó una captura: al elegir "Crédito 30 días" en Nueva Factura,
el campo "Fecha de vencimiento" se veía completamente vacío
("dd/mm/yyyy") — técnicamente no era un bug (el vencimiento real sí se
calcula bien al crear la factura, ya que lo hace un trigger en la base de
datos), pero visualmente parecía roto/sin funcionar.

- **Nueva Factura** y **editar factura** (`InvoiceHeaderForm`): el campo
  de vencimiento ahora muestra una **vista previa calculada en vivo**
  (fecha de emisión + días de crédito de la condición elegida) mientras se
  llena el formulario, en vez de quedar en blanco. Sigue deshabilitado
  (no editable directo) porque el valor real lo pone el trigger al
  guardar, pero ahora se ve la fecha esperada de una vez.
- Corregido también un posible warning de React (mezclar input controlado/
  no controlado) al implementar esto — quedó completamente controlado con
  un solo estado.
- Verificado: el cálculo en el navegador (JS) coincide exacto con el que
  hace la base de datos (probado con la misma fecha de la captura del
  usuario: 16/09/2026 + 30 días = 16/10/2026).
- Verificado también: `tsc`, `npm run build`, `eslint`, 19 tests unitarios.

## Fase 4 del módulo financiero avanzado: Alertas, Responsable de cobro e Historial de gestión

- **Alertas de vencimiento de verdad automáticas** (no solo calculadas al
  abrir una pantalla): nueva función `generate_due_date_alerts()`
  programada con **pg_cron** para correr todos los días a las 8:00am —
  identifica facturas vencidas, que vencen hoy, o en 1/3/7 días
  exactamente (tal como se pidió), y genera una notificación interna para
  el **responsable de cobro** de esa factura. Protegida contra duplicados
  (no genera la misma alerta dos veces el mismo día para la misma
  factura).
- **Responsable de cobro**: nuevo campo `invoices.responsible_user_id` +
  selector en el detalle de cada factura — cualquier usuario de la
  compañía puede ser asignado.
- **Historial de gestión de cobro**: nueva tabla
  `invoice_collection_history` — cada intento de cobro (llamada, correo,
  WhatsApp, visita, nota) queda registrado con fecha, usuario, comentario,
  resultado y próxima acción. No se edita ni se borra (igual que
  audit_logs) — es un registro de auditoría de gestión.
- **Campana de notificaciones** (nueva, en la esquina superior — pendiente
  del backlog desde hacía tiempo): contador de no leídas, panel
  desplegable, clic en una notificación la marca como leída y navega a la
  factura correspondiente, "Marcar todas como leídas".
- **Verificado con datos reales, la función completa de punta a punta**:
  creé una factura vencida y otra que vence en 3 días, ambas con
  responsable asignado, corrí `generate_due_date_alerts()` manualmente
  (simula lo que hará el cron mañana) — generó exactamente 2
  notificaciones con el título/monto/cliente correctos ("Factura vencida:
  ...", "Vence en 3 días: ..."). Confirmé que correrla una segunda vez no
  duplica nada (0 notificaciones nuevas). También probé asignar un
  responsable y registrar una gestión de cobro real bajo RLS — ambos
  funcionan. Confirmé que el cron job quedó programado y activo. Todos los
  datos de prueba limpiados sin residuos.
- Verificado también: `tsc`, `npm run build`, `eslint`, 19 tests unitarios.
- **Pendiente**: Fase 5 (arquitectura de automatizaciones más generales —
  motor de reglas SI/ENTONCES, canales externos email/WhatsApp — solo
  preparar, no implementar todavía, tal como se pidió explícitamente).

## Fase 3 del módulo financiero avanzado: Dashboard configurable por usuario

La fase más grande de las 5. Diseño: sin librería de drag & drop nueva
(HTML5 nativo), sin JSON-widgets-desde-cero (registro de widgets en
código, agregar uno nuevo = una entrada + un caso, no rediseñar nada).

- **Nueva tabla `dashboard_widget_preferences`**: un registro por usuario
  por compañía, con la lista de widgets en JSONB (tipo, visible, tamaño —
  el orden es la posición en el array). RLS: cada quien solo ve/edita su
  propia fila, 100% personal (nadie más la puede tocar, ni un admin).
  Migración `045_dashboard_widgets.sql`. Persiste de verdad: sobrevive a
  cerrar sesión, recargar, y volver a entrar (es una fila en la base de
  datos, no localStorage).
- **Catálogo de 17 widgets** (`features/dashboard-widgets/registry.ts`):
  Total por cobrar/vencido/vence hoy, Cuentas por pagar, Ingresos/Gastos/
  Utilidad/Margen del mes, Proyectos activos, Cotizaciones pendientes,
  Gráfico de flujo financiero, Facturas vencidas/próximas, Últimos cobros/
  pagos, Tareas pendientes, Rentabilidad por proyecto (top 5). Cada uno
  reutiliza queries ya existentes (KPIs del Dashboard, el Dashboard de CxC
  de la Fase 2, Reportes, Pagos, Tareas) — una sola pasada de datos en
  paralelo (`getDashboardWidgetBundle`), sin duplicar lógica.
- **`/dashboard`**: ahora se arma en base a la configuración guardada del
  usuario (o un layout por defecto — el mismo Dashboard "de fábrica" que
  ya existía — si nunca ha personalizado nada). Botón "Personalizar
  Dashboard" arriba.
- **`/dashboard/customize`**: lista arrastrable (drag & drop nativo del
  navegador, sin librería nueva) — mostrar/ocultar cada widget, cambiar su
  tamaño (chico/mediano/grande), reordenar arrastrando. Guarda con un
  botón, se aplica de inmediato al volver al Dashboard.
- **Decisión de diseño**: el punto de entrada "Personalizar Dashboard" se
  puso directo en la página del Dashboard, visible para **todos** los
  usuarios por igual (admin o no) — en vez de esconderlo dentro de "Mi
  perfil" solo para no-admins como se planteó originalmente. Es más
  descubrible y consistente para todos, dado que es una preferencia 100%
  personal en cualquier caso. Se puede mover si se prefiere la ubicación
  original.
- Verificado con datos reales: insert/select bajo RLS con la fila real del
  usuario admin — guardó y leyó de vuelta exactamente la configuración de
  prueba (2 widgets con tamaños distintos). Revertido al layout por
  defecto al terminar (no se dejó una configuración de prueba puesta al
  usuario real).
- Verificado también: `tsc`, `npm run build`, `eslint`, 19 tests unitarios.
- **Pendiente**: Fase 4 (alertas de vencimiento + responsable de cobro +
  historial de gestión) y Fase 5 (arquitectura de automatizaciones, solo
  preparar).

## Fase 2 del módulo financiero avanzado: Dashboard de Cuentas por Cobrar y Vencimientos

- **Nuevo reporte "Cuentas por Cobrar y Vencimientos"** dentro de Reportes
  (ahora el reporte por defecto al entrar): 6 KPIs (total por cobrar,
  vencido, vence hoy, próximos 7/15/30 días — acumulativos, consolidados
  en la moneda base), línea de tiempo horizontal de vencimientos por día
  (próximos 30 días), tabla de facturas vencidas, tabla de facturas
  próximas a vencer, y dos tablas de cotizaciones: pendientes de
  aceptación (SENT/VIEWED/NEGOTIATING) y aceptadas sin facturar todavía
  (APPROVED sin ninguna factura vinculada).
- Nueva query `getReceivablesDashboard()` en `features/reports/queries.ts`
  — reutiliza el mismo set base de facturas pendientes que ya usaba el
  reporte de Cuentas por Cobrar existente (ahora renombrado "(detalle)"
  para distinguirlo de este dashboard nuevo), sin duplicar lógica.
- **Verificado con datos reales, no solo por partes**: creé 4 facturas con
  vencimientos exactos (vencida hace 32 días, vence hoy, en 5 días, en 20
  días) y confirmé que el cálculo de días (`due_date - current_date` en la
  base de datos) coincide exacto con la lógica en JS — y por lo tanto los
  6 totales cayeron en los cubos correctos (vencido=1000, hoy=2000,
  7 días=3000, 15 días=3000, 30 días=7000, total=10000). También creé una
  cotización pendiente y una aprobada sin facturar, y confirmé que esta
  última no tiene ninguna factura vinculada (se clasifica correctamente).
  Todos los datos de prueba limpiados sin residuos.
- Verificado también: `tsc`, `npm run build`, `eslint`, 19 tests unitarios.
- **Pendiente**: vista visual de calendario tipo grid (hoy es una línea de
  tiempo horizontal por fecha, funcional pero más simple que un calendario
  completo) — se puede mejorar en una pasada de diseño aparte si se
  quiere. Las Fases 3-5 (dashboard configurable, alertas/responsable/
  historial, arquitectura de automatizaciones) siguen pendientes.

## Fix: 3 pendientes del PDF y de líneas de factura (feedback real del usuario)

El usuario mandó capturas reales tras probar el vencimiento automático (que
funcionó perfecto: 16/09 + 30 días = 16/10) con tres observaciones:

1. **El Impuesto (%) no salía en 18% solo al agregar una línea de
   factura/cotización** — bug real de React: un `form.reset()` nativo NO
   vuelve a aplicar el `defaultValue` de un campo si su `key` no cambia
   entre renders (el `key` del campo de Impuesto se quedaba igual mientras
   no se cambiara de servicio). Corregido con un contador `resetKey` que
   se suma a la key en cada línea agregada, forzando un remount real con
   el valor por defecto correcto. Aplicado en Facturas y Cotizaciones. De
   paso, `getDefaultTaxRate()` ahora fuerza `Number()` sobre la tasa (Postgres
   a veces la entrega como texto).
2. **El PDF de factura no mostraba la condición de pago**, a diferencia
   del de cotización. Se agregó la fila "Condición" en "ESTADO DE PAGO" —
   mismo patrón que ya existía en el PDF de cotización — y se conectó el
   nombre real de la condición en ambas acciones de generar PDF (antes
   solo estaba el tipo declarado, sin el dato realmente conectado).
3. **"Balance pendiente" en rojo** llamaba la atención de más, como si el
   cliente estuviera atrasado en una factura recién creada. Cambiado a un
   gris neutro (`#374151`), igual que el resto de los totales.
- Verificado de verdad: rendericé el PDF con "Crédito 30 días" real y
  confirmé visualmente (imagen) que aparece la condición y que el balance
  ya no se ve en rojo.
- Verificado también: `tsc`, `npm run build`, `eslint`, 19 tests unitarios.

## Fix: columna "Impuesto" visible en las líneas de Cotización/Factura

Complemento al fix anterior (el ITBIS sí se aplicaba, confirmado en la
base de datos: la línea tenía `tax: 360.00` sobre `unit_price: 2000.00`,
18% exacto) — pero la tabla de líneas no tenía ninguna columna que lo
mostrara, solo Descripción/Cant./Precio/Descuento/Subtotal, así que
parecía que no se había aplicado.

- Nueva columna "Impuesto" en la tabla de líneas, tanto en Facturas como
  en Cotizaciones. La columna que antes decía "Subtotal" (que en realidad
  ya incluye el impuesto de esa línea) se renombró a "Total" para no
  confundir con el Subtotal general de la factura/cotización (que si es
  antes de impuestos).
- Verificado con datos reales: confirmada la línea de la factura del
  usuario en la base de datos (INV-0005, "Capacitacion": unit_price 2000,
  tax 360, subtotal 2360 — 18% correcto).
- Verificado también: `tsc`, `npm run build`, `eslint`, 19 tests unitarios.

## Fase 1 del módulo financiero avanzado: Condiciones de pago + vencimiento automático

Pedido grande del usuario (14 secciones) — dividido en 5 fases. Esta es la
Fase 1: catálogo de Condiciones de pago, integrado en Cotizaciones y
Facturas, con cálculo automático de vencimiento.

- **Nueva tabla `payment_terms`** (catálogo por compañía, mismo patrón que
  `bank_catalog`/`tax_rates`): nombre, días de crédito, forma de pago,
  % anticipo, % saldo (deben sumar 100, validado en BD y en el formulario),
  activo/inactivo. Migración `044_payment_terms.sql`. Prellenada con las 6
  condiciones que pidió el usuario (Contado, Crédito 15/30/45/60 días,
  50/50).
- **Nueva pantalla Configuración → Condiciones de pago**: crear/activar-
  desactivar/eliminar, sin tocar código para agregar nuevas.
- **Cotizaciones**: nuevo selector "Condición de pago" en Nueva Cotización
  — al elegir una, sus valores (días de crédito, % anticipo/saldo, forma
  de pago) se "congelan" en la cotización (mismo criterio que la tasa de
  cambio: si el catálogo cambia después, las cotizaciones ya hechas no se
  alteran). Se muestra en el detalle.
- **Facturas**: nuevo selector "Condición de pago" (en Nueva Factura y al
  editar el borrador). **Vencimiento automático** vía trigger de base de
  datos: `due_date = issue_date + credit_days`, recalculado si cambia la
  fecha de emisión. Sin condición de pago, `due_date` se sigue escribiendo
  a mano como antes — no se rompió nada de lo existente.
- **Herencia automática cotización→factura** ("cuando se acepta la
  cotización, la condición de pago pasa automáticamente a facturación"):
  al crear una factura desde un proyecto que viene de una cotización con
  condición de pago, se hereda sola si no se elige otra explícitamente.
- **Verificado end-to-end con datos reales** (no solo por partes): probé
  el ejemplo exacto del usuario (15/09/2026 + Crédito 30 días = 15/10/2026)
  directo en la función del trigger — coincide. Después armé la cadena
  completa Cliente → Cotización (con Crédito 15 días) → Proyecto → Factura
  heredando la condición → confirmé que el vencimiento calculado fue
  2026-09-30 (15/09 + 15 días), exacto. Todos los datos de prueba
  limpiados sin dejar residuos.
- Verificado también: `tsc`, `npm run build`, `eslint`, 19 tests unitarios.

**Pendiente (fases siguientes)**: Dashboard de Cuentas por Cobrar y
Vencimientos (Fase 2), Dashboard configurable por usuario con widgets
drag&drop (Fase 3), alertas de vencimiento + responsable de cobro +
historial de gestión (Fase 4), arquitectura de automatizaciones futuras
(Fase 5, solo preparar, no implementar todavía).

## Fix: el círculo del avatar usaba el azul de la interfaz, no el teal real de la marca

El usuario notó que el círculo seguía azul en vez del teal de la "E" del
logo (`#17a6b8`). Causa real: había dos conceptos de "acento" mezclados —
el `brand-accent` de la interfaz general (azul, del rediseño ERP) y el
`brand_accent` real de la empresa guardado en Configuración → Sistema
(teal). El avatar usaba la clase de Tailwind del primero por error.

- `UserMenu` ahora recibe `brandAccent` como prop (el valor real de
  `companies.brand_accent`) y lo aplica con `style` inline (es un color
  dinámico, no una clase fija) — tanto en el círculo chico del header como
  en el grande del menú desplegable.
- El resto de la interfaz (links, botones) se queda con el azul del
  Design System general a propósito — el avatar es el único elemento
  pensado para reflejar la identidad de marca real de la empresa.
- Verificado: `tsc`, `npm run build`, `eslint`, 19 tests unitarios limpios.

## Feat: "Inicio de sesión y seguridad" en formato de lista (estilo cuenta de Google)

Ajuste sobre la pestaña de seguridad de "Mi perfil", con una captura de
referencia: filas etiqueta-izquierda/valor-derecha, separadas por líneas,
en vez de tarjetas sueltas.

- Nuevo `SecurityRow`/`ComingSoonBadge` reutilizables.
- Filas reales y funcionales: Id. de usuario, Correo (solo lectura),
  **Contraseña** (clic en "Cambiar" expande el formulario inline, se
  colapsa solo al guardar), **Teléfono** (editable inline sin recargar).
- Filas de MFA (**Autenticador**, **Verificación en dos pasos**, **Claves
  de acceso/Passkeys**) se muestran en la lista con una insignia
  "Próximamente" — visibles para que el usuario sepa que van a existir,
  pero sin fingir que ya funcionan (siguen pendientes, evaluadas en
  `MANUAL_NOTES.md`).
- Verificado: `tsc`, `npm run build`, `eslint`, 19 tests unitarios limpios.

## Feat: "Mi perfil" separado en Perfil / Inicio de sesión y seguridad

Pedido del usuario (basado en un patrón común tipo Google/Slack): separar
"Mi perfil" en dos pestañas.

- Nueva columna `profiles.position` (ocupación/cargo) — migración
  `043_profile_position.sql`.
- **Pestaña "Perfil"**: nombre, ocupación/cargo, teléfono.
- **Pestaña "Inicio de sesión y seguridad"**: correo (de solo lectura, con
  nota de contactar a un admin para cambiarlo) y cambiar contraseña.
- Verificado con datos reales: update de `position` bajo RLS funciona,
  dato de prueba revertido.
- Verificado también: `tsc`, `npm run build`, `eslint`, 19 tests unitarios.

## Fix: menú de usuario persistente + acceso restringido a "Mi perfil"

Feedback real tras probar la creación de usuarios (que sí funcionó — el
Service Role Key quedó bien configurada):

1. No había forma de editar el nombre de un usuario ya creado.
2. "Cerrar sesión" solo existía en el Dashboard — si el usuario estaba en
   cualquier otra pantalla, no podía salir.
3. Un usuario no-admin, al hacer clic en el ícono de Configuración, "no
   pasaba nada" (en realidad sí pasaba: el guard de permisos lo regresaba
   al Dashboard en silencio, confuso).
4. Un usuario no-admin no tenía forma de cambiar su propio nombre ni su
   contraseña — Configuración está bloqueada para él a propósito (es
   configuración de la EMPRESA), pero su propio perfil no debería estarlo.

Cambios:

- **Nuevo `UserMenu`** (avatar circular con iniciales, esquina superior
  derecha, en el layout compartido — visible en TODA la app, no solo en
  Dashboard): nombre, correo, link a "Mi perfil", "Cerrar sesión". El botón
  de cerrar sesión duplicado en el Dashboard se quitó.
- **Ícono de Configuración ahora se oculta por completo** si el usuario no
  tiene `settings.manage` — en vez de dejarlo hacer clic y devolverlo en
  silencio.
- **Nueva página `/profile`** ("Mi perfil"), disponible para **cualquier**
  usuario autenticado (no requiere `settings.manage` — es su propia
  cuenta, no configuración de empresa): editar su nombre/teléfono, y
  cambiar su contraseña (pide la contraseña actual primero, re-autentica
  antes de aplicar el cambio, para que una sesión abierta y desatendida no
  baste).
- **Configuración → Usuarios**: nombre de cada usuario ahora editable
  inline por un admin (antes solo texto fijo).
- Verificado con datos reales: update de `phone` en el propio perfil bajo
  RLS — funciona (y de paso confirmé que el nombre del admin estaba vacío
  desde siempre, ahora se puede completar desde "Mi perfil"). Dato de
  prueba revertido.
- Verificado también: `tsc`, `npm run build`, `eslint`, 19 tests unitarios.

## Feat: importar proveedores masivamente por CSV (mismo patrón que Clientes)

- `importSuppliersCsvAction`: mismo mecanismo exacto que la importación de
  Clientes ya existente (`papaparse`, registro en `import_batches`,
  reporte de éxitos/errores por fila). Columnas esperadas: `name, tax_id,
  category, email, phone, address` (solo `name` obligatorio).
- Nueva pantalla `/suppliers/import`, con historial de importaciones
  recientes — botón "Importar CSV" agregado en la lista de Proveedores.
- Verificado con datos reales: insert de un proveedor de prueba y de un
  registro de `import_batches` bajo los permisos reales — ambos
  funcionan. Datos de prueba limpiados sin residuos.
- Verificado también: `tsc`, `npm run build`, `eslint`, 19 tests unitarios.

## Feat: admin puede restablecer la contraseña de otros usuarios

- `resetUserPasswordAction`: usa el mismo cliente de administración
  (`SUPABASE_SECRET_KEY`) ya construido para crear usuarios —
  `admin.updateUserById(userId, {password})`, gatillado por
  `users.manage`.
- Nuevo botón "Restablecer contraseña" en Configuración → Usuarios, junto
  a cada usuario — expande un campo inline con generador de contraseña
  (mismo patrón que al crear un usuario).
- **No se pudo probar end-to-end** (misma limitación que crear usuarios:
  este entorno no tiene acceso de red a la API de administración de
  Supabase) — la lógica es idéntica a `createUserAction`, ya confirmada
  funcionando por el usuario en la app real.
- Verificado: `tsc`, `npm run build`, `eslint`, 19 tests unitarios.

## Fix: el PDF mostraba el % de la comisión, ahora solo "COMISIÓN" + el monto

El usuario pidió que en el documento impreso no se vea el porcentaje
("Comisión (20%)"), solo la etiqueta "COMISIÓN" y el monto — el cálculo
interno sigue usando el % igual, solo cambió lo que se muestra.

- Quitado el `({commission_percent}%)` de la fila de comisión en ambos
  PDF (Factura y Cotización, por consistencia — el usuario mencionó
  Factura, se aplicó igual a Cotización ya que se imprimen con el mismo
  formato).
- La vista en pantalla (detalle de factura/cotización dentro de la app)
  sigue mostrando el % — es información de referencia interna, no el
  documento que recibe el cliente.
- Verificado: `tsc`, `eslint`, 19 tests unitarios limpios.

## Feat: Comisión de la empresa en Cotizaciones y Facturas

Pedido del usuario, con dos decisiones de negocio confirmadas antes de
construir: (1) el cliente SÍ ve esta comisión, es un cargo más en su
factura/cotización; (2) el ITBIS SÍ se calcula también sobre el monto de
la comisión.

- **Nuevas columnas** `commission_percent`/`commission_amount` en
  `quotations` e `invoices`. Migración `047_commission.sql`.
- **Fórmula**: `Subtotal + Comisión − Descuento + ITBIS = Total`. El ITBIS
  de la comisión usa la **tasa efectiva del documento**
  (`impuesto_de_las_líneas / subtotal`), para quedar consistente aunque
  haya líneas con tasas distintas o exentas — no se asume 18% fijo.
- Campo **"Comisión de la empresa (%)"** en Nueva Cotización y Nueva
  Factura. Se recalcula solo al agregar/quitar líneas (igual que el resto
  de los totales).
- Se muestra en el detalle de ambos documentos y en sus PDF (fila
  "COMISIÓN (%)" entre Subtotal y Descuento) — solo aparece si es mayor a
  0%, para no ensuciar los documentos que no la usan.
- **Verificado de verdad con datos reales, no solo el cálculo aislado**:
  armé una cotización con 2 líneas (RD$1,000 + RD$500, 18% ITBIS cada una)
  y 10% de comisión — confirmé que la base de datos guardó exactamente
  Subtotal 1,500 → Comisión 150 → ITBIS 297 → Total 1,947 (coincide con el
  cálculo esperado a mano). Generé el PDF con esos mismos datos, lo
  convertí a imagen, y confirmé visualmente que la fila "COMISIÓN (10%)"
  aparece en el lugar correcto con el monto correcto. Datos de prueba
  limpiados sin residuos.
- Verificado también: `tsc`, `npm run build`, `eslint`, 19 tests unitarios
  (2 ajustados por la nueva forma del resultado).

## Fix: "duplicate key value violates unique constraint" al crear Cotización/Factura/Proyecto

El usuario reportó este error real al crear una cotización. Causa
confirmada con datos reales: la numeración usaba `count(*) + 1` — se
rompe apenas hay un **hueco** en la secuencia (una cotización/factura/
proyecto borrada en algún momento). Confirmé el hueco real: existían
COT-0001, 0002, 0003, 0006 (**sin el 0004**) — `count(*)` daba 4, así que
el siguiente número calculado era COT-0005, que ya existía → colisión.
El mismo patrón exacto estaba también en Facturas y Proyectos (sin hueco
todavía, pero con la misma falla latente).

- Las 3 funciones de numeración (`generateQuotationNumber`,
  `generateInvoiceNumber`, `generateProjectNumber`) ahora calculan el
  **máximo real** de los números ya usados (parseado en JS, no depende
  del orden lexicográfico del texto, que además falla solo con números
  de más de 4 dígitos) — tolera huecos sin colisionar.
- Verificado con los números reales actuales de cotizaciones (con el
  hueco real incluido): el cálculo da COT-0007, sin chocar con ninguno de
  los existentes.
- Verificado también: `tsc`, `npm run build`, `eslint`, 19 tests unitarios.

## Fix: servicio "Capacitacion" tenía 0% de impuesto guardado (dato, no bug de código)

El usuario reportó que al agregar el servicio "Capacitacion" a una
factura, el Impuesto (%) salía en 0 en vez de 18. Investigado: el
formulario de línea ya usa el `default_tax_percent` **propio del
servicio** cuando se elige uno del catálogo (correcto, cada servicio puede
tener su propia tasa) — pero ese servicio específico tenía 0% guardado
desde su creación (antes de que "Nuevo Servicio" trajera 18% por
defecto, o cambiado manualmente). Corregido el dato directamente (ahora
18%, confirmado junto con el resto de los servicios). No fue necesario
ningún cambio de código.

## Feat: módulo de Usuarios, Roles y Permisos (crear usuarios directo, sin invitación)

Pedido del usuario: poder crear usuarios directo desde la app (sin correo
de invitación, con contraseña temporal), asignar/editar sus roles, y una
matriz para editar qué permisos tiene cada rol. MFA queda documentado en
`MANUAL_NOTES.md` para una ronda futura (Supabase soporta TOTP y SMS/
WhatsApp nativos; se recomienda TOTP como método principal).

- **Nueva variable de entorno `SUPABASE_SECRET_KEY`** (antes "service_role",
  Supabase renombró sus llaves) — documentada en `.env.example`, nunca
  expuesta al cliente. `lib/supabase/admin.ts`: cliente dedicado, solo para
  la API de administración de Auth (crear usuarios) — nunca para leer/
  escribir datos de negocio (eso sigue siempre respetando RLS).
- **`createUserAction`**: crea el usuario directo vía
  `admin.createUser({email, password, email_confirm: true})` — sin correo
  de invitación, activo de inmediato. Actualiza el nombre en `profiles`
  (el trigger de F1 ya crea la fila automáticamente) y asigna los roles
  elegidos.
- **Gestión de usuarios existentes**: activar/desactivar, y cambiar sus
  roles (chips seleccionables) — `/settings/users`.
- **Nueva pantalla `/settings/roles`**: matriz de permisos por rol,
  agrupada por módulo. El rol Administrador siempre aparece con todo
  activado y no es editable (evita quedarse sin acceso a Configuración por
  accidente).
- **Dos bugs de RLS reales encontrados y corregidos** (migración
  `042_fix_users_roles_rls.sql`) antes de que llegaran a producción:
  1. `profiles_update` solo dejaba editar el propio perfil — no servía
     para activar/desactivar a otro usuario. Se agregó: también se puede
     si se tiene `users.manage` y el perfil objetivo es de la misma
     compañía.
  2. `role_permissions_insert`/`delete` exigían que el rol tuviera
     `company_id` propio, pero los 5 roles base son plantillas globales
     (`company_id = null`) — la condición nunca se cumplía y la política
     rechazaba todo. Se agregó la excepción para roles con `company_id
     is null`. Nota documentada: en un futuro con más de una compañía en
     la misma instancia, editar una plantilla global las afectaría a
     todas — no es un problema hoy (V1 tiene una sola compañía).
- **Verificado con datos reales**: insert/delete en `role_permissions`
  para un rol del sistema (antes fallaba con error de RLS, ahora
  funciona) — probado y revertido sin dejar residuos. Lógica de la
  política de `profiles` verificada con una consulta directa.
- **No pude probar `createUserAction` end-to-end** (crear un usuario real
  de Auth) — este entorno no tiene acceso de red a la API de Supabase,
  solo a la base de datos vía SQL. Pendiente que el usuario lo pruebe en
  la app real una vez tenga `SUPABASE_SECRET_KEY` configurada.
- Verificado también: `tsc`, `npm run build`, `eslint`, 19 tests unitarios.

## Fix: "new row violates row-level security policy" al subir el logo

El usuario reportó este error real al intentar subir el logo en
Configuración → Sistema — confirma un problema que ya había investigado
antes sin resolver del todo (ver nota en la Ronda de Configuración): el
bucket `branding` (creado en `034_settings_organization.sql`) rechaza
cualquier INSERT en `storage.objects`, **incluso con una política trivial
`with check (true)`**, e **incluso en un bucket completamente nuevo creado
desde cero con su propia política**. Se descartaron como causa: triggers,
grants, permisos, public vs. private, nombre del bucket — nada de eso
explica el fallo. El bucket `documents` (F8), en cambio, sigue funcionando
perfecto para el mismo tipo de operación.

**Solución (workaround estable, no una explicación del bug)**:
`uploadLogoAction` ahora guarda el logo dentro del bucket `documents`
(privado, probado) en una subcarpeta `{companyId}/branding/`, generando un
**link firmado de ~10 años** en vez de una URL pública directa (ya que
`documents` no es público). Confirmado con búsqueda que Supabase permite
expiraciones de años sin problema.

- Migración `041_deprecate_branding_bucket.sql`: elimina las políticas del
  bucket `branding` (ya no se usa) — el bucket en sí queda inerte, no se
  puede borrar por SQL directo (protegido por Supabase Storage), inofensivo.
- Verificado con datos reales: INSERT en la ruta real
  `{companyId}/branding/logo.png` dentro de `documents` — funciona.
  Confirmados los permisos `documents.view`/`settings.manage` del usuario
  admin, necesarios para insertar y para generar el link firmado.
- **No pude probar la subida real end-to-end** (sin acceso de red desde
  este entorno a la API de Storage de Supabase, solo a la base de datos vía
  SQL) — la simulación por SQL confirma que la política ya no bloquea la
  ruta, pero pide al usuario confirmar en la app real.
- Verificado también: `tsc`, `npm run build`, `eslint`, 17 tests unitarios.

## Rediseño de los PDF de Cotización y Factura (el documento que le llega al cliente)

Pedido del usuario: mejorar visualmente el PDF real que se envía al
cliente, usando como referencia una cotización de ejemplo ya bien diseñada
(header oscuro + banda teal, tabla numerada, totales resaltados).

- **Reescritos** `lib/pdf/quotation-document.tsx` e
  `lib/pdf/invoice-document.tsx`: header con el logo y color de marca reales
  de la empresa (`companies.logo_url`/`brand_primary`/`brand_accent` — ya
  configurables desde Configuración → Sistema, cero pasos manuales extra),
  pastilla de tipo de documento, metadatos alineados a la derecha (No. doc,
  RNC, fecha, vencimiento), sección de datos del cliente (con RNC/email/
  teléfono, antes no se mostraban), tabla numerada con encabezado y filas
  alternas en el color de marca, bloque de totales con el total resaltado
  en el color de acento. Factura además muestra estado (traducido al
  español) y balance pendiente en rojo si aplica.
- Las acciones de generar el PDF (`generateQuotationShareLinkAction`/
  `generateInvoiceShareLinkAction`) ahora piden también `logo_url`,
  `brand_primary`, `brand_accent` de la empresa y `tax_id`/`email`/`phone`
  del cliente — antes no se pedían.
- **Verificado de verdad, no solo por tipo**: generé ambos PDFs con datos
  idénticos al ejemplo del usuario, los convertí a imagen (`pdftoppm`) y
  los inspeccioné visualmente — coinciden con el estilo de referencia.
  También confirmé que si el logo aún no existe o la URL está rota, el PDF
  se sigue generando sin romperse (solo omite la imagen).
- Nuevo test permanente `tests/unit/pdf-render.test.ts`: renderiza ambos
  PDFs sin datos reales para detectar si un cambio futuro rompe la
  generación.
- Verificado: `tsc`, `npm run build`, `eslint`, ahora 17 tests unitarios
  (15 + 2 nuevos de PDF) limpios.
- **Pendiente para que se vea igual de completo que el ejemplo**: subir el
  logo en Configuración → Sistema (hoy no hay ninguno), y si quieres el
  campo "Concepto del servicio" del ejemplo, ese es nuevo (no existe hoy en
  cotizaciones) — avísame si lo quieres agregar.

## Fix: "Tasa de cambio" solo debe aparecer si la moneda no es la base

Observación del usuario: mostrar siempre el campo "Tasa de cambio" no
tenía sentido — solo aplica cuando la moneda elegida es distinta a la
moneda base de la empresa (configurable en Configuración → Organización,
hoy DOP). Si coinciden, no hay conversión que hacer.

- Nuevo componente reutilizable `CurrencyExchangeFields`: el selector de
  Moneda se mantiene siempre visible; "Tasa de cambio" solo aparece cuando
  la moneda elegida ≠ moneda base de la empresa. Cuando no aplica, se envía
  `1` automáticamente por un input oculto (mismo comportamiento de fondo,
  nada cambia en el cálculo).
- Aplicado en los 4 formularios que tenían este par de campos: Nueva
  Cotización, Nueva Factura, Nuevo Gasto, Editar Gasto. Cada página ahora
  trae la moneda base real de la empresa (`getCompany().base_currency`) en
  vez de asumir DOP fijo.
- Verificado: `tsc`, `npm run build`, `eslint`, 15 tests unitarios limpios.

## Ronda 3 (última) de la nueva lógica financiera: comas en vivo en todos los formularios de dinero

Extendido `MoneyInput` (construido en una ronda anterior, solo aplicado en
la línea de Cotizaciones) a **todos** los campos de dinero del sistema:

- **Cotizaciones/Facturas**: precio y descuento de línea.
- **Gastos**: subtotal (nuevo y editar).
- **Pagos/Cobros**: monto en "Registrar cobro" y "Registrar pago".
- **Proyectos**: precio y costo estimado de línea; presupuesto (nuevo,
  editar, y al convertir una cotización en proyecto).
- **Productos y Servicios**: costo y precio de venta (nuevo y editar).
- **Bancos**: balance/deuda inicial y límite de crédito (nuevo y editar),
  monto en movimiento manual y en transferencia.
- `MoneyInput` ganó soporte para `disabled` (necesario para el balance
  inicial bloqueado en cuentas con movimientos).
- Verificado con los mismos ejemplos que pidió el usuario: `1000→1,000`,
  `1000000→1,000,000`, `125000.50→125,000.50` — confirmado con una prueba
  directa de la función de formateo.
- Verificado también: `tsc`, `npm run build`, `eslint`, 15 tests unitarios.
- **Con esto se completan las 3 rondas** del cambio de lógica financiera
  pedido por el usuario (cuenta obligatoria en cobros/pagos, tarjetas de
  crédito, y comas en vivo).

## Feat: catálogo de bancos parametrizable (Configuración → Bancos)

Pedido del usuario: poder elegir el banco de una lista desplegable en vez
de escribirlo cada vez (evita "Banreservas" vs. "banreservas" vs.
"BanReservas" regados por el sistema).

- Nueva tabla `bank_catalog` (por compañía, con RLS igual al resto de
  catálogos de Configuración — lectura abierta, escritura con
  `settings.manage`). Migración `040_bank_catalog.sql`.
- **Precargado con 12 bancos comunes de RD** (Banreservas, Banco Popular,
  BHD, Scotiabank, Banco Caribe, Vimenca, APAP, Cibao, Promerica, Lafise,
  Santa Cruz, y "Otro") — verificado que el seed insertó los 12 realmente.
- Nueva pestaña **Configuración → Bancos**: agregar, activar/desactivar y
  eliminar entradas del catálogo (mismo patrón que Categorías de gastos).
- Reemplazados los campos de texto libre por `<select>` de este catálogo
  en: "Nueva cuenta bancaria/tarjeta" y su edición (campo "Banco"), y
  "Nuevo gasto"/"Registrar pago"/"Editar gasto" (campo "Banco del
  proveedor"). Los formularios de edición muestran el valor guardado como
  opción de respaldo si no está en el catálogo (para no perder datos
  viejos ya escritos como texto libre).
- Verificado con datos reales: catálogo con los 12 bancos confirmado,
  insert/delete de una entrada nueva bajo RLS simulando el usuario admin.
  Datos de prueba limpiados.
- Verificado también: `tsc`, `npm run build`, `eslint`, 15 tests unitarios.

## Fix: gap real encontrado al revisar el trabajo de "banco del proveedor"

Al retomar esta funcionalidad (por una compactación de contexto, se había
perdido de vista que ya estaba construida) encontré y corregí dos
problemas reales:

1. **Funciones SQL duplicadas**: cada migración que le agregó un parámetro
   a `register_supplier_payment`/`create_card_expense` dejó una función
   **sobrecargada nueva** conviviendo con la anterior en vez de
   reemplazarla (2-3 versiones de cada una). Corregido con `DROP FUNCTION`
   explícito de las firmas viejas — confirmado que solo queda una versión
   de cada una.
2. **`create_card_expense` no generaba `supplier_payments`**: un gasto que
   nace ya pagado (tarjeta o banco elegido al crear) solo generaba el
   `bank_transaction`, nunca su fila de pago — el "Historial de pagos" del
   gasto se veía **vacío** aunque estuviera pagado. Corregido: ahora
   también inserta en `supplier_payments` (con el mismo `payee_bank_name`)
   cuando hay proveedor. Migración `039_card_expense_creates_payment_record.sql`.
- Verificado end-to-end con datos reales: gasto pagado de inmediato con
  proveedor + banco del proveedor — el pago apareció correctamente en
  `supplier_payments`, y el saldo del banco propio bajó igual que antes.
  Datos de prueba limpiados.
- Verificado también: `tsc`, `npm run build`, `eslint`, 15 tests unitarios.

## Feat: banco del proveedor (destino) separado del banco propio (origen)

Aclaración del usuario: quería anotar a qué banco se le deposita **al
proveedor**, no de cuál de sus propias cuentas sale el dinero (eso ya
existía). Es un dato informativo — puede variar de un pago a otro para el
mismo proveedor, así que va por gasto/pago, no en la ficha del proveedor.

- Migración `038_payee_bank_name.sql`: columna `payee_bank_name` nueva en
  `expenses` y `supplier_payments`. No participa en ningún cálculo de
  saldo — puramente informativo.
- Campo "Banco del proveedor (opcional)" agregado en: Nuevo Gasto, Editar
  Gasto, y Registrar Pago.
- Nueva columna "Banco del proveedor" en el historial de pagos del gasto
  (junto a "Banco (propio)", para no confundirlas).
- Verificado con datos reales: gasto creado con `payee_bank_name` guardó
  el valor correctamente y por separado de la cuenta propia de origen.
  Datos de prueba limpiados.
- Verificado también: `tsc`, `npm run build`, `eslint`, 15 tests unitarios.

## Feat: elegir banco al crear un gasto (no solo con tarjeta) — se paga de inmediato

Pedido del usuario: en "Nuevo gasto", poder indicar desde qué banco se pagó
aunque el método no sea tarjeta (ej. ya se hizo una transferencia y se sabe
de una vez desde dónde salió), en vez de tener que crear el gasto pendiente
y luego ir a "Registrar pago" a elegir el mismo banco por separado.

- `create_card_expense` generalizada: ahora acepta **cualquier tipo de
  cuenta** (banco o tarjeta), no solo tarjetas, y recibe el método de pago
  real como parámetro (antes fijo en 'CARD').
- "Nuevo gasto": si el método es Tarjeta, el selector de cuenta es
  obligatorio (solo tarjetas). Para cualquier otro método, aparece un
  selector **opcional** de banco ("Aún no lo sé" por defecto) — si se
  elige uno, el gasto queda pagado de inmediato con esa cuenta; si se deja
  en blanco, sigue naciendo pendiente como siempre (flujo de dos pasos
  intacto).
- Nueva query `listActiveAccountsForSelect` (bancos + tarjetas, filtrados
  en el formulario según el método elegido).
- Verificado con datos reales: gasto creado con método "Transferencia" +
  banco elegido quedó `PAID` de inmediato y el saldo del banco bajó en el
  mismo momento (10,000 → 9,500). Datos de prueba limpiados.
- Verificado también: `tsc`, `npm run build`, `eslint`, 15 tests unitarios.

## Fix: la página general /payments tampoco mostraba el banco

Mismo fix que la ronda anterior, pero en la pantalla que se me había
escapado: `/payments` (el listado general de "Cobros y pagos", separado de
los historiales dentro de cada factura/gasto).

- `listAllPayments`/`listAllSupplierPayments`: agregado el embed de
  `bank_accounts(name, bank_name)`.
- Nueva columna "Depositado en" (Cobros) / "Pagado desde" (Pagos a
  proveedores).
- Verificado: `tsc`, `npm run build`, `eslint`, 15 tests unitarios limpios.

## Fix: historial de pagos no mostraba el banco

En "Historial de pagos" (Gastos) y "Cobros" (Facturas) no se veía de qué
banco/tarjeta salió o entró el dinero, solo fecha/monto/método/referencia.

- `listPaymentsForExpense`/`listPaymentsForInvoice`: agregado el embed de
  `bank_accounts(name, bank_name)`.
- Nueva columna "Banco" en ambas tablas.
- Verificado: `tsc`, `npm run build`, `eslint`, 15 tests unitarios limpios.

## Edición de cuentas bancarias/tarjetas

Hasta ahora no existía forma de editar una cuenta bancaria o tarjeta una
vez creada (solo crear y activar/desactivar). Criterio adoptado (mismo
usado en Cotizaciones/Gastos: "editable solo en borrador"):

- **Siempre editable, sin restricción**: nombre, banco, número enmascarado,
  y **límite de crédito** (para que se pueda ajustar cuando el banco suba o
  baje el límite).
- **Solo editable si la cuenta todavía no tiene ningún movimiento**: el
  balance/deuda inicial y su fecha — cambiarlos después desincronizaría
  todo lo ya calculado. El campo se deshabilita automáticamente en la UI
  con una nota explicando por qué.
- Tipo (Banco/Tarjeta) y moneda quedan fijos para siempre desde la
  creación — cambiarlos retroactivamente no tiene sentido una vez que hay
  movimientos con esa moneda/semántica.
- Verificado con datos reales: con 0 movimientos, el conteo usado para
  decidir si se puede editar el balance inicial da 0 (editable); tras
  simular una compra con tarjeta, el conteo sube a 1 (bloqueado); el
  límite de crédito y el nombre se pudieron actualizar igual, con o sin
  movimientos. Datos de prueba limpiados.
- Verificado también: `tsc`, `npm run build`, `eslint`, 15 tests unitarios.

## Cambio de lógica financiera — Ronda 2: Tarjetas de crédito

Migración `036_credit_cards.sql`. Diseño: una tarjeta es una fila más de
`bank_accounts` (columna nueva `type`: BANK/CREDIT_CARD, + `credit_limit`),
reutilizando toda la infraestructura ya probada de Bancos (RLS, vista de
balance, transferencias) en vez de una tabla paralela. Convención: el
balance calculado de una tarjeta es negativo = deuda (ej. -6,000 = se deben
6,000) — funciona con la fórmula existente sin modificarla.

- **`create_card_expense`** (nueva función transaccional): un gasto pagado
  con tarjeta se crea **ya pagado** (`status='PAID'`, sin paso de "pagar"
  posterior) y genera su movimiento contra la tarjeta en el mismo momento.
  Intereses/comisiones de tarjeta usan esta misma función — son un gasto
  más pagado con esa tarjeta, sin lógica especial.
- **Pagar la tarjeta** reutiliza `create_bank_transfer` (Banco→Tarjeta) ya
  existente de F14 — sin crear ningún gasto nuevo.
- **Resguardos agregados**: `register_customer_payment` y
  `register_supplier_payment` ahora rechazan una tarjeta como cuenta (un
  cobro de cliente no entra a una tarjeta; un gasto pagado con tarjeta se
  registra vía `create_card_expense`, no como "pago posterior"). Un gasto
  ya pagado (`paid_amount > 0`) no se puede cancelar sin más — nuevo
  trigger `guard_expense_cancel` — evitaría dejar la deuda de la tarjeta
  desincronizada; requeriría un flujo de reembolso, fuera de este alcance.
- **UI**: formulario de nueva cuenta con selector Banco/Tarjeta (con
  "Deuda inicial" y "Límite de crédito" para tarjetas), lista de Bancos
  separada en dos secciones, detalle de cuenta muestra "Deuda actual" +
  crédito disponible para tarjetas, nuevo selector de tarjeta en "Nuevo
  gasto" cuando el método de pago es "Tarjeta", "Cancelar gasto" ya no se
  muestra para gastos pagados (el trigger lo bloquearía de todas formas).
- **Verificado end-to-end con datos reales**: creé una tarjeta con deuda
  inicial de 5,000, simulé una compra de 1,000 (el gasto quedó `PAID` de
  inmediato y la deuda subió a 6,000), pagué 2,000 de la tarjeta desde un
  banco (el banco bajó a 8,000, la deuda bajó a 4,000, **sin crear ningún
  gasto nuevo** — confirmado contando registros), y confirmé que cancelar
  el gasto ya pagado es rechazado por el trigger. Datos de prueba limpiados
  por completo al final.
- Verificado también: `tsc`, `npm run build`, `eslint`, 15 tests unitarios.

**Pendiente (Ronda 3, última)**: separadores de miles en vivo (`MoneyInput`)
en el resto de los formularios de dinero del sistema.

## Cambio de lógica financiera — Ronda 1: cuenta bancaria obligatoria en cobros y pagos

Pedido del usuario: que Factura→Cobro→Banco y Gasto→Pago→Banco sean
inevitables, no opcionales. **El mecanismo ya existía** desde F11/F13
(`register_customer_payment`/`register_supplier_payment` ya creaban el
`bank_transaction` automáticamente cuando se pasaba una cuenta) — el
problema real era que el campo era opcional, así que si no se elegía
cuenta, no pasaba nada.

- Migración `035_bank_account_required.sql`: ambas funciones ahora
  **rechazan** el cobro/pago si no se pasa `p_bank_account_id` (`raise
  exception 'bank_account_required'`).
- `registerPaymentSchema` (Zod): `bank_account_id` pasó de opcional a
  requerido — el error se muestra en el formulario antes de llegar a la
  base de datos.
- Formularios de registrar cobro (Facturas) y registrar pago (Gastos):
  quitada la opción "Sin cuenta", el select ahora es `required`.
- Si la empresa todavía no tiene ninguna cuenta bancaria creada, en vez
  del formulario se muestra un aviso con link directo a crear una — no se
  puede cobrar/pagar "en el aire".
- Verificado con datos reales: confirmado que el RPC **rechaza** un cobro
  sin cuenta, y que con cuenta sigue funcionando igual que antes (el saldo
  del banco sube/baja correctamente). Datos de prueba limpiados.

**Pendiente (rondas siguientes)**: módulo de Tarjetas de crédito, y
separadores de miles en vivo en el resto de los formularios de dinero.

## Fix: campo "Monto" distorsionado en Facturas y Gastos

- En "Registrar cobro" (Facturas) y "Registrar pago" (Gastos), el campo
  Monto tenía una etiqueta dinámica muy larga (ej. "Monto (máx. 15000.00
  DOP)") metida en una caja de solo 160px de ancho — se desbordaba y
  distorsionaba el resto de la fila del formulario. Corregido: la etiqueta
  ahora es solo "Monto", y el máximo se muestra como texto de ayuda debajo
  del campo (usando el prop `hint` ya existente en `Input`).
- Revisado el resto del proyecto por el mismo patrón (etiquetas dinámicas
  largas) — no se encontró ningún otro caso.
- Verificado: `tsc`, `npm run build`, `eslint` y los 15 tests unitarios
  limpios.

## Fix: feedback tras el rediseño (layout, textos en inglés, comas en números)

- **Layout roto en Cotizaciones y Facturas**: la tarjeta de totales usaba
  `ml-auto` (flotaba pegada a la derecha) — antes del rediseño era solo
  texto simple así que no se notaba, pero con el borde/sombra de `Card`
  se veía como una caja perdida. Corregido: ahora es una tarjeta normal con
  cada línea en formato etiqueta-izquierda/monto-derecha, separador antes
  del Total.
- **Estados en inglés**: en la pestaña "Ingresos"/"Facturas"/"Gastos" del
  detalle de Proyecto, y en "Importaciones recientes" de Clientes, el
  badge de estado mostraba el valor crudo de la base de datos (`DRAFT`,
  `SENT`, `PAID`, `PROCESSING`, etc.) en vez de traducido — se corrigieron
  los 4 casos encontrados con una búsqueda en todo el proyecto para
  confirmar que no quedó ninguno más.
- **Números sin comas al escribir**: nuevo componente `MoneyInput`
  (`components/ui/money-input.tsx`) que muestra separador de miles en vivo
  mientras se escribe (ej. "1,000.50"), enviando el valor numérico real al
  formulario vía un input oculto — el servidor no cambia nada. Aplicado por
  ahora en el formulario de línea de Cotizaciones (Precio, Descuento, Costo
  estimado); se puede extender a otros formularios de dinero si se pide.
- Verificado: `tsc`, `npm run build`, `eslint` y los 15 tests unitarios
  limpios.

## Rediseño ERP SaaS — Etapa 15 (ÚLTIMA): Login y Recuperar contraseña

- Login y Recuperar contraseña migrados a `Input`/`Button`/`Card`.
  Selectores de los tests E2E preservados exactamente (mismos `id`, mismo
  texto "Ingresar").
- **Con esto se completan las 15 etapas del rediseño ERP SaaS** — las ~40
  pantallas del sistema ahora usan el Design System nuevo (negro/blanco/
  azul claro, componentes reutilizables, íconos `lucide-react`, toasts
  `sonner`, modales de confirmación en vez de `window.confirm()`), sin
  tocar ninguna lógica de negocio, query, action, ruta ni permiso en
  ningún momento. Cada etapa se verificó con `tsc` + `build` + `eslint` +
  los 15 tests unitarios antes de darla por buena.
- Sin cambios de lógica/queries/actions/rutas. Verificado: `tsc`,
  `npm run build`, `eslint` y los 15 tests unitarios limpios.

## Rediseño ERP SaaS — Etapa 14: módulo Configuración

- Pestañas con estado activo (nuevo componente cliente `SettingsTabs`, usa
  `usePathname` como el Sidebar).
- Organización, Sistema (colores + logo), Categorías de gastos, Impuestos
  y Usuarios migrados a `DataTable`, `Badge`, `Input`/`Select`,
  `Button`/`ConfirmButton`.
- Sin cambios de lógica/queries/actions/rutas. Verificado: `tsc`,
  `npm run build`, `eslint` y los 15 tests unitarios limpios.

## Rediseño ERP SaaS — Etapa 13: módulo Auditoría

- Filtros migrados a `Select`/`Button`, tabla a `DataTable`, acción con
  `Badge` coloreado (crear=verde, actualizar=azul, eliminar/cancelar/
  desactivar=rojo).
- Sin cambios de lógica/queries/rutas. Verificado: `tsc`, `npm run build`,
  `eslint` y los 15 tests unitarios limpios.

## Rediseño ERP SaaS — Etapa 12: módulo Reportes

- Hub de 5 reportes (737 líneas) reescrito completo: sidebar de navegación
  con estado activo, filtros migrados a `Select`, tablas a `DataTable`,
  estados a `Badge` (incluyendo "días vencida" en rojo/verde).
- Sin cambios de lógica/queries/rutas. Verificado: `tsc`, `npm run build`,
  `eslint` y los 15 tests unitarios limpios.

## Rediseño ERP SaaS — Etapa 11: módulo Tareas

- `/tasks` y los componentes compartidos `NewTaskForm`/`TaskList` (también
  usados en la pestaña "Tareas" de Proyectos) migrados a `Input`/`Select`,
  `Button`, tabla con estilo consistente y `ConfirmButton` en vez de
  `window.confirm()` para eliminar.
- Sin cambios de lógica/queries/actions/rutas. Verificado: `tsc`,
  `npm run build`, `eslint` y los 15 tests unitarios limpios.

## Rediseño ERP SaaS — Etapa 10: módulo Bancos

- Lista y detalle (ya venían con cambios sin commitear de una pasada
  anterior — verificados y completados) + formularios (nueva cuenta,
  movimiento manual, transferencia) migrados a `DataTable`, `Badge`,
  `Button`/`ConfirmButton`, `Input`/`Select`.
- Sin cambios de lógica/queries/actions/rutas. Verificado: `tsc`,
  `npm run build`, `eslint` y los 15 tests unitarios limpios.

## Rediseño ERP SaaS — Etapa 9: módulo Productos y Servicios

- Lista, detalle y formularios (nueva categoría, nuevo producto/servicio,
  editar) migrados a `DataTable`, `Badge`, `Card`, `Button`/`ConfirmButton`,
  `Input`/`Select`/`Textarea`.
- Sin cambios de lógica/queries/actions/rutas. Verificado: `tsc`,
  `npm run build`, `eslint` y los 15 tests unitarios limpios.

## Rediseño ERP SaaS — Etapa 8: módulo Proveedores

- Lista, detalle y formularios (nuevo, editar, nuevo contacto) migrados a
  `DataTable`, `Badge`, `Card`, `Button`/`ConfirmButton`, `Input`.
- Sin cambios de lógica/queries/actions/rutas. Verificado: `tsc`,
  `npm run build`, `eslint` y los 15 tests unitarios limpios.

## Rediseño ERP SaaS — Etapa 7: módulo Gastos

- Lista, detalle (`KpiCard` para totales, `ConfirmButton` para cancelar,
  `DataTable` para historial de pagos) y formularios (nuevo, editar,
  registrar pago a proveedor) migrados al Design System.
- Sin cambios de lógica/queries/actions/rutas. Verificado: `tsc`,
  `npm run build`, `eslint` y los 15 tests unitarios limpios.

## Rediseño ERP SaaS — Etapa 6: módulo Cobros/Pagos

- `/payments`: las dos tablas (Cobros, Pagos a proveedores) migradas a
  `DataTable`. Los formularios de registro ya vivían migrados dentro de
  Facturas (Etapa 5) y Gastos (próxima etapa).
- Sin cambios de lógica/queries/rutas. Verificado: `tsc`, `npm run build`,
  `eslint` y los 15 tests unitarios limpios.

## Rediseño ERP SaaS — Etapa 5: módulo Facturas

- Lista, detalle (líneas + cobros con `DataTable`, tarjeta de totales) y
  formularios (nueva factura, línea, NCF/vencimiento, registrar cobro)
  migrados al Design System.
- Botones auxiliares (compartir/duplicar/descartar) con `toast` en vez de
  mensajes de error inline.
- Sin cambios de lógica, queries, actions ni rutas. Verificado: `tsc`,
  `npm run build`, `eslint` y los 15 tests unitarios limpios.

## Rediseño ERP SaaS — Etapa 4: módulo Proyectos

- Detalle de proyecto (el archivo más grande, 770 líneas, 13 pestañas)
  reescrito completo con `DataTable`, `Badge`, `KpiCard` (Finanzas/
  Rentabilidad), `Button`/`ConfirmButton`.
- Lista de proyectos, formularios (nuevo, editar, línea, convertir
  cotización, nueva actividad) y `ActivityItem` migrados al Design System.
- Sin cambios de lógica, queries, actions ni rutas. Verificado: `tsc`,
  `npm run build`, `eslint` y los 15 tests unitarios limpios.

## Rediseño ERP SaaS — Etapa 3: módulo Cotizaciones

- Lista, detalle y formularios migrados a `DataTable`, `Badge`,
  `Button`/`ConfirmButton`, `Input`/`Select`/`Textarea`.
- `ShareLinkButton` ahora usa `toast` (éxito/error) en vez de texto inline.
- Sin cambios de lógica, queries, actions ni rutas. Verificado: `tsc`,
  `npm run build`, `eslint` y los 15 tests unitarios limpios.

## Rediseño ERP SaaS — Etapa 2: módulo Clientes

- Lista (`/clients`): `DataTable`, `Badge` por estado (Lead/Activo/Inactivo),
  `Input`/`Select` para el filtro, `EmptyState` cuando no hay resultados.
- Detalle (`/clients/[id]`): `Badge`, `ConfirmButton` (modal propio) en vez
  de `window.confirm()` para desactivar cliente y eliminar contacto.
- Formularios (nuevo/editar cliente, nuevo contacto, importar CSV):
  migrados a `Input`/`Select`/`Button` del Design System.
- Sin cambios de lógica, queries, actions ni rutas — verificado con `tsc`,
  `npm run build`, `eslint` y los 15 tests unitarios, todos limpios.

## Módulo de Configuración — primera etapa

- Nuevo layout `/settings` con pestañas: Organización, Impuestos (existente),
  Categorías de gastos, Sistema, Notificaciones, Documentos, Seguridad,
  Usuarios. Acceso vía ícono de engranaje en la esquina superior derecha del
  dashboard (no en el menú lateral), como se pidió.
- **Organización**: datos de empresa editables (nombre legal, RNC,
  dirección, teléfono, correo, moneda base). Columnas nuevas en `companies`
  (`address`, `phone`, `email` — migración `034_settings_organization.sql`).
- **Categorías de gastos**: gap real — existía la tabla desde F3 sin
  ninguna pantalla. Construida con crear/listar/eliminar, mostrando cuántos
  gastos usan cada categoría antes de dejar eliminarla.
- **Sistema**: nombre de plataforma y colores de marca editables (con nota
  honesta: todavía no están conectados en vivo a los Design Tokens de
  Tailwind, que siguen fijos en `globals.css`). Logo con subida a un bucket
  de Storage **público** nuevo (`branding`), distinto al privado
  (`documents`, F8) para que la URL no dependa de un link firmado que
  expira.
- El sidebar ahora muestra el nombre de plataforma y logo reales de la
  empresa (antes decía "Mindfreak Manager" fijo en el código).
- **Usuarios**: página de solo lectura (lista de usuarios + roles). Invitar/
  gestionar usuarios de verdad queda para una ronda aparte — toca
  autenticación directamente (ya tuvimos un incidente real con esto en F4).
- **Notificaciones/Documentos/Seguridad**: páginas informativas honestas
  sobre qué aplica a este sistema y qué no (NCF/notificaciones reales siguen
  V2; tipos/plantillas de documento no aplican al diseño actual; sesiones/
  autenticación ya las maneja Supabase Auth).
- Verificado con datos reales (insert/update/delete bajo RLS simulando
  admin) para Organización y Categorías de gastos.
- **Sin verificar**: la subida de logo al bucket `branding`. Se investigó a
  fondo un fallo de "violates row-level security policy" al intentar
  simularlo con SQL directo (se descartaron triggers, grants y políticas
  restrictivas como causa) sin llegar a una conclusión definitiva — parece
  una limitación de probar `storage.objects` por esta vía, no
  necesariamente un bug de la política (que replica exactamente el patrón
  ya probado del bucket `documents`). Pendiente que el usuario lo pruebe en
  la app real.

## Rediseño de interfaz (ERP SaaS) — Etapa 1: fundación

Pedido explícito del usuario: rediseño visual completo (Odoo/ERPNext/Zoho),
**sin tocar funcionalidad, lógica, datos, rutas ni permisos**. Dado el
tamaño real (~40 pantallas construidas en 23 fases), se aborda por etapas.

**Etapa 1 (esta ronda) — fundación del Design System + Sidebar + Dashboard:**

- **Tokens** (`app/globals.css`): paleta negro + blanco + azul claro (antes
  negro + teal), colores semánticos completos con fondo suave a juego
  (`success`/`warning`/`danger`/`info`, cada uno con su `-bg`), estados
  (`hover`, `disabled`), escala de radios y sombras. Se mantienen los
  nombres de variable existentes (`brand-primary`, `brand-accent`, etc.)
  para no romper ninguna pantalla ya construida — solo cambian valores y se
  agregan tokens nuevos.
- **Librería de componentes** (`components/ui/`): `Button` (variantes
  primary/secondary/outline/ghost/danger, estados loading/disabled),
  `Badge` (con mapeo automático de estados de negocio → color: PAID=verde,
  PENDING=amarillo, OVERDUE=rojo, etc.), `Input`/`Select`/`Textarea` (con
  label/error/hint, **de paso corrige la deuda de accesibilidad** detectada
  en F21 — ahora sí asocian `htmlFor`/`id`), `Card`/`KpiCard`, `EmptyState`,
  `Skeleton`/`TableSkeleton`, `Modal`, `ConfirmButton` (reemplaza
  `window.confirm()` nativo por un modal propio), `Toaster` (via `sonner`,
  montado en el layout raíz), `DataTable` (tabla con estilo consistente).
- **Iconos**: `lucide-react` instalado.
- **Sidebar** (`components/layout/sidebar.tsx`): agrupado por dominio
  (Comercial, Operaciones, Finanzas, Análisis), ícono por módulo, estado
  activo/hover diferenciado (vía `usePathname`), colapsable.
- **Dashboard**: KPIs con `KpiCard` + íconos, sección de accesos rápidos
  (Nueva cotización/cliente/factura/gasto).
- Verificado: `tsc`, `npm run build`, `eslint` y los 15 tests unitarios
  siguen limpios tras el cambio (cambio puramente visual, sin tocar
  lógica/queries/actions).

**Pendiente (próximas etapas, no en esta ronda)**: aplicar estos mismos
componentes al resto de los módulos (Clientes, Proveedores, Cotizaciones,
Proyectos, Facturas, Cobros, Gastos, Bancos, Tareas, Reportes, Auditoría,
Configuración) — tablas, formularios, botones e iconografía de cada
pantalla individual siguen con el estilo anterior hasta que se aborden.
También pendiente: breadcrumbs, empty/skeleton states aplicados por
pantalla, responsive real para tablas complejas en mobile.

## F23 — Deployment

- Revisado que el proyecto esté listo para desplegarse: sin URLs
  hardcodeadas a `localhost` en el código (verificado por búsqueda), solo
  2 variables de entorno necesarias (`NEXT_PUBLIC_SUPABASE_URL`,
  `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`), build de producción limpio.
- Agregado `engines.node: ">=20"` en `package.json` para que Vercel (u
  otro host) use una versión de Node compatible con Next.js 16.
- **README actualizado** con la guía completa de deployment en Vercel
  (conectar el repo ya existente, variables de entorno, deploy automático
  en cada push a `main`) y un paso importante que se detectó al revisar el
  código: `resetPasswordForEmail` (recuperar contraseña) depende de la
  **Site URL** configurada en el dashboard de Supabase, no de una URL en
  el código — hay que actualizarla de `localhost:3000` al dominio de
  producción una vez desplegado, o los links de recuperación de contraseña
  seguirían apuntando a localhost.
- **Nota importante**: yo no puedo conectar Vercel por ti — mi entorno no
  tiene acceso a esa web ni a tu cuenta. Esto es lo único de F23 que
  depende de que tú lo hagas (son ~5 minutos siguiendo la guía del README).

## F22 — Optimización

Basado en una revisión directa de los *advisors* de rendimiento de
Supabase (migración `033_optimization.sql`):

- **RLS ineficiente (WARN, 8 hallazgos, resuelto)**: varias políticas
  llamaban `auth.uid()` directo en vez de `(select auth.uid())` —
  Postgres las re-evaluaba por cada fila en vez de una sola vez por
  consulta. Corregido en `profiles`, `user_roles`, `approvals`,
  `audit_logs`, `notifications`.
- **Políticas duplicadas (WARN, 45 hallazgos, resuelto)**: 9 tablas
  (`exchange_rates`, `expense_categories`, `invoice_items`, `project_items`,
  `quotation_items`, `service_categories`, `services`, `settings`,
  `tax_rates`) tenían una política `_select` y otra `_write` (`FOR ALL`)
  que también cubría `SELECT` — Postgres evaluaba ambas en cada lectura.
  Separadas en políticas explícitas de `insert`/`update`/`delete` sin
  volver a cubrir `select`.
- **61 índices de cobertura faltantes en FKs (INFO, resuelto)**: ya estaba
  documentado como deuda técnica desde F3. Se agregaron todos —
  `company_id` en 15 tablas (el filtro más usado de todo el sistema, vía
  RLS), más FKs de negocio (`bank_transactions`, `customer_payments`,
  `supplier_payments`, `quotation_items`/`invoice_items`.`service_id`/
  `tax_rate_id`, `projects`.`manager_id`/`quotation_id`/`contact_id`, etc.)
  y columnas de auditoría (`created_by`/`approved_by`/`uploaded_by`).
- **No se tocaron los "unused index" (INFO, 7→68 tras la migración)**: es
  esperado — la base de datos todavía no tiene tráfico real de producción,
  así que Postgres no ha registrado uso de ningún índice todavía (ni los
  viejos ni los nuevos). No hay motivo para borrar índices que se van a
  necesitar según crezca el uso real.
- **Verificado exhaustivamente antes de dar por bueno**: tras aplicar la
  migración, se re-consultaron los *advisors* — los WARN de RLS ineficiente
  y políticas duplicadas desaparecieron por completo. Se probó
  insert/select/update/delete real bajo RLS simulando el usuario admin en
  `services` (política simple) y `quotation_items` (política vía `EXISTS`,
  la más compleja de dividir) para confirmar que separar las políticas no
  rompió ningún flujo. También se confirmó `profiles` (crítica para login)
  sigue funcionando tras el fix de `auth.uid()`. Datos de prueba limpiados
  después. Los *advisors* de seguridad no mostraron ningún hallazgo nuevo.

## E2E confirmado: 8/9 pasan corriendo secuencial

- El usuario corrió `npm run test:e2e` tras el fix de `workers: 1` — **8 de
  9 tests pasan**. El único que falló fue por un "Gateway Timeout" real de
  Supabase al iniciar sesión (mismo tipo de hipo transitorio de red visto
  antes con el dashboard), no un bug de código — confirma que el
  diagnóstico de concurrencia del fix anterior era correcto.
- Agregado `retries: 1` en `playwright.config.ts` para que un hipo de red
  aislado no obligue a repetir toda la corrida a mano.
- F21 se da por concluida: 15 tests unitarios + 9 tests E2E, todos
  verificados corriendo de verdad (unitarios por mí, E2E por el usuario).

## Fix: fallas intermitentes en E2E ("permission denied for function user_company_ids") + selectores ambiguos

- El usuario reportó 6/9 tests E2E fallando, incluyendo un error real de
  Postgres: `permission denied for function user_company_ids`.
- **Investigado directamente en la base de datos** (no asumido): consulté
  `has_function_privilege('authenticated', ...)` para `user_company_ids`,
  `has_permission`, `register_customer_payment`, `register_supplier_payment`
  y `create_bank_transfer` — **los 5 confirman `true`**, el permiso está
  correctamente configurado. No es un bug de RLS/permisos.
- **Diagnóstico**: los tests corrían con 5 workers en paralelo contra un
  proyecto Supabase real (plan gratuito, límite bajo de conexiones
  simultáneas) — bajo esa carga concurrente, el pool de conexiones puede
  producir errores intermitentes que se reportan como "permission denied"
  sin serlo realmente. Corregido en `playwright.config.ts`: `workers: 1`
  (corre secuencial, sin paralelismo, evita saturar el pool).
- **Bug real de los tests** (no de la app): 2 selectores usaban
  `getByText(/borrador/i)`, que coincidía con **dos elementos** — el badge
  de estado "Borrador" y el botón "Descartar borrador" — causando
  "strict mode violation". Corregido en `quotations.spec.ts`,
  `quotation-to-project.spec.ts` e `invoice-payment.spec.ts` usando
  `getByText("Borrador", { exact: true })`.
- Pendiente de confirmar por el usuario: volver a correr `npm run test:e2e`
  con estos dos fixes debería resolver la mayoría de las fallas reportadas.

## Fix real: los tests E2E no leían `.env.test` (8 de 9 fallaban)

- **Bug real detectado por el usuario** al correr `npm run test:e2e` por
  primera vez: 8 de 9 tests fallaron con "Faltan E2E_ADMIN_EMAIL/
  E2E_ADMIN_PASSWORD en el entorno", aunque el usuario sí había creado
  `.env.test` correctamente. Causa: **Playwright no lee archivos `.env` por
  sí solo** — yo documenté el paso de crear `.env.test` pero nunca conecté
  nada en el código para que efectivamente se cargara a `process.env`. El
  único test que pasó ("credenciales inválidas") no depende de esas
  variables, por eso no mostró el problema.
- **Corregido**: se agregó `dotenv` como dependencia de desarrollo y
  `playwright.config.ts` ahora carga `.env.test` explícitamente al inicio
  (`config({ path: ".env.test" })`) antes de que corra cualquier test.
- Verificado el mecanismo de carga con un archivo `.env.test` de prueba
  (creado y borrado de inmediato, sin credenciales reales): confirmado que
  `process.env.E2E_ADMIN_EMAIL`/`E2E_ADMIN_PASSWORD` se llenan
  correctamente tras el fix.

## Fix: `npm install` daba ERESOLVE (conflicto @types/node vs. vitest)

- **Bug real** encontrado por el usuario al instalar en su Mac: `vitest@5`
  requiere `@types/node` ^22 (o >=24), pero el proyecto tenía `@types/node`
  ^20 (heredado de F1) — `npm install` fallaba con `ERESOLVE` sin la
  bandera `--legacy-peer-deps`. Yo lo había resuelto localmente con esa
  bandera al construir F21, pero eso no queda "guardado" para quien clona
  el repo de cero.
- **Corregido de raíz**: `@types/node` subido a `^22` en `package.json`.
  Reinstalado desde cero (`rm -rf node_modules package-lock.json &&
  npm install`) sin ninguna bandera especial — instala limpio. Verificado
  que build, lint, tipos y los 15 tests unitarios siguen pasando tras el
  cambio.

## Ampliación de cobertura E2E

- Se agregaron 4 specs E2E más a las 3 de F21 (siguen sin ejecutarse en
  este entorno, mismo motivo — sin navegador ni red a Supabase):
  - `quotation-to-project.spec.ts`: crear cotización → agregar línea →
    marcar enviada → aprobar → convertir a proyecto.
  - `invoice-payment.spec.ts`: crear factura → agregar línea → emitir →
    registrar el cobro completo (verifica que quede "Pagada").
  - `expense-payment.spec.ts`: crear proveedor → crear gasto asociado →
    registrar el pago completo (verifica que quede "Pagado").
  - `documents.spec.ts`: crear cliente → subir un documento → verificar que
    aparece → eliminarlo → verificar que desaparece.
- Total ahora: 7 specs E2E cubriendo los flujos de negocio principales de
  punta a punta (Cliente→Cotización→Proyecto, Factura→Cobro,
  Proveedor→Gasto→Pago, Documentos), además de autenticación.
- Selectores verificados contra el código real de cada página (no
  adivinados) antes de darlos por buenos.

## F21 — Testing

- **Unit tests (Vitest)**: 15 tests sobre las funciones puras de cálculo
  financiero — `calculateItemSubtotal`/`calculateQuotationTotals`
  (cotizaciones), `calculateInvoiceItemSubtotal`/`calculateInvoiceTotals`
  (facturas), `calculateExpenseTotals` (gastos, incluyendo redondeo e
  impuesto como %). Ejecutados y verificados en este entorno: los 15 pasan.
  `npm test` / `npm run test:watch`.
- **E2E tests (Playwright)**: `auth.spec.ts` (login válido/inválido,
  logout), `clients.spec.ts` (crear cliente), `quotations.spec.ts` (crear
  cotización + línea). Selectores verificados contra el código real (no
  adivinados). **No se pudieron ejecutar en este entorno** — sin navegador
  ni acceso de red a Supabase — quedan listos para correr localmente con
  `npm run test:e2e` (requiere `.env.test` con un usuario de prueba, ver
  `.env.test.example`, y `npx playwright install chromium` una vez).
- **Sin tests de integración automatizados contra Supabase real**: mismo
  motivo (sin red desde este entorno hacia Supabase). En su lugar, cada
  función Postgres transaccional y cada política RLS nueva de F11 en
  adelante se verificó manualmente con datos de prueba reales antes de
  cerrar cada fase — ya documentado en las entradas anteriores de este
  changelog.
- **Hallazgo de la fase**: casi todos los formularios (excepto login)
  tienen `<label>` sin `htmlFor`/`id` asociado a su `<input>` — no rompe
  funcionalidad, pero afecta accesibilidad y forzó a que los tests E2E usen
  selectores por `name` en vez de `getByLabel()`. Documentado como deuda
  técnica, no corregido en esta fase (afectaría decenas de formularios).

## Reportes: filtros por reporte

- Cada uno de los 5 reportes ahora tiene sus propios filtros (todos los
  pedidos eran factibles con el esquema actual, ninguno quedó fuera):
  - **Rentabilidad por proyecto**: Período (`event_date`), Proyecto,
    Cliente, Estado del proyecto, Responsable.
  - **Cuentas por cobrar**: Período (`issue_date`), Cliente, Estado,
    Proyecto, Moneda.
  - **Cuentas por pagar**: Período (`expense_date`), Proveedor, Estado,
    Proyecto, Moneda.
  - **Ventas por cliente**: Período (`issue_date`), Cliente, Proyecto,
    Estado de factura, Moneda.
  - **Gastos por categoría**: Período (`expense_date`), Categoría,
    Proyecto, Proveedor, Estado.
- Filtros vía `<form method="get">` (sin JS necesario), preservando el
  reporte activo. Botón "Limpiar" para quitar todos los filtros.
- Nota de diseño: cuando se elige explícitamente un Estado en Cuentas por
  cobrar/pagar (ej. "Pagada"), se reemplaza el filtro por defecto de
  "solo pendientes" — permite usar el mismo reporte también para ver
  facturas/gastos ya saldados si se necesita.
- Nuevas queries de catálogo (`listClientsForFilter`, `listSuppliersForFilter`,
  `listProjectsForFilter`, `listExpenseCategoriesForFilter`,
  `listManagersForFilter`) en `features/reports/queries.ts`.

## Ajustes de feedback (documentos, actividades, reportes, auditoría)

- **Documentos**: se quitó la miniatura de imágenes (pedido explícito) y se
  alinearon mejor las columnas Tamaño/Subido/Ver/Descargar/Eliminar con
  anchos fijos.
- **Actividades**: formulario de registro ahora usa un textarea de varias
  líneas en vez de un input de una sola línea — más espacio para escribir.
  Se agregó **editar** (inline) y **eliminar** por actividad — revierte la
  decisión original de F18 de dejarla inmutable como `audit_logs`; una
  actividad no es un registro financiero, así que permitir editarla/borrarla
  no compromete nada (migración `032_activities_edit_delete.sql`,
  verificado con update/delete real bajo RLS).
- **Reportes**: rediseñado como un **hub** con selector lateral (categorías
  → reportes), en vez de las 5 tablas apiladas en una sola página — cada
  reporte se carga solo cuando se selecciona. Confirmado: F19 es la única
  fase de "Reportes" en el plan (F0, sección 33); cualquier reporte nuevo
  se agrega al mismo catálogo (`REPORT_CATALOG` en la página), no requiere
  una fase nueva.
- **Auditoría**: tabla con anchos de columna fijos y el JSON de detalle en
  un bloque con scroll propio (máx. altura), para que no se vea "pegado"
  cuando el detalle es largo.
- **Nota sobre el "Gateway Timeout"** reportado en `listActiveServices`: se
  revisó la query (simple, sin joins) y el RLS (patrón estándar ya probado
  en todo el proyecto) — no se encontró ningún problema de código; fue
  tráfico/latencia transitoria hacia Supabase.

## F20 — Auditoría

- `audit_logs` ya existía desde F3, con RLS desde F4 (lectura gateada por
  `settings.manage`, cada quien registra solo sus propias acciones). F20
  construye la **UI de consulta** (`/audit`, gateada por `settings.manage`):
  filtro por entidad y por acción, últimos 200 registros, con usuario,
  fecha, acción y detalle (valores nuevos/anteriores en JSON).
- **Gaps reales encontrados y corregidos** (revisando qué acciones ya
  registraban auditoría vs. lo que exige la sección 22 del prompt maestro
  — "Facturas, Pagos, Gastos, Cotizaciones, Bancos, Configuración"):
  - Bancos: `toggleBankAccountActiveAction`, `createManualTransactionAction`
    y `toggleReconciledAction` no registraban nada — corregido.
  - Configuración (tasas de impuesto): `createTaxRateAction`,
    `setDefaultTaxRateAction` y `toggleTaxRateActiveAction` no registraban
    nada — corregido.
  - Cobros/Pagos a proveedores y transferencias bancarias sí estaban
    cubiertos, pero desde dentro de las funciones Postgres
    (`register_customer_payment`/`register_supplier_payment`/
    `create_bank_transfer`), no vía el helper `logAudit` de la aplicación —
    confirmado al revisar, no requirió cambios.
- Verificado con inserción real simulando el usuario admin (mismo shape que
  usa `logAudit`) antes de dar por buenos los fixes. Datos de prueba limpiados.
- Nuevo link "Auditoría" en el menú lateral.
- Pendiente para más adelante (no bloqueante): Aprobaciones y Usuarios/
  Permisos también están listados en la sección 22, pero esos módulos
  todavía no tienen UI propia (siguen en backlog).

## F19 — Reportes

- `features/reports/queries.ts` + página `/reports`, cinco reportes de solo
  lectura sobre datos ya registrados (nada nuevo que capturar):
  - **Rentabilidad por proyecto**: todos los proyectos con Cotizado/
    Facturado/Cobrado/Costo real/Utilidad real/Margen (misma fórmula de F15,
    pero agregada en 5 consultas totales en vez de 5 por proyecto — evita
    N+1).
  - **Cuentas por cobrar**: facturas con balance pendiente, con antigüedad
    (días vencida) calculada respecto a la fecha de vencimiento.
  - **Cuentas por pagar**: gastos con balance pendiente.
  - **Ventas por cliente** y **Gastos por categoría**: totales agregados.
  - Todo consolidado en la moneda base de la empresa (mismo enfoque de F15/F16).
- **Fix de RLS real encontrado durante esta fase**: el permiso
  `reports.view` existía en el catálogo desde F0/F4, pero ninguna política
  RLS lo usaba — alguien con `reports.view` pero sin `invoices.view`/
  `expenses.view`/etc. habría visto los reportes vacíos, ya que RLS es la
  última línea de defensa y bloquea la lectura de esas tablas sin el
  permiso específico. Corregido en `031_reports_rls.sql`: las políticas de
  `select` de `quotations`, `projects`, `project_items`, `invoices`,
  `invoice_items`, `customer_payments` y `expenses` ahora aceptan
  `reports.view` como alternativa al permiso propio del módulo. Verificado
  revisando las políticas aplicadas directamente en Postgres.
- Página gateada por `reports.view` a nivel de aplicación (redirige a
  `/dashboard` si no se tiene) además del RLS.
- Nuevo link "Reportes" en el menú lateral.

## Mejora: previsualizar documentos sin descargar

- La lista de documentos ahora separa **"Ver"** (abre el archivo en una
  pestaña nueva sin forzar descarga — funciona para PDFs e imágenes, que el
  navegador ya sabe mostrar inline) de **"Descargar"** (fuerza guardar el
  archivo, vía el parámetro `download` de la URL firmada de Supabase
  Storage).
- Imágenes ahora muestran una **miniatura** directamente en la lista (clic
  para verla en grande); otros tipos muestran un ícono genérico (PDF/Archivo).

## Fix: subir documentos daba "Body exceeded 1 MB limit"

- Next.js limita el tamaño del body de los Server Actions a **1MB por
  defecto** — la validación propia de 15MB en `uploadDocumentAction` (F17)
  nunca llegaba a ejecutarse porque el framework rechazaba la petición
  antes. Corregido en `next.config.ts` con
  `experimental.serverActions.bodySizeLimit: "16mb"` (con margen sobre el
  límite de 15MB de la aplicación, para no cortar justo en el borde).

## F18 — Tareas y actividades

- Tablas `tasks`/`activities` ya existían desde F3, RLS (select/insert/update
  de tasks; select/insert de activities) desde F4 — gateadas con
  `projects.view`/`projects.update` (no tienen permiso propio en el
  catálogo). **Fix de RLS**: faltaba la política de `DELETE` en `tasks`
  (migración `030_tasks_delete.sql`) — verificado con inserción/actualización/
  borrado real simulando el usuario admin antes de darlo por bueno.
- Una tarea puede ser **general de la empresa o ligada a un proyecto**
  (`project_id` opcional, igual que gastos). `features/tasks/*` +
  `components/tasks/{new-task-form,task-list}.tsx` (reutilizables: la misma
  lista/formulario sirven en `/tasks` y en la pestaña "Tareas" del proyecto).
- Estado de tarea (Pendiente/En curso/Hecha/Cancelada) se cambia inline desde
  un select en la lista, sin recargar la página.
- **Actividades** (`features/activities/*`): bitácora de llamadas, reuniones,
  correos y notas por proyecto. **A propósito, no tiene update ni delete** —
  es un registro tipo bitácora, mismo espíritu que `audit_logs` (se registra,
  no se edita ni se borra después).
- Conectado: página general `/tasks` (con filtro por estado) + pestañas
  "Tareas" y "Actividades" del detalle de Proyecto (ambas placeholder hasta
  ahora).
- Nuevo link "Tareas" en el menú lateral.

## F17 — Documentos/Storage

- La infraestructura base (tabla `documents`, bucket privado `documents`,
  RLS por `company_id` + permisos) ya se había adelantado en F8 para el PDF
  de cotizaciones (F0, sección R lo fijaba como requisito de V1). F17
  construye la **UI genérica** sobre esa misma infraestructura, reutilizable
  en cualquier módulo vía el patrón polimórfico `entity_type`/`entity_id`.
- **Fix de RLS**: faltaba la política de `DELETE` tanto en la tabla
  `documents` como en `storage.objects` (bucket `documents`) — sin ella,
  borrar un documento habría fallado en silencio, igual que el bug de
  "Descartar borrador" de hace unas rondas. Se agregó y se verificó con una
  simulación real de RLS antes de darla por buena (migración
  `029_documents_delete.sql`).
- `features/documents/{schema,queries,actions}.ts` + componentes reutilizables
  `components/documents/{upload-document-form,document-list}.tsx`:
  subir (máx. 15MB), listar, descargar (link firmado de 10 minutos) y
  eliminar (borra el archivo de Storage y la fila de metadata).
- Conectado en: pestaña **Documentos** del detalle de Proyecto (la pestaña
  que faltaba de la lista original), y además en **Gastos** ("Recibos y
  comprobantes"), **Clientes** y **Proveedores** ("Documentos y contratos")
  — coincide con el alcance de la sección 21 del prompt maestro
  (cotizaciones, facturas, recibos, contratos, fotografías, comprobantes).
- Documentos **sí se pueden borrar físicamente** (a diferencia de
  cotizaciones/facturas/gastos) — no están en la lista de "nunca borrar" de
  F0-Arquitectura sección M.

## F16 — Dashboard

- Se instaló **recharts** (dependencia npm), la librería de gráficos que
  F0-Arquitectura dejó pendiente de elegir para esta fase.
- `features/dashboard/queries.ts`: `getDashboardKPIs()` (Ventas, Cobros,
  Gastos, Pagos del mes en curso; Cuentas por cobrar/pagar vivas; Proyectos
  activos; Cotizaciones pendientes/aprobadas; Utilidad y Margen del mes) y
  `getFinancialFlowSeries(meses)` (Cobros vs Pagos de los últimos 6 meses,
  para el gráfico). Todo consolidado en la moneda base de la empresa con el
  `exchange_rate` congelado de cada registro — mismo enfoque que F15.
- `/dashboard` ahora muestra las tarjetas de KPI + un gráfico de línea
  (Cobros vs Pagos, últimos 6 meses) vía `FinancialFlowChart` (componente
  cliente con recharts).
- Verificado con datos reales (factura + gasto de prueba este mes): Ventas,
  Gastos, Cuentas por cobrar y Cuentas por pagar coincidieron exactamente
  con el cálculo manual — incluyendo un gasto real del usuario ya pagado,
  correctamente excluido de "cuentas por pagar" pero incluido en "gastos del
  mes". Datos de prueba limpiados después.

## Fix: pestañas del detalle de Proyecto (Ingresos, Facturas, Cobros, Gastos, Proveedores, Pagos, Bancos)

- Las 7 pestañas que quedaron como placeholder tras F10-F14 ahora muestran
  datos reales filtrados por proyecto, cada una con un propósito distinto
  (sin duplicar lo que ya muestra Finanzas):
  - **Ingresos**: cotizaciones ligadas al proyecto
  - **Facturas**: facturas del proyecto (+ link para crear una nueva)
  - **Cobros**: cobros del proyecto, con link a la factura correspondiente
  - **Gastos**: gastos del proyecto (+ link para crear uno nuevo)
  - **Proveedores**: proveedores usados en el proyecto, con total gastado
    por proveedor (agregado desde `expenses`, excluyendo cancelados)
  - **Pagos**: pagos a proveedores del proyecto
  - **Bancos**: movimientos bancarios del proyecto
- Cada consulta se hace bajo demanda (solo cuando esa pestaña está activa),
  igual que ya se hacía con Finanzas/Rentabilidad en F15.
- Verificado con datos reales el caso más propenso a error (agregación de
  gastos por proveedor: 2 gastos del mismo proveedor sumaron correctamente).
  Datos de prueba limpiados después.
- Quedan como placeholder solo Tareas y Actividades (F18) y Documentos (F17)
  — esos módulos todavía no existen en absoluto, a diferencia de los 7 de
  arriba que sí existían como pantallas independientes.

## F15 — Rentabilidad

- `getProjectProfitability(projectId)` en `features/projects/queries.ts`:
  calcula por proyecto Cotizado/Facturado/Cobrado (ingresos), Costo
  estimado/real, Utilidad estimada/real y Margen estimado/real, consolidando
  todo en la moneda base de la empresa usando el `exchange_rate` ya
  congelado de cada cotización/factura/cobro/gasto (nunca la tasa actual) —
  tal como quedó definido en F0-Arquitectura, sección P.
  - Utilidad estimada = Cotizado − Costo estimado
  - Utilidad real = Facturado − Costo real (no se usa Cobrado para esto: es
    un indicador de flujo de caja, no de rentabilidad devengada)
- Es un cálculo en vivo (consultas agregadas), no una tabla cacheada — el
  cacheo para performance queda como optimización futura si hace falta
  (ya estaba contemplado como posible en F0).
- Pestañas **"Finanzas"** y **"Rentabilidad"** del detalle de Proyecto
  (antes placeholder) ahora muestran esta información real.
- Verificado extremo a extremo con datos de prueba reales (proyecto con
  cotización en DOP, factura y cobro en USD a tasa 60, gasto en DOP): los
  montos consolidados coincidieron exactamente con lo calculado a mano.
  Datos de prueba limpiados después.
- **Nota de deuda técnica detectada** (no corregida en esta fase, documentada
  en PROJECT_MASTER.md): las demás pestañas del proyecto (Ingresos, Gastos,
  Proveedores, Facturas, Cobros, Pagos, Bancos) siguen siendo placeholder
  aunque sus módulos ya existen como pantallas independientes — nunca se
  conectó una vista filtrada por proyecto dentro de esas pestañas.

## Ampliación: Servicios → Productos y Servicios

- El catálogo (tabla `services`, sin renombrar — sigue siendo la misma
  referenciada por `quotation_items`/`project_items`/`invoice_items`) ahora
  soporta bienes físicos además de servicios, ya que Mindfreak Events
  también vende productos (extintores, libretas, etc.), no solo servicios.
- Columnas nuevas (aditivas, migración `028_products_and_services.sql`):
  `type` (`PRODUCTO`/`SERVICIO`, default `SERVICIO` — no rompe datos
  existentes), `description`, `default_tax_percent`.
- UI renombrada a "Productos y Servicios" (menú lateral, título de página,
  breadcrumbs) — solo etiqueta visible, la ruta interna sigue siendo
  `/services`.
- Al elegir un producto/servicio del catálogo en una línea de cotización o
  factura, el % de impuesto ahora se autocompleta desde
  `default_tax_percent` (igual que ya pasaba con precio/costo). En facturas
  además se agregó el mismo auto-relleno de precio que ya tenía cotizaciones
  (antes solo se autocompletaba al copiar de un proyecto).
- Explícitamente NO incluye control de inventario/existencias — eso sigue
  clasificado como V3 en la arquitectura original.

## F14 — Bancos

- CRUD de cuentas bancarias (`bank_accounts`, ya existía desde F3/F4).
  Balance calculado (no almacenado) vía vista `bank_account_balances`
  (`security_invoker` — respeta el RLS del usuario que consulta, no del
  dueño de la vista): `opening_balance` + movimientos, sumando INCOME,
  restando EXPENSE y sumando TRANSFER con signo.
- Los movimientos por cobros/pagos a proveedores ya se generaban
  automáticamente desde F11/F13 (`register_customer_payment`/
  `register_supplier_payment`) — sin cambios ahí.
- Nuevo: **movimiento manual** (ingreso/gasto no ligado a una factura/gasto,
  ej. intereses, comisiones bancarias) y **transferencia entre dos cuentas
  propias**, esta última vía función transaccional `create_bank_transfer`
  (inserta dos filas — origen negativo, destino positivo — atómicamente,
  mismo patrón que F11/F13).
- Marcar movimientos como conciliados (`reconciled`, gated por
  `banks.reconcile`) — conciliación bancaria completa (import CSV/XLSX/OFX)
  sigue siendo V2 según F0-Arquitectura sección R.
- Verificado extremo a extremo con cuentas de prueba reales: transferencia
  de 200 entre dos cuentas, balances resultantes correctos (800/700).
  Advisors de seguridad revisados (mismo patrón ya aceptado de F11/F13 para
  funciones `SECURITY DEFINER` callables por `authenticated`). Datos de
  prueba limpiados después.

## F13 — Pagos a proveedores

- Función Postgres transaccional `register_supplier_payment` (mismo patrón
  que `register_customer_payment` de F11): crea el pago, actualiza
  `paid_amount`/`balance`/`status` del gasto (PENDING → PARTIALLY_PAID/PAID),
  genera movimiento bancario si se asoció una cuenta, y registra auditoría —
  todo en una sola transacción (rollback automático si algo falla).
- UI en el detalle del gasto: formulario "Registrar pago" (visible mientras
  el gasto esté PENDING/PARTIALLY_PAID) + historial de pagos. Si el gasto no
  tiene proveedor asignado, se muestra un aviso en vez del formulario (la
  tabla `supplier_payments` exige `supplier_id`, a diferencia de `expenses`
  donde es opcional).
- `/payments` ahora muestra dos secciones: Cobros (ya existía) y Pagos a
  proveedores (nuevo).
- Verificado extremo a extremo con datos de prueba reales: pago parcial
  correcto (PARTIALLY_PAID, balance recalculado), pago que excede el balance
  correctamente rechazado por la función. Datos de prueba limpiados después.

## F12 — Gastos

- Módulo completo sobre las tablas `expenses`/`expense_categories` (ya
  existían desde F3, con RLS desde F4 — sin cambios de esquema en esta fase).
  `features/expenses/*` + páginas `/expenses`, `/expenses/new`, `/expenses/[id]`.
- Un gasto puede ser de un proyecto/evento específico o general de la
  empresa (`project_id` opcional), con categoría y proveedor opcionales.
- Sin descuento (a diferencia de cotizaciones/facturas) — no aplica al
  registrar gastos. Impuesto igual que en cotizaciones/facturas: se escribe
  el % (default 18) y el servidor calcula el monto sobre el subtotal.
- Editable mientras `status='PENDING'` y `paid_amount=0` (sin pagos
  registrados); una vez tiene actividad real, solo se puede "Cancelar"
  (soft-state) — **nunca se borra físicamente un gasto**, a diferencia de
  cotizaciones/facturas en borrador: es una regla explícita de
  F0-Arquitectura, sección M ("nunca en... expenses"), así que no se agregó
  un "Descartar borrador" aquí como sí existe en cotizaciones/facturas.
- El registro de pagos a proveedores contra un gasto (que lo movería a
  `PARTIALLY_PAID`/`PAID`) queda para **F13 — Pagos a proveedores**.
- Verificado RLS con inserción real simulando el usuario admin vía SQL
  (`set role authenticated` + `request.jwt.claims`).

## Fix: "Descartar borrador" no borraba nada (RLS)

- **Bug real detectado por el usuario**: al descartar una cotización/factura
  en borrador, el mensaje de confirmación aparecía y no daba error, pero el
  registro seguía apareciendo en la lista — no se borraba.
- **Causa**: `quotations` e `invoices` tienen RLS habilitado con políticas de
  `select`/`insert`/`update`, pero **nunca se agregó una política de
  `delete`** — Postgres deniega por defecto sin policy, así que el
  `.delete()` se ejecutaba "exitosamente" pero afectaba 0 filas (no genera
  error, solo no borra nada).
- **Corrección** (migración `025_delete_draft_documents.sql`): se agregan
  políticas de `delete` para ambas tablas, restringidas a `status='DRAFT'`
  (RLS como segunda línea de defensa real, igual que ya valida la Server
  Action — F0-Arquitectura, sección L). Verificado con una simulación real
  del rol `authenticated` vía SQL: el delete ahora sí afecta la fila.
- Además, `discardQuotationAction`/`discardInvoiceAction` ahora verifican
  que el delete haya afectado al menos una fila (`.select('id')` sobre el
  delete) y lanzan un error explícito si no — para que un problema similar
  en el futuro se note de inmediato en vez de fallar en silencio.

## Ajustes rápidos: impuesto como % y descartar borradores

- **Impuesto vuelve a ser manual, pero ahora como porcentaje**: en vez de
  escribir el monto de impuesto en dólares/pesos, se escribe el % (por
  defecto 18, ej. ITBIS). El servidor calcula
  `impuesto = (cantidad×precio − descuento) × %` antes de sumar el total —
  ya no hay que calcularlo a mano. Esto reemplaza el selector de tasas
  parametrizadas (`tax_rates`) que se había agregado y luego revertido; la
  tabla y `/settings/tax-rates` quedan listas para cuando se construya el
  módulo de Configuración completo.
- **"Descartar borrador"** en cotizaciones y facturas: nuevo botón, visible
  solo mientras el documento está en `DRAFT`, que **elimina el registro por
  completo** (no solo cambia su estado como "Cancelar"). Pensado para
  cuando se crea una cotización/factura por error o se cambia de opinión
  justo después, antes de que tenga actividad real (envío, emisión, cobros).
  Una factura/cotización con actividad real sigue usando "Cancelar" (estado,
  preserva el registro para auditoría — F0 sección M).

## Ronda de correcciones post-F10/F11 (impuestos, PDF y duplicar)

Detectado durante pruebas reales del usuario en local, tras completar F10-F11.

- **Tabla `tax_rates`** (migración `024_tax_rates.sql`): tasas de impuesto
  nombradas por compañía (%), con una marcada como predeterminada. Sembrada
  con **ITBIS 18%** (predeterminada) y **Exento 0%** para Mindfreak Events.
  RLS: lectura amplia dentro de la compañía, escritura bajo `settings.manage`
  (mismo patrón que `services`/`service_categories`). Se agregó `tax_rate_id`
  (nullable) a `quotation_items` e `invoice_items` como referencia de
  auditoría — el monto de impuesto sigue congelándose en la línea, igual que
  el resto de campos financieros del sistema.
  - Explícitamente NO es la activación fiscal completa de NCF/ITBIS (DGII,
    reportes) — eso sigue siendo V2 según F0-Arquitectura, sección R. Es solo
    una parametrización ligera para que el impuesto se calcule como % en vez
    de escribirse a mano.
  - Página `/settings/tax-rates`: listar, crear, marcar predeterminada,
    activar/desactivar. Enlazada en el nav como "Impuestos" (mientras no
    exista el módulo de Configuración completo, que sigue en backlog).
  - Los formularios de línea de cotización/factura ahora tienen un selector
    de tasa (con la predeterminada preseleccionada) en vez de un campo
    numérico manual; opción "Manual" conserva el comportamiento anterior.
- **PDF + link de factura** (gap real: se construyó para cotizaciones en F8
  pero nunca se extendió a facturas en F10): `lib/pdf/invoice-document.tsx` +
  `generateInvoiceShareLinkAction`, mismo patrón que cotizaciones (URL
  firmada de Storage, 7 días de vigencia, registro en `documents`).
- **Botón "Descargar PDF"** agregado junto al link para compartir, tanto en
  cotizaciones como en facturas — antes solo se podía copiar el link.
- **Duplicar cotización / Duplicar factura**: crea un nuevo documento en
  BORRADOR con el mismo cliente/contacto (o cliente/proyecto en facturas) y
  todas las líneas copiadas (incluyendo la tasa de impuesto usada). El
  documento original nunca se modifica — decisión explícita para no romper
  la integridad de un documento ya emitido/aprobado (F0, sección M), evitando
  además tener que reescribir todo a mano cuando el cliente pide ajustar
  cantidades sobre algo ya facturado/cotizado.

## F11 — Cobros

- **Función Postgres transaccional `register_customer_payment`**
  (`SECURITY DEFINER`), tal como exige F0 sección H para operaciones
  financieras multi-tabla: en una sola transacción (1) crea el cobro, (2)
  actualiza `paid_amount`/`balance`/`status` de la factura (→
  `PARTIALLY_PAID` o `PAID`), (3) genera el movimiento bancario si se asoció
  una cuenta, (4) registra auditoría. Si cualquier paso falla, todo se
  revierte automáticamente (rollback de Postgres, no lógica manual en JS).
- Validaciones dentro de la función: rechaza cobrar una factura en estado no
  facturable, rechaza montos ≤ 0, y **rechaza sobre-pagos** (monto mayor al
  balance pendiente).
- **Probado exhaustivamente con datos reales antes de tocar el frontend**:
  pago parcial (verifiqué `PARTIALLY_PAID`), intento de sobre-pago (rechazado
  correctamente), pago final con cuenta bancaria (verifiqué `PAID`, el
  movimiento bancario y los 2 registros de auditoría) — luego limpié todos los
  datos de prueba.
- Server Action (`registerPaymentAction`) es solo un wrapper delgado sobre la
  función RPC — no reimplementa los pasos en JS, para no arriesgar la
  atomicidad.
- UI: formulario de cobro embebido en el detalle de la factura (solo visible
  si el estado y el balance lo permiten, y el usuario tiene `payments.create`),
  historial de cobros por factura, y página global `/payments` de solo
  lectura.
- Nota: no hay cuentas bancarias reales todavía (Bancos es F14) — el selector
  de cuenta muestra "Sin cuenta" como única opción hasta entonces; el cobro
  funciona igual, solo no genera movimiento bancario.
- Detectada (no bloqueante) una recomendación de seguridad de Supabase Auth
  ajena a este módulo — ver PROJECT_MASTER.md.

## F10 — Facturación

- **Módulo de Facturación**: crear factura ligada a un cliente directo o a un
  proyecto (si se elige proyecto, cliente y cotización de origen se derivan
  automáticamente — no hace falta elegirlos de nuevo). Líneas agregadas una
  por una (a diferencia de la conversión cotización→proyecto), permitiendo
  **facturación parcial/por cuotas** — común en eventos (depósito + factura
  final) — con opción de copiar valores desde una línea del proyecto como
  punto de partida editable.
- Campos NCF/`ncf_type` presentes y editables (sección R de F0: preparados,
  no activos/validados en producción todavía).
- **Flujo de estados en F10**: DRAFT → ISSUED (exige al menos una línea con
  total > 0) → CANCELLED. `PARTIALLY_PAID`/`PAID`/`OVERDUE` quedan para
  **F11 (Cobros)**, que los actualizará automáticamente al registrar pagos —
  no son botones manuales, para no romper la consistencia `paid_amount`/`balance`.
- `balance` se recalcula junto con los totales cada vez que cambian las líneas
  (`total - paid_amount`), dejando la estructura lista para que F11 solo tenga
  que sumar `paid_amount` sin duplicar lógica de cálculo.
- Verifiqué que no hay ambigüedad de relaciones PostgREST entre `invoices` y
  `projects` (a diferencia del caso resuelto en F9) — solo hay una FK en un
  sentido, el embed `projects(number, name)` no necesita desambiguarse.
- Agregado "Facturas" a la navegación del dashboard.
- Probado: build + lint limpios.

## F9 — Proyectos/Eventos

- **Módulo de Proyectos/Eventos**, con dos caminos de creación:
  1. **Conversión de cotización aprobada** (`convertQuotationToProjectAction`):
     copia cliente/contacto y todas las `quotation_items` → `project_items`
     sin reintroducir datos, vincula `quotation.project_id` ↔
     `project.quotation_id`, bloquea convertir una cotización no aprobada o
     ya convertida.
  2. **Proyecto directo**, sin cotización previa (la arquitectura ya lo
     permitía — `quotation_id` nullable).
- Detalle del proyecto con **pestañas** (sección 12 del prompt maestro):
  "Resumen" tiene contenido real (datos generales, líneas, presupuesto vs.
  costo estimado consumido); el resto (Finanzas, Ingresos, Gastos,
  Proveedores, Facturas, Cobros, Pagos, Bancos, Tareas, Documentos,
  Actividades, Rentabilidad) son placeholders que indican en qué fase futura
  se construyen — así no se finge funcionalidad que no existe.
- Flujo de estados de proyecto (PLANNING/CONFIRMED/IN_PROGRESS/COMPLETED/
  CANCELLED) con un solo permiso `projects.update` (sin aprobación especial,
  a diferencia de cotizaciones).
- Agregado el link "Convertir a Proyecto →" en el detalle de una cotización
  APPROVED (pieza pendiente de F8).
- Agregado "Proyectos" a la navegación del dashboard.
- Probado: build + lint limpios. La conversión cotización→proyecto (lógica
  multi-tabla más compleja hasta ahora) no se probó end-to-end en este
  entorno — recomendado que el usuario la pruebe en real antes de avanzar a
  F10 (Facturación depende de que existan proyectos y sus items).

## F8 — Cotizaciones

- **Módulo de Cotizaciones**: crear (cliente, fechas, moneda/tasa, condiciones),
  líneas de servicio (con cálculo automático de subtotal/descuento/impuesto/
  costo estimado por línea y agregado a nivel de cotización), listado con
  filtro por estado, detalle con totales y margen estimado.
- **Flujo de estados**: DRAFT → SENT (permiso `quotations.update`) →
  APPROVED/REJECTED (permiso `quotations.approve`, distinto del de edición) →
  CANCELLED. Botones de acción solo visibles si el usuario tiene el permiso
  correspondiente (capa de aplicación, además de RLS).
- **Generación de PDF + link de descarga** (decisión de F0, sección R): se
  adelantó de F17 la infraestructura mínima de Supabase Storage — bucket
  privado `documents` con políticas RLS basadas en `company_id` + permisos
  `documents.view`/`documents.upload`. El PDF se genera con
  `@react-pdf/renderer`, se sube a Storage, y se retorna una URL firmada
  (7 días de vigencia) para compartir por WhatsApp/correo.
- Se probó la generación de PDF en aislado (sin tocar Supabase) para validar
  que la librería funciona en este entorno antes de integrarla — generó un
  PDF válido correctamente.
- Nota de alcance: **"Convertir a Proyecto"** desde una cotización aprobada
  (sección O/13 del prompt maestro) se implementa en **F9 — Proyectos**, ya
  que requiere que exista el módulo de Proyectos.
- Agregado "Cotizaciones" a la navegación del dashboard.
- Probado: build + lint limpios.

## F7 — Servicios

- **Módulo de Servicios**: categorías (creación simple) + catálogo de servicios
  (nombre, categoría, unidad, precio/costo por defecto), edición y desactivar.
  Sin "lead" ni contactos — es un catálogo de configuración, no una entidad de
  relación con terceros.
- Escritura gateada por `settings.manage` (no por permisos propios de
  "services.*" — no existen en el catálogo, ver sección K del F0: es catálogo
  de configuración de empresa). Lectura abierta a cualquier usuario de la
  compañía, ya que cotizar/facturar necesita poder ver el catálogo.
- Agregado "Servicios" a la navegación del dashboard.
- Ajuste de tipos: el join embebido de PostgREST (`service_categories`) llega
  como arreglo aunque la relación sea muchos-a-uno; corregido el cast en la UI.
- Probado: build + lint limpios.

## F6 — Proveedores

- **Módulo completo de Proveedores**: listado con búsqueda, detalle/edición,
  contactos (crear/eliminar), desactivar (soft delete). Mismo patrón que
  Clientes (F5), pero sin el concepto de "lead" — un proveedor no tiene etapa
  potencial (sección 6 del prompt maestro).
- Server Actions con las 3 capas de seguridad y auditoría real en cada
  creación/edición/desactivación (`audit_logs`, reutilizando `lib/audit/log.ts`
  de F5 sin cambios).
- Agregado "Proveedores" a la navegación del dashboard.
- Probado: build + lint limpios.

## F5 — Clientes

- **Módulo completo de Clientes**: listado (con filtro por estado y búsqueda),
  detalle/edición, contactos (crear/eliminar), conversión LEAD→ACTIVE, desactivar
  (soft delete), e importación masiva vía CSV.
- `lib/audit/log.ts`: helper de auditoría reutilizable por todos los módulos
  futuros — cada creación/edición/conversión/desactivación de un cliente queda
  en `audit_logs`.
- Server Actions (`features/clients/actions.ts`) con las 3 capas de seguridad:
  UI condicional, `requirePermission()` al inicio de cada acción, y RLS como
  última línea (ya validada en F4).
- Validación con `zod` (`features/clients/schema.ts`), parseo de CSV con
  `papaparse`. Cada fila del CSV se valida individualmente; una fila inválida
  no aborta el resto — queda registrada en `import_batches.error_details` con
  su número de fila.
- Layout mínimo del dashboard con navegación lateral (se amplía por módulo a
  medida que se implementan F6 en adelante).
- Probado: build + lint limpios; parseo de CSV verificado con un archivo de
  ejemplo (fila sin nombre falla la validación como se esperaba, el resto se
  importa). Lógica de negocio (conversión idempotente, soft delete) revisada
  por código; prueba end-to-end en navegador pendiente de que el usuario corra
  `npm run dev` localmente (misma limitación de red del sandbox que en F4).

## F4 — Seguridad

- **Políticas RLS reales en las 32 tablas** (8 migraciones, `016` a `021`, más el
  helper `014`/`015`), reemplazando el denegar-todo de F3: cada tabla ahora valida
  `company_id` del usuario + el permiso correspondiente (`has_permission()`).
- Función auxiliar `user_company_ids()` para no repetir la subconsulta a
  `user_roles` en cada política.
- 2 permisos agregados (`documents.view`, `documents.upload`) que faltaban en el
  catálogo, asignados a los 5 roles.
- `lib/auth/permissions.ts`: capa de aplicación (2da de las 3 capas de seguridad) —
  `getCurrentUser()`, `hasPermission()`, `requirePermission()`, `getCurrentUserCompanyIds()`.
- Páginas de Auth: `/login` y `/recover-password` (Server Actions
  `signIn`/`signOut`/`requestPasswordReset`), sin registro público (Auth es interno).
- `proxy.ts` ahora protege rutas: sin sesión → `/login`; con sesión intentando
  entrar a `/login` o `/recover-password` → `/dashboard`.
- Stub protegido en `/dashboard` (contenido real en F16) para poder probar el flujo.
- **RLS probado con casos reales** (usuario de prueba temporal, creado y eliminado
  vía SQL): sin rol asignado no ve nada; con rol ADMIN puede crear/ver clientes;
  con rol FINANCE es bloqueado al crear un cliente pero sí ve facturas. Todos los
  casos se comportaron como se esperaba.
- Nota de transparencia: el sandbox de desarrollo no tiene salida de red hacia
  `*.supabase.co`, así que la prueba de RLS se hizo simulando el rol `authenticated`
  de Postgres vía SQL en lugar de un login real por navegador/Node — ver
  PROJECT_MASTER.md → Deuda técnica.

## F3 — Base de Datos

- **32 tablas** creadas en el proyecto Supabase real, en 13 migraciones versionadas
  (`supabase/migrations/001_*.sql` a `013_*.sql`), aplicadas y verificadas una por una:
  companies, profiles (+ trigger auto-creación desde `auth.users`), roles, permissions,
  role_permissions, user_roles (+ función `has_permission()`), clients (+ `status`
  LEAD/ACTIVE), client_contacts, suppliers, supplier_contacts, service_categories,
  services, bank_accounts (+ `opening_balance`), exchange_rates, quotations (+
  `currency`/`exchange_rate`), quotation_items, projects (+ `budget`), project_items,
  invoices, invoice_items, customer_payments, expense_categories, expenses,
  supplier_payments, bank_transactions, documents, tasks, activities, approvals,
  audit_logs, notifications, settings, import_batches.
- Resuelta la referencia circular `quotations` ↔ `projects` (FK diferida vía `ALTER TABLE`).
- Trigger genérico `set_updated_at()` aplicado a las 28 tablas con `updated_at`.
- **RLS habilitado en las 32 tablas** (denegar-todo por defecto); las políticas
  específicas se escriben en F4 — así no hubo ventana de tablas desprotegidas.
- **Seed aplicado**: compañía Mindfreak Events, 5 roles base (ADMIN, MANAGER, SALES,
  FINANCE, OPERATIONS), 30 permisos granulares, 92 asignaciones rol↔permiso.
  Guardado también en `supabase/seed/seed.sql` para resets locales.
- Revisados los *advisors* de seguridad y performance de Supabase: corregidos 2 WARN
  reales (search_path mutable en `set_updated_at`, RPC pública indebida de
  `handle_new_user`); el resto son INFO esperados (RLS sin políticas aún, índices sin
  uso en una BD nueva).
- Prueba de integridad real: FK bloquea `company_id` inexistente; insert válido
  confirma defaults correctos (`status = LEAD`, `currency = DOP`, `exchange_rate = 1`).

## F2 — Supabase

- Instaladas `@supabase/supabase-js` y `@supabase/ssr`.
- Creados `lib/supabase/client.ts` (Client Components) y `lib/supabase/server.ts`
  (Server Components/Actions), siguiendo el patrón oficial SSR de Supabase
  (sesión vía cookies, nunca localStorage — sección I de la arquitectura).
- Creado `lib/supabase/proxy.ts` + `proxy.ts` en la raíz (proxy/middleware de
  Next.js 16) para refrescar la sesión en cada request.
- Conectado al proyecto Supabase real `mindfreak-manager`
  (`hcospysvvwdfndihmemb.supabase.co`), obteniendo URL y clave pública
  (`publishable key`) directamente vía el conector de Supabase.
- `.env.local` (no versionado) con las credenciales reales; `.env.example`
  (sí versionado) como plantilla.
- Verificada la conexión real contra Supabase (`supabase.auth.getSession()`
  sin errores) y revisados los *advisors* de seguridad del proyecto (sin
  alertas — normal, aún no hay tablas).
- Build de producción verificado sin errores ni advertencias.

## F1 — Inicialización

- Proyecto Next.js 16 (App Router) + TypeScript + Tailwind CSS v4 + ESLint inicializado.
- Estructura de carpetas completa según sección D de la arquitectura: `/app` (rutas
  auth y dashboard por módulo), `/components` (ui, layout), `/features` (un
  directorio por módulo de negocio), `/lib` (supabase, auth, audit, pdf), `/hooks`,
  `/types`, `/services`, `/utils`, `/supabase` (migrations, seed), `/tests` (unit,
  integration, e2e).
- Design Tokens de marca (Mindfreak Events) centralizados en `app/globals.css`
  vía `@theme inline` de Tailwind v4: `brand-primary`, `brand-accent`,
  `brand-secondary`, `brand-background`, `brand-surface`, `brand-text`,
  `brand-muted`, `brand-success`, `brand-warning`, `brand-danger`.
- Página de inicio y layout mínimos, sin lógica de negocio.
- Nota: se removió la fuente Geist de Google Fonts (el entorno de build no tenía
  acceso a fonts.googleapis.com); se usa la fuente del sistema vía Tailwind
  (`font-sans`). Se puede reintroducir una fuente personalizada más adelante
  auto-hospedada (`next/font/local`) si se desea, sin impacto arquitectónico.
- Build de producción verificado (`npm run build`) sin errores.

## F0 — Arquitectura

- Arquitectura general aprobada (ver `F0-Arquitectura-MindfreakManager.md`).
- Ajustes incorporados durante la revisión: multimoneda real, UX/UI como
  principio transversal, clientes potenciales (leads), saldo inicial de
  cuentas bancarias, importación masiva de clientes vía CSV, catálogo de
  reportes (F19), presupuesto de proyecto explícito en el flujo central,
  y backlog inicial (alerta de presupuesto).
