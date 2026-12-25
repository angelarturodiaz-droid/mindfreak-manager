"use client";

import {
  Children,
  Fragment,
  cloneElement,
  createContext,
  isValidElement,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactElement,
  type ReactNode,
} from "react";
import {
  Boxes,
  LayoutDashboard,
  Users,
  Truck,
  FileText,
  CalendarDays,
  Package,
  Receipt,
  Wallet,
  HandCoins,
  BookUser,
  CreditCard,
  Landmark,
  BarChart3,
  CheckSquare,
  History,
  Settings,
  ShieldCheck,
  ListFilter,
  PackageCheck,
  Smile,
  Scale,
  Search,
  X,
  ChevronLeft,
  ChevronRight,
  DatabaseBackup,
  Eraser,
} from "lucide-react";
import { IconBadge, type IconBadgeTone } from "@/components/ui/icon-badge";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

type Section = {
  id: string;
  label: string;
  icon: React.ComponentType<{ size?: number }>;
  tone: IconBadgeTone;
  summary: string;
  content: ReactNode;
};

function StatusRow({ items }: { items: { label: string; status?: string; tone?: "success" | "warning" | "danger" | "info" | "neutral" }[] }) {
  return (
    <div className="flex flex-wrap gap-2">
      {items.map((it) => (
        <Badge key={it.label} status={it.status} tone={it.tone}>
          {it.label}
        </Badge>
      ))}
    </div>
  );
}

/** Texto plano de un pedazo de JSX (para buscar en el manual). */
function nodeText(node: ReactNode): string {
  if (node === null || node === undefined || typeof node === "boolean") return "";
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(nodeText).join(" ");
  if (isValidElement(node)) {
    const props = node.props as { children?: ReactNode; items?: unknown[] };
    let text = Children.toArray(props.children).map(nodeText).join(" ");
    if (Array.isArray(props.items)) {
      text +=
        " " +
        props.items
          .map((it) =>
            typeof it === "object" && it !== null && !isValidElement(it) && "label" in it
              ? String((it as { label: string }).label)
              : nodeText(it as ReactNode),
          )
          .join(" ");
    }
    return text;
  }
  return "";
}

/** Minúsculas y sin acentos: "Tasa" = "tasa", "retención" = "retencion". */
function norm(text: string) {
  return text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

/** Todas las palabras buscadas aparecen en el texto. */
function matches(text: string, words: string[]) {
  const t = norm(text);
  return words.every((w) => wordAt(t, w, 0) >= 0);
}

/** Posición de la palabra buscada al inicio de una palabra del texto ("tasa" no encuentra "retasa"). */
function wordAt(text: string, w: string, from: number) {
  let at = text.indexOf(w, from);
  while (at > 0 && /[a-z0-9]/.test(text[at - 1])) at = text.indexOf(w, at + 1);
  return at;
}

/** Resalta en amarillo las palabras buscadas (sin importar acentos ni mayúsculas). */
function highlightText(text: string, words: string[]): ReactNode {
  if (!words.length) return text;
  let flat = "";
  const map: number[] = [];
  for (let i = 0; i < text.length; i++) {
    const n = norm(text[i]);
    for (let k = 0; k < n.length; k++) {
      flat += n[k];
      map.push(i);
    }
  }
  const hit = new Array<boolean>(text.length).fill(false);
  for (const w of words) {
    let from = 0;
    for (;;) {
      const at = wordAt(flat, w, from);
      if (at < 0) break;
      for (let j = at; j < at + w.length; j++) hit[map[j]] = true;
      from = at + w.length;
    }
  }
  if (!hit.includes(true)) return text;
  const out: ReactNode[] = [];
  let i = 0;
  while (i < text.length) {
    const on = hit[i];
    let j = i;
    while (j < text.length && hit[j] === on) j++;
    const piece = text.slice(i, j);
    out.push(on ? <mark key={i} className="rounded bg-yellow-200 px-0.5 text-inherit">{piece}</mark> : piece);
    i = j;
  }
  return out;
}

function highlight(node: ReactNode, words: string[]): ReactNode {
  if (!words.length) return node;
  if (typeof node === "string") return highlightText(node, words);
  if (Array.isArray(node)) return node.map((n, i) => <Fragment key={i}>{highlight(n, words)}</Fragment>);
  if (isValidElement(node)) {
    const props = node.props as { children?: ReactNode };
    if (props.children === undefined || node.type === Bullets) return node;
    return cloneElement(node as ReactElement<{ children?: ReactNode }>, undefined, highlight(props.children, words));
  }
  return node;
}

/**
 * En una búsqueda, de cada módulo se dejan solo los bloques que mencionan lo
 * buscado (las listas se filtran punto por punto).
 */
function filterContent(content: ReactNode, words: string[]): ReactNode {
  if (!words.length) return content;
  const top =
    isValidElement(content) && content.type === Fragment
      ? Children.toArray((content.props as { children?: ReactNode }).children)
      : Children.toArray(content);
  return top
    .filter((child) => matches(nodeText(child), words))
    .map((child, i) => <Fragment key={i}>{highlight(child, words)}</Fragment>);
}

/** Bloques de un módulo para buscar: párrafos sueltos y cada punto de las listas. */
function contentUnits(content: ReactNode): ReactNode[] {
  const top =
    isValidElement(content) && content.type === Fragment
      ? Children.toArray((content.props as { children?: ReactNode }).children)
      : Children.toArray(content);
  return top.flatMap((child) =>
    isValidElement(child) && child.type === Bullets ? (child.props as { items: ReactNode[] }).items : [child],
  );
}

/** Palabras que no ayudan a buscar ("tasa del día" busca "tasa" y "día"). */
const STOP = new Set(["de", "del", "la", "las", "el", "los", "en", "y", "o", "un", "una", "con", "para", "por", "que", "al", "se", "es", "como"]);

/** Palabras que se están buscando (vacío = sin búsqueda). */
const SearchCtx = createContext<string[]>([]);

const LONG = 260;

function BulletItem({ item, words }: { item: ReactNode; words: string[] }) {
  const searching = words.length > 0;
  const [open, setOpen] = useState(false);
  const long = nodeText(item).length > LONG;
  const clamp = long && !open && !searching;
  return (
    <li className="flex gap-2">
      <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-brand-muted" />
      <span className="min-w-0">
        <span className={clamp ? "line-clamp-2" : undefined}>{searching ? highlight(item, words) : item}</span>
        {long && !searching && (
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            className="mt-0.5 text-xs font-medium text-brand-accent hover:underline"
          >
            {open ? "Ver menos" : "Ver más"}
          </button>
        )}
      </span>
    </li>
  );
}

function Bullets({ items }: { items: ReactNode[] }) {
  const words = useContext(SearchCtx);
  const shown = words.length ? items.filter((it) => matches(nodeText(it), words)) : items;
  if (shown.length === 0) return null;
  return (
    <ul className="flex flex-col gap-1.5 text-sm text-brand-text">
      {shown.map((it, i) => (
        <BulletItem key={i} item={it} words={words} />
      ))}
    </ul>
  );
}

const SECTIONS: Section[] = [
  {
    id: "dashboard",
    label: "Dashboard",
    icon: LayoutDashboard,
    tone: "blue",
    summary: "Resumen financiero en vivo de toda la operación.",
    content: (
      <>
        <p className="text-sm text-brand-text">
          Es la pantalla de inicio. Muestra tarjetas con los números clave del
          negocio (total por cobrar, total vencido, lo que vence hoy, cuentas
          por pagar, ventas del mes, gastos del mes, utilidad y margen del
          mes, proyectos activos, cotizaciones pendientes), un gráfico de
          cobros vs. pagos de los últimos 6 meses, y listas rápidas: facturas
          vencidas, facturas próximas a vencer, últimos cobros, últimos
          pagos, tareas pendientes y rentabilidad por proyecto (top 5).
        </p>
        <Bullets
          items={[
            <><strong>Disponible en bancos (pesos)</strong> y <strong>(dólares)</strong>: el dinero que hay hoy en las cuentas de ahorro y corrientes, cada moneda por separado (no incluye tarjetas de crédito). Al hacer clic abre Bancos.</>,
            "Todos los números son en vivo — no es un corte histórico, se recalculan en cada visita.",
            <>
              <strong>Diseño en dos zonas</strong>: arriba una franja de{" "}
              <strong>indicadores</strong> compactos (hasta 5 por fila) y debajo
              los <strong>gráficos y listas</strong> en 3 columnas. Cada indicador
              trae una línea de detalle y, cuando aplica, un anillo con un %:
              Ventas = cuánto se cobró este mes frente a lo facturado con ITBIS (los dos son dinero); Gastos = %
              de las ventas sin ITBIS; Margen = utilidad sobre ventas sin ITBIS; Por cobrar / Total
              vencido = qué parte de lo pendiente ya está vencida.
            </>,
            <>
              <strong>Cómo se calculan Ventas, Gastos y Margen del mes</strong>: Ventas = total de las facturas <strong>emitidas</strong> del mes (fecha de emisión; no cuentan los <strong>borradores</strong>, que están en espera, ni las canceladas); Gastos = gastos del mes (fecha del gasto, sin los cancelados), pagados o no. <strong>Desde el 25-oct los dos van sin ITBIS</strong> (ventas = total − ITBIS; gastos = subtotal), convertidos a pesos con la tasa de cada documento; debajo de cada tarjeta sale el monto <em>con ITBIS</em>. El ITBIS que le cobras al cliente es de la DGII y el de tus compras no es costo, por eso no cuentan en la ganancia. Utilidad = Ventas − Gastos (sin ITBIS) y Margen = Utilidad ÷ Ventas sin ITBIS. El <em>Flujo financiero</em> sigue con dinero real (con ITBIS). Si en el mes hay muy pocas ventas, el % puede ser enorme (ej. −812,310 %): el anillo muestra como máximo <em>&gt;999%</em> y, si los gastos superan las ventas, se pone en rojo con el aviso <em>Superan las ventas</em>. El mes es el de la hora de República Dominicana.
            </>,
            <>
              <strong>Flujo financiero</strong>: el <em>dinero real</em> que entró (cobros
              de clientes, verde) y salió (pagos a proveedores, rojo) de los bancos en los
              últimos 6 meses, con los totales, el neto (cobros − pagos) y cuánto subieron o
              bajaron los cobros de este mes frente al anterior. <strong>No es la ganancia</strong>:
              una venta puede cobrarse otro mes y un gasto pagarse después; la ganancia está en
              <em> Utilidad del mes</em>. Todas las tarjetas y paneles del Dashboard tienen su ⓘ con la
              explicación en palabras sencillas; el ⓘ del <em>Margen</em> lo dice con el número del
              mes (ej. «de cada RD$100 que vendiste te quedaron RD$20»).{" "}
              <strong>Por cobrar según vencimiento</strong>: barras con lo
              vencido, lo que vence hoy, próximos 7 días, 8 a 15 y 16 a 30 días.
            </>,
            <>
              <strong>Personalizar</strong> (arriba a la derecha): elige qué ver y
              en qué orden (arrastrando en la lista). Los indicadores siguen ese
              orden en la franja de arriba; los gráficos y listas, debajo. Para
              gráficos y listas el tamaño decide el ancho: Chico o Mediano = 1
              columna, Grande = 2 columnas.
            </>,
            "Cada panel tiene \"Ver ›\" para abrir el módulo correspondiente, y los indicadores llevan al listado relacionado.",
            "Las tarjetas de proyectos activos y cotizaciones pendientes son atajos: llevan directo al listado filtrado.",
          ]}
        />
      </>
    ),
  },
  {
    id: "uso-general",
    label: "Cómo se usan las pantallas",
    icon: ListFilter,
    tone: "blue",
    summary: "Resúmenes, filtros, páginas y fechas: igual en todos los módulos.",
    content: (
      <>
        <p className="text-sm text-brand-text">
          Todos los listados (Clientes, Proveedores, Cotizaciones, Proyectos,
          Facturas, Gastos, Bancos, Tareas, Productos y servicios) funcionan
          igual, para que aprendas una vez y lo uses en todas partes.
        </p>
        <Bullets
          items={[
            <><strong>Avisos (campanita 🔔)</strong>: se revisa sola cada 30 segundos mientras la pestaña está abierta, y también al volver a ella; no hace falta refrescar. Si llega uno nuevo, el número rojo sube y sale un aviso arriba a la derecha con el botón <em>Ver</em>; se queda hasta que lo cierres con la <strong>×</strong>.</>,
            <><strong>Tarjetas de resumen</strong> arriba de cada listado: los números clave del módulo (por ejemplo, por cobrar, vencido, en seguimiento).</>,
            <><strong>Filtros por estado</strong> como botones con su cantidad (ej. <em>Borrador 3</em>). Haz clic en uno para ver solo esos; <em>Todos</em> quita el filtro.</>,
            <><strong>Filtro por cliente</strong> (Cotizaciones, Facturas y Proyectos): se aplica al elegirlo, sin botón adicional. <em>Limpiar filtros</em> vuelve a la vista completa.</>,
            <><strong>Buscador en vivo</strong> (Clientes, Proveedores, Cotizaciones, Proyectos, Facturas, Gastos, Cobros y pagos, Entregas, Tareas, Productos y servicios, movimientos de cada cuenta en Bancos, Configuración → Categorías, Tipos de servicio y Reglas fiscales): la lista se filtra <strong>mientras escribes</strong>, sin pulsar Enter, y <strong>sin importar tildes ni mayúsculas</strong> (&ldquo;produccion&rdquo; encuentra &ldquo;Producción&rdquo;, &ldquo;diseno&rdquo; encuentra &ldquo;Diseño&rdquo;). Con escribir &ldquo;an&rdquo; ya aparece todo lo que lo contiene; mientras carga se ve un circulito girando. Se combina con los demás filtros y vuelve a la página 1. <em>Limpiar</em> o borrar el texto muestra todo de nuevo.</>,
            <><strong>Agregar línea</strong> (cotización o factura), en 3 partes: <strong>1</strong> <em>Producto o servicio</em> con buscador (escribe parte del nombre, con o sin tildes; agrupados por categoría) o <em>Línea libre</em>, y la <em>Descripción</em> que sale en el documento (se llena sola y la puedes detallar); <strong>2</strong> cantidad (con la unidad del servicio si la tiene; las flechas van de 1 en 1 y una fracción, como 1.5 horas, se escribe a mano), precio unitario, descuento e impuesto (el del servicio o el predeterminado de Configuración → Impuestos); <strong>3</strong> vista previa con importe, descuento, impuesto y <strong>total de la línea</strong> mientras escribes. En cotizaciones, además, el <em>costo unitario estimado</em> (interno) con el margen estimado. En facturas, arriba se puede <em>copiar una línea del proyecto</em>.</>,
            <><strong>Qué busca cada buscador</strong>: Facturas = número, NCF o cliente · Cotizaciones = número o cliente · Proyectos = número, nombre del evento, lugar o cliente · Gastos = descripción, NCF o proveedor · Cobros = cliente o referencia · Pagos = proveedor o referencia · Movimientos de banco = detalle, referencia o categoría · Tareas = título o detalle.</>,
            <><strong>Páginas</strong>: todas las listas muestran <strong>10 registros por página</strong> (para que la página no baje tanto); también los catálogos de Configuración (bancos, impuestos, plazos de pago, usuarios) y las categorías de Productos y servicios cuando pasan de 10. Abajo aparece <em>Mostrando 1–10 de N</em> con <em>Anterior</em> y <em>Siguiente</em>; los filtros y la búsqueda se mantienen al cambiar de página.</>,
            <><strong>Fecha y hora de registro</strong>: en los movimientos de banco y en los cobros y pagos, junto a la fecha sale la <strong>hora en que se anotó</strong> en el sistema (hora de República Dominicana): <em>11 oct 2026 · 8:30 p. m.</em>. Si se anotó otro día (con atraso), debajo dice <em>Registrado 13 oct, 9:15 a. m.</em>. La fecha es la que escribiste en el formulario (la del banco); la hora real del banco no se conoce. Las listas de documentos (facturas, gastos, cotizaciones) muestran solo la fecha del documento.</>,
            <><strong>Orden</strong>: las listas con fecha van de la <strong>más reciente a la más antigua</strong> (facturas, cotizaciones, gastos, proyectos por fecha del evento, cobros, pagos, entregas, movimientos de banco, auditoría y tasas). <strong>Clientes</strong> y <strong>tareas</strong> también van del más nuevo al más viejo (por la fecha en que se agregaron). Los catálogos sin fecha (proveedores, productos, categorías) van por nombre, de la A a la Z. En el Dashboard, las tareas pendientes que vencen antes salen primero.</>,
            <><strong>Explicación de los botones</strong>: pasa el mouse por encima de un botón de acción (sin hacer clic) y aparece un globo que explica en pocas palabras qué hace, por ejemplo <em>Emitir factura</em>, <em>Registrar cobro</em> o, en Monedas y tasas, <em>Guardar tasa</em>, <em>Agregar moneda</em>, <em>Desactivar</em> y <em>Borrar</em>.</>,
            <><strong>Etiquetas de tiempo</strong>: fechas legibles (24 sept 2026) con avisos como <em>Vence en 3 días</em> (ámbar) o <em>Vencida hace 2 días</em> (rojo).</>,
            <><strong>Fecha del día por defecto</strong>: al crear una factura, cotización, gasto, cobro, pago o movimiento de banco, la fecha ya viene con el día de hoy (hora de República Dominicana). Puedes cambiarla si hace falta.</>,
            <>Dentro de cada registro (proyecto, cliente, proveedor, factura…) el encabezado resume lo importante y las <strong>pestañas</strong> agrupan el resto de la información.</>,
            <><strong>Filtros sin resultados</strong>: si un filtro no encuentra nada, aparece un aviso amarillo <em>&ldquo;No se encontraron … con los filtros aplicados&rdquo;</em> con el botón <strong>Limpiar filtros</strong>. Así sabes que la lista está vacía por el filtro y no porque no existan registros. Desde ese aviso <strong>no tienes que limpiar</strong>: si eliges otra opción en los filtros de arriba (otro estado, otro cliente, otra categoría…), se busca <strong>solo por esa opción</strong> y se muestran sus registros. Mientras la lista sí tiene resultados, los filtros se combinan (ej. estado + cliente). En Bancos, los números de cada botón de filtro ya cuentan los otros filtros activos, así un 0 te avisa antes de hacer clic. Aplica a todos los listados, al detalle de cada cuenta de banco y a los reportes.</>,
            <><strong>Volver al proyecto</strong>: todo lo que abras desde un proyecto (una factura, cotización, gasto, proveedor o el cliente) o crees desde él (<em>Nueva factura</em>, <em>Nuevo gasto</em>) muestra arriba <em>&ldquo;← Volver al proyecto&rdquo;</em> y te regresa a la pestaña del proyecto donde estabas. Una factura nueva creada desde el proyecto ya viene con el proyecto elegido.</>,
            <><strong>Pasos de avance</strong> (Facturas, Cotizaciones, Proyectos y Clientes): cada paso <strong>completado se pinta en verde</strong> con ✓, el paso en curso en azul y los que faltan en gris. Al llegar al último paso (Pagada, Proyecto, Completado o Cliente) también queda en verde, porque ya se completó. Si una factura está vencida, su paso en curso se ve en rojo.</>,
            <><strong>Si falta un dato al guardar</strong>: en cualquier formulario, si dejas vacío un campo obligatorio (o un correo mal escrito), sale una ventana roja <em>Falta un dato</em> con la lista de lo que falta, el campo queda <strong>en rojo</strong> y al cerrar te lleva al primero. El rojo se quita al escribir.</>,
            <><strong>ⓘ al elegir la cuenta</strong>: en Registrar pago, Registrar cobro y Nuevo gasto, el ⓘ junto a la cuenta (o tarjeta) explica de dónde sale o a dónde entra el dinero y para qué sirve <em>Ver moneda</em>.</>,
          ]}
        />
      </>
    ),
  },
  {
    id: "clientes",
    label: "Clientes",
    icon: Users,
    tone: "violet",
    summary: "Leads, prospectos y clientes, con sus contactos.",
    content: (
      <>
        <p className="text-sm text-brand-text">
          Cada cliente tiene dos datos independientes. La <strong>Etapa</strong>{" "}
          indica dónde está en el proceso comercial: <strong>Lead</strong> →{" "}
          <strong>Prospecto</strong> → <strong>Cliente</strong>. El{" "}
          <strong>Estado</strong> indica si está operativo:{" "}
          <strong>Activo</strong> o <strong>Inactivo</strong> — un Lead puede
          estar Activo o Inactivo sin dejar de ser Lead. Cada cliente puede
          tener varios contactos (nombre, cargo, teléfono, correo) para saber
          a quién llamar según el caso. En cada contacto, la casilla{" "}
          <strong>Recibe recordatorios de cobro</strong> indica a quién le llegan los recordatorios de las facturas
          (ej. el contable; puedes marcar varios). Si no marcas ninguno, van al correo del cliente. Cada contacto
          tiene <strong>Editar</strong> (nombre, cargo, correo, teléfono, principal y cobros; <em>Descartar cambios</em>
          cierra sin guardar) y <strong>Eliminar</strong>.
        </p>
        <StatusRow
          items={[
            { label: "Lead", tone: "info" },
            { label: "Prospecto", tone: "warning" },
            { label: "Cliente", tone: "success" },
          ]}
        />
        <Bullets
          items={[
            <>
              La Etapa avanza con los botones <strong>Marcar prospecto</strong>{" "}
              y <strong>Convertir en cliente</strong> — no hace falta editarla a
              mano, y nunca retrocede sola.
            </>,
            "Desactivar un cliente no borra su historial de cotizaciones, proyectos o facturas, ni cambia su Etapa — solo lo marca como Inactivo y lo puedes Reactivar cuando quieras.",
            "El listado se puede filtrar por etapa, por estado (activos / inactivos) y buscar por nombre. Muestra, por cliente, sus proyectos activos y lo que tiene por cobrar.",
            <>En el detalle del cliente, la <strong>Etapa comercial</strong> se ve como pasos: haz clic en la siguiente etapa para avanzar. Debajo están sus números (cotizado aprobado, facturado, por cobrar, vencido y proyectos activos) y pestañas con sus <strong>Cotizaciones</strong>, <strong>Facturas</strong>, <strong>Proyectos</strong>, <strong>Entregas</strong> (acuses de recibo) y <strong>Documentos</strong>.</>,
            <>Desde el cliente, <strong>Nueva cotización</strong> y <strong>Nueva factura</strong> abren el formulario con ese cliente ya elegido.</>,
            <><strong>País y ubicación</strong> (en la ficha → <em>Ubicación y datos fiscales</em> → <em>Ver / cambiar</em>): el <strong>País</strong> viene en República Dominicana; escribe para buscar otro (arriba salen RD, Estados Unidos, Puerto Rico y Panamá). En RD se eligen la <strong>Provincia</strong> y el <strong>Municipio</strong> de la DGII. En otro país salen <strong>Estado / provincia</strong> (con lista para Estados Unidos, Puerto Rico, Panamá, México, Colombia, España y Canadá; en los demás se escribe) y <strong>Ciudad</strong>. La ubicación se ve en la ficha («Miramar, Florida, Estados Unidos»), en la lista de clientes (el país, si no es RD) y en el PDF de cotizaciones y facturas, debajo de la dirección. Si un cliente del extranjero no tiene RNC ni ID extranjero, la ficha avisa ⚠ para que completes su ID extranjero antes de facturarle.</>,
            <><strong>Importar desde Excel</strong> (botón en Clientes, quien tiene el permiso de importar): <strong>Descargar plantilla</strong> → hoja <em>Clientes</em> (un cliente por fila: nombre obligatorio, RNC o cédula, ID extranjero, etapa —vacía = Cliente—, correo, teléfono, dirección, <strong>país</strong> —vacío = RD—, provincia y municipio (solo RD), estado/provincia y ciudad (solo otro país), y hasta <strong>dos contactos</strong>: el <em>principal</em> con «¿Recibe recordatorios de cobro?» y el <em>de cobros</em>, que siempre los recibe), <em>Instrucciones</em> con ejemplos y <em>Listas</em> con las provincias y municipios de la DGII y los países. <strong>Elegir archivo y revisar</strong> no guarda nada: cada fila sale Lista, Con aviso (ej. «Sin RNC ni cédula: no se le podrá emitir factura con crédito fiscal», «Nadie recibirá los recordatorios de cobro por correo») o Error (RNC o cédula con dígitos de más o de menos, correo inválido, provincia o municipio que no existe, RNC repetido o <strong>que ya existe — esa fila se salta</strong>). <strong>Importar</strong> guarda solo las filas sin error, con sus contactos; <strong>Descargar filas con error</strong> da un Excel con el motivo para corregir y volver a subir.</>,
          ]}
        />
      </>
    ),
  },
  {
    id: "entregas",
    label: "Entregas y acuses",
    icon: PackageCheck,
    tone: "violet",
    summary: "Registrar lo que se entrega a un cliente, imprimir el acuse y adjuntarlo firmado.",
    content: (
      <>
        <p className="text-sm text-brand-text">
          Para dejar constancia de lo que se le entrega a un cliente: <strong>documentos</strong> (facturas,
          certificaciones, RPE…), <strong>equipos</strong>, <strong>materiales</strong> u <strong>otros artículos</strong>.
          Cada entrega genera un <strong>acuse de recibo</strong> con el formato de Mindfreak (número ACU-0001, destinatario,
          fecha, referencia, tabla numerada y recuadros de firma <em>Entregado por</em> / <em>Recibido por</em> con espacio
          para el sello), que se imprime, se firma a mano y luego se adjunta firmado. Menú: <strong>Comercial → Entregas y
          acuses</strong>, o desde el cliente en la pestaña <strong>Entregas</strong>.
        </p>
        <StatusRow
          items={[
            { label: "Borrador", tone: "warning" },
            { label: "Pendiente de firma", tone: "info" },
            { label: "Firmado", tone: "success" },
            { label: "Anulado", tone: "danger" },
          ]}
        />
        <Bullets
          items={[
            <><strong>Nuevo acuse</strong>: eliges el cliente (y si quieres el proyecto), qué se entrega, la fecha y el lugar. El <strong>destinatario</strong> se llena con el nombre del cliente; puedes poner el nombre completo de la institución, sus <strong>siglas</strong> (van en el recuadro «Recibido por»), el <strong>departamento</strong> y una <strong>referencia</strong> (ej. número de orden de compra).</>,
            <><strong>Líneas</strong>: una por cada cosa entregada, con descripción, referencia (en equipos, el número de serie) y cantidad. Se numeran 01, 02, 03… y abajo sale el <strong>total entregado</strong>. Las flechas cambian el orden y la papelera quita la línea. En acuses de documentos la columna de cantidad no sale en el PDF si todo es 1.</>,
            <><strong>Textos del acuse</strong> (opcional): subtítulo, párrafo de entrada, nota, ejemplares y quién entrega (nombre y cédula). Si los dejas vacíos se usan los textos del modelo, que se arman solos con el destinatario, el tipo y la referencia.</>,
            <><strong>Imprimir / descargar PDF</strong>: abre el acuse en otra pestaña para imprimirlo o guardarlo. Un borrador sale con la marca de agua «BORRADOR» y uno anulado con «ANULADO».</>,
            <><strong>Pasos</strong>: Borrador → <strong>Marcar como pendiente de firma</strong> (cuando ya lo imprimiste y lo entregaste) → <strong>Adjuntar acuse firmado</strong> (PDF escaneado o foto; opcional: quién lo recibió, cargo y fecha/hora). Al adjuntarlo el acuse queda <strong>Firmado</strong> y el archivo se guarda en el acuse (no se puede borrar; se puede subir otra copia). Los pasos completados se ven en verde.</>,
            <>Mientras no esté firmado se puede <strong>Editar</strong> (si ya lo imprimiste, vuelve a imprimirlo) o <strong>Volver a borrador</strong>. Un borrador se puede <strong>Descartar</strong>. <strong>Duplicar</strong> crea uno nuevo en borrador con la fecha de hoy y las mismas líneas. <strong>Anular</strong> (solo Admin y Gerente) lo deja en el historial como anulado.</>,
            <>En el <strong>cliente → pestaña Entregas</strong> está el historial de todo lo entregado a ese cliente, con su estado y quién lo recibió; <strong>Nuevo acuse</strong> abre el formulario con el cliente ya elegido y al guardar vuelves al cliente.</>,
            "El listado se filtra por estado, cliente y tipo, y el buscador (número, referencia o destinatario) filtra mientras escribes. Arriba: total de acuses, pendientes de firma, firmados (y cuántos este mes) y borradores.",
            "Permisos: ver (todos los roles); crear, editar, imprimir y adjuntar el firmado (Admin, Gerente, Ventas y Operaciones); anular (Admin y Gerente).",
          ]}
        />
      </>
    ),
  },
  {
    id: "encuesta",
    label: "Encuesta de satisfacción",
    icon: Smile,
    tone: "teal",
    summary: "Encuesta al cliente al cerrar el evento: se envía sola, el cliente responde sin cuenta y las respuestas quedan en el proyecto.",
    content: (
      <>
        <p className="text-sm text-brand-text">
          Al finalizar un proyecto el sistema pregunta <strong>«¿Deseas enviar la encuesta de satisfacción al cliente?»</strong>.
          Si dices que sí, se le manda al cliente un correo con el logo y los colores de la empresa y un botón
          <strong> Responder encuesta</strong>. El cliente la contesta desde el celular o la computadora, <strong>sin iniciar
          sesión</strong>, en una página propia del ERP (no es Google Forms). Las respuestas quedan en el proyecto, en la
          pestaña <strong>Satisfacción del cliente</strong>.
        </p>
        <StatusRow
          items={[
            { label: "Pendiente", tone: "warning" },
            { label: "Enviada", tone: "info" },
            { label: "Respondida", tone: "success" },
            { label: "Cancelada", tone: "danger" },
          ]}
        />
        <Bullets
          items={[
            <><strong>Al finalizar</strong>: en el proyecto, en «Avance del proyecto», haz clic en <strong>Completado</strong>. Sale la ventana <strong>Finalizar proyecto</strong> con la encuesta <strong>activada por defecto</strong> y a quién se le enviará; puedes desactivarla antes de confirmar. El proyecto se finaliza aunque el correo falle.</>,
            <><strong>A quién</strong>: al contacto del proyecto; si no tiene correo, al contacto principal del cliente con correo; si no, al correo del cliente. El <strong>nombre y el correo se pueden cambiar</strong> antes de enviar (en la ventana de finalizar, en <strong>Enviar encuesta</strong> y en <strong>Reenviar</strong>, que corrige el destinatario y manda el mismo enlace). Si no hay ningún correo, la encuesta se crea igual como <strong>Pendiente</strong> y puedes <strong>Copiar enlace</strong> para mandarlo por WhatsApp.</>,
            <><strong>Enviar por</strong>: <strong>Correo</strong>, <strong>WhatsApp</strong> o ambos (se eligen en la ventana de finalizar y en Enviar encuesta). <strong>No es obligatorio el correo</strong>: con solo WhatsApp se abre tu WhatsApp (web o del celular) con el número del cliente y el mensaje con el enlace ya escritos; solo tocas Enviar y la encuesta queda como <strong>Enviada</strong>. Sin número, WhatsApp te deja elegir el chat. Después puedes usar <strong>Enviar/Reenviar por WhatsApp</strong> y <strong>Enviar/Reenviar correo</strong> en cualquier orden, siempre con el mismo enlace. El mensaje se cambia en Configuración (debe llevar {"{enlace}"}).</>,
            <><strong>El enlace</strong> es único y secreto (ej. /encuesta/x7Fk…); no muestra datos internos. Se puede responder <strong>una sola vez</strong>: si se abre de nuevo, dice que ya fue respondida.</>,
            <><strong>Pestaña Satisfacción del cliente</strong>: estado, a quién se envió, fechas (creada, enviada, abierta por el cliente, respondida) y quién la envió. Cuando el cliente responde: <strong>calificación general</strong> (promedio de las preguntas de 1 a 5), <strong>NPS</strong> (si está activa la pregunta de 0 a 10: Promotor, Pasivo o Detractor), si nos <strong>recomendaría</strong>, si <strong>autoriza testimonio</strong>, los <strong>comentarios</strong> y todas las respuestas.</>,
            <><strong>Acciones</strong>: <strong>Reenviar</strong> (mismo enlace, sirve de recordatorio), <strong>Copiar enlace</strong>, <strong>Cancelar</strong> (el enlace deja de aceptar respuestas), <strong>Reabrir</strong> (para que el cliente responda de nuevo; las respuestas nuevas reemplazan las anteriores) y <strong>Enviar otra encuesta</strong> (con aviso, para no duplicar). Si el proyecto ya tiene una encuesta enviada o respondida, la ventana de finalizar lo advierte y deja la opción desmarcada.</>,
            <>Cuando el cliente responde, llega una <strong>notificación</strong> (campana) al encargado del proyecto y a quien la envió.</>,
            <><strong>Configuración → Mensajes al cliente → Encuesta de satisfacción</strong>: las <strong>preguntas</strong> (agregar, editar, subir/bajar, obligatoria u opcional, desactivar, eliminar; si una ya tiene respuestas se desactiva en vez de borrarse) con su tipo (1 a 5, 0 a 10, texto corto, párrafo, opción única, varias opciones, Sí/No) y el <strong>indicador</strong> al que cuenta, y los <strong>textos</strong> del correo y de la página, con {"{cliente}"}, {"{proyecto}"}, {"{empresa}"} y {"{contacto}"}. Los cambios aplican a las encuestas nuevas; las ya enviadas conservan sus preguntas. Si se ofrece por defecto al finalizar el proyecto y sus recordatorios: <strong>Configuración → Recordatorios → Encuesta de satisfacción</strong>.</>,
            "Todo queda en la auditoría del proyecto: creada, enviada, reenviada, cancelada, reabierta y respondida.",
            "Permisos: ver (todos los roles); enviar, reenviar, cancelar y reabrir (Admin, Gerente, Ventas y Operaciones); configurar preguntas y textos (Admin y Gerente).",
          ]}
        />
      </>
    ),
  },
  {
    id: "proveedores",
    label: "Proveedores",
    icon: Truck,
    tone: "teal",
    summary: "Empresas o personas que le prestan servicios a Mindfreak Events.",
    content: (
      <>
        <p className="text-sm text-brand-text">
          Aquí se registran los proveedores: quién les provee transporte,
          renta de equipos, catering, etc. Cada proveedor guarda su banco,
          número de cuenta y tipo de servicio — útil a la hora de hacerles un
          pago o de ver en Reportes cuánto se le ha pagado a cada uno.
        </p>
        <Bullets
          items={[
            "Desactivar un proveedor no borra sus gastos ni pagos: deja de salir al crear gastos nuevos. Para volver a usarlo, pulsa Reactivar en la lista de Proveedores o Reactivar proveedor en su ficha.",
            "Igual que Clientes, cada proveedor puede tener varios contactos.",
            <><strong>Categoría y Tipo de servicio</strong>: al crear o editar un proveedor eliges su <strong>Categoría</strong> de la lista de Configuración → Categorías y luego su <strong>Tipo de servicio</strong>, que solo muestra los tipos de esa categoría. Ejemplo: <em>Sonus Eventos</em> → Categoría <em>Audiovisuales</em> → Tipo de servicio <em>Alquiler de sonido</em>. Las dos listas tienen <strong>buscador</strong>: haz clic y escribe (sin importar acentos). La categoría también se encuentra escribiendo uno de sus servicios: al escribir &ldquo;drones&rdquo; aparece <em>Fotografía y video · Incluye: Drones</em>, y al elegirla queda elegido también el tipo de servicio <em>Drones</em>.</>,
            <><strong>Sugerencia por el nombre del negocio</strong>: al escribir el <strong>Nombre del negocio</strong> el sistema propone la categoría y el tipo de servicio. Ejemplo: <em>Alberto Sistemas de Incendio</em> → <em>Seguridad de instalaciones → Sistemas contra incendios</em> (por la palabra &ldquo;incendio&rdquo;), y debajo ofrece otras opciones como botones (<em>Salud y emergencias → Prevención de incendios</em>). Se basa en las palabras del nombre (DJ, flores, catering, bufete, sonido, fumigadora…) y en los nombres del catálogo. Es solo una sugerencia: si eliges la categoría a mano ya no la cambia. En un proveedor que ya tenía categoría no se cambia nada. <strong>Persona de contacto</strong> (opcional, al crear): se guarda como contacto principal.</>,
            <><strong>Información fiscal</strong> (al crear o editar el proveedor): al escribir el <strong>RNC/Cédula</strong> (con o sin guiones) el sistema reconoce si es un RNC (9 dígitos → sugiere <em>Persona Jurídica</em>) o una Cédula (11 dígitos → sugiere <em>Persona Física</em>) y avisa si el último dígito no cuadra (posible error al escribir). Son <strong>sugerencias</strong>: puedes cambiarlas. La <strong>condición fiscal</strong> (Registrado DGII, Informal, RST) la confirmas tú: tener Cédula no significa ser informal. Indica también si <strong>emite factura electrónica (e-CF)</strong> y si es del <strong>extranjero</strong> (entonces pide país e identificación extranjera y oculta lo que no aplica). Cada campo tiene un <strong>ⓘ</strong> que explica qué significa. Con estos datos el sistema sabrá qué retenciones aplicar al pagarle. En el detalle se ve, por ejemplo, <em>Persona Física · Registrado DGII · Emite e-CF</em>, o el aviso <em>Información fiscal pendiente</em>.</>,
            <>Si el tipo de servicio no está en la lista, agrégalo en <strong>Configuración → Tipos de servicio</strong> (uno por uno o en lote con un CSV) y recarga la página del proveedor.</>,
            <>Al pulsar <strong>Guardar cambios</strong> aparece el aviso verde &ldquo;Cambios del proveedor guardados&rdquo; y al lado del botón <strong>Guardado</strong>; la categoría y el tipo quedan mostrando lo guardado (también si la categoría no tiene tipos de servicio), sin tener que refrescar.</>,
            <>No hay una lista aparte de &ldquo;categorías de eventos&rdquo;: la categoría del proveedor es la <strong>misma lista</strong> de Configuración → Categorías que usan los gastos y Bancos (ahí están Audiovisuales, Iluminación, Catering y alimentos, etc.). Así el gasto de un proveedor y su pago salen solos con la categoría correcta.</>,
            <><strong>Comisiones comerciales</strong> (pagos a quien nos consigue clientes o proyectos): usa la categoría de gastos <strong>Comisiones comerciales</strong> con el tipo de servicio <em>Comisión por referido / captación de clientes</em>, <em>Comisión por intermediación comercial</em> o <em>Comisión por gestión de ventas</em>. Registra el gasto <strong>en el proyecto</strong> (Nuevo gasto desde el proyecto o eligiéndolo en el gasto) para que sume a su costo y a la rentabilidad. Las retenciones salen solas del motor fiscal con las reglas de <em>Comisión</em> que ya existen (por revisar con el contador); si el proveedor es una empresa y no hay regla para ese caso, el aviso dirá <em>Sin regla</em>. Es distinto de la <em>comisión de la empresa</em> que se cobra en facturas y cotizaciones, y de <em>Comisiones bancarias</em>.</>,
            <>Al registrar un <strong>gasto nuevo</strong> y elegir el proveedor, la categoría del gasto se llena sola con la del proveedor (puedes cambiarla antes de guardar). Así el pago en Bancos también sale con esa categoría.</>,
            "El listado muestra, por proveedor, cuánto se le ha gastado y cuánto se le debe (por pagar), con búsqueda y filtro de activos/inactivos.",
            <>El detalle del proveedor tiene sus números (total gastado, pagado, por pagar y proyectos) y pestañas con sus <strong>Gastos</strong>, <strong>Pagos</strong> y <strong>Documentos</strong>.</>,
            <><strong>Importar desde Excel</strong> (botón en Proveedores, quien puede crear proveedores): 1) <strong>Descargar plantilla</strong> — trae la hoja <em>Proveedores</em> (una fila por proveedor), <em>Instrucciones</em> con ejemplos y <em>Listas</em> con tus categorías, tipos de servicio y bancos; varias columnas tienen lista desplegable. Columnas: nombre (obligatorio), tipo de documento y RNC/cédula, tipo de proveedor, condición fiscal, emite e-CF, reside en / país / ID extranjero, categoría, tipo de servicio, correo, teléfono, dirección, banco, cuenta, un contacto (nombre, cargo, correo, teléfono), <strong>Estado en el Directorio</strong> (Prospecto, Evaluado, Aprobado o Proveedor; vacío = Proveedor) y <strong>Notas del Directorio</strong>. 2) <strong>Elegir archivo y revisar</strong> — no guarda nada: cada fila sale <em>Lista</em>, <em>Con aviso</em> (se importa, pero conviene completar algo, ej. falta la condición fiscal: sus gastos quedarán «por revisar»; o una sugerencia de tipo de servicio por el nombre) o <em>Error</em> (no se importa: RNC que no tiene 9 dígitos ni la cédula 11, correo inválido, categoría o tipo de servicio que no existe o no corresponde, RNC repetido en el archivo o <strong>que ya existe en el sistema — esa fila se salta</strong>). 3) <strong>Importar</strong> — entran solo las filas sin error, con el estado de su columna (vacío = «Proveedor»). Con Prospecto, Evaluado o Aprobado quedan solo en el Directorio y no se avisa que faltan los datos fiscales: se piden al convertirlo en Proveedor. 4) <strong>Descargar filas con error</strong> — un Excel con esas filas y el motivo, para corregirlas y volver a subirlo. No se crean categorías ni tipos de servicio nuevos. Si la categoría está vacía y pones el tipo de servicio, se toma su categoría. Si Excel le quitó el cero inicial a una cédula, se completa solo.</>,
          ]}
        />
      </>
    ),
  },
  {
    id: "cotizaciones",
    label: "Cotizaciones",
    icon: FileText,
    tone: "violet",
    summary: "Propuestas de precio a un cliente, con flujo de aprobación.",
    content: (
      <>
        <p className="text-sm text-brand-text">
          Una cotización se arma con ítems (servicios/productos), y puede
          llevar impuesto, comisión y descuento. Sigue un flujo de estados
          desde que se crea hasta que el cliente decide:
        </p>
        <p className="mt-2 text-sm text-brand-text">
          <strong>Cambiar cliente</strong>: solo en <em>Borrador</em> (en Negociación ya se le envió a ese cliente),
          con el enlace <em>Cambiar cliente</em> junto al nombre. Se quita el contacto del cliente anterior; las
          líneas y los montos no cambian. No se puede si ya generó un proyecto. Queda en Auditoría.
        </p>
        <StatusRow
          items={[
            { label: "Borrador", status: "DRAFT" },
            { label: "Enviada", status: "SENT" },
            { label: "Negociando", status: "NEGOTIATING" },
            { label: "Aprobada", status: "APPROVED" },
            { label: "Rechazada", status: "REJECTED" },
            { label: "Expirada", status: "EXPIRED" },
            { label: "Cancelada", status: "CANCELLED" },
          ]}
        />
        <Bullets
          items={[
            "Mientras está en Borrador se puede editar libremente; una vez enviada, los cambios importantes quedan registrados.",
            <><strong>Cómo está organizado el detalle</strong>: arriba el <em>Avance de la cotización</em> (Borrador → Enviada → Aprobada → Proyecto): cada paso tiene su ⓘ, una línea corta que dice qué significa y, <strong>al pasar el mouse</strong>, la explicación completa; el paso 2 dice si está enviada, vista por el cliente o en negociación. Debajo, la franja <strong>Siguiente paso</strong> (ej. &ldquo;comparte el PDF y pulsa Marcar como enviada&rdquo;, &ldquo;espera la respuesta del cliente…&rdquo;, &ldquo;pulsa Convertir a Proyecto&rdquo;). Debajo, en una franja, Subtotal, Comisión, Descuento, Impuesto, <strong>Total</strong> y, aparte, el <em>costo y margen estimados</em> (internos, no salen en el PDF). El <strong>margen estimado</strong> se calcula sobre la venta <strong>sin ITBIS</strong>: (total − ITBIS − costo estimado) ÷ (total − ITBIS); la ⓘ muestra la venta sin ITBIS. Ejemplo: una cotización de RD$1,180 (RD$1,000 + RD$180 de ITBIS) con costo estimado de RD$600 tiene margen (1,000 − 600) ÷ 1,000 = <strong>40 %</strong> (antes, contando el ITBIS, salía 49 %). El margen se calcula con el total de la cotización (todas las líneas por su cantidad), no por unidad. A la derecha, tarjetas que se abren y cierran: Condición de pago, Condiciones y Datos bancarios.</>,
            <><strong>Enlace para compartir</strong> (<em>Generar PDF / Link para compartir</em>, también en facturas): el enlace sale por tu dominio, por ejemplo <strong>business.mindfreakevents.com/d/COT-0135-…</strong>, sin direcciones técnicas. <strong>Vence en 30 días</strong> (se ve la fecha al lado) y, si lo mandaste por error, pulsa <strong>Desactivar</strong>: quien lo abra verá «Este enlace ya no está disponible». <em>Descargar PDF</em> baja el archivo con el mismo enlace. Cada vez que generas el PDF sale un enlace nuevo; los anteriores siguen sirviendo hasta que venzan o los desactives.</>,
            <><strong>Muchas líneas en el PDF</strong>: si no caben en una página, siguen solas en la siguiente. El encabezado de la tabla se repite en cada página, abajo dice <em>Página 1 de 2</em>, una línea nunca queda partida y los totales y los datos bancarios no se separan. Igual en facturas.</>,
            <><strong>Datos bancarios (opcional)</strong>: en el detalle de la cotización, la tarjeta <em>Datos bancarios para el pago</em> permite marcar cuentas para que salgan en el PDF (ej. para que el cliente deposite el anticipo). En cotizaciones viene <strong>vacía</strong>: solo sale si la marcas. Se ofrecen las cuentas marcadas en Bancos como <em>Mostrar en facturas y cotizaciones</em>.</>,
            <><strong>Negociando</strong>: si el cliente pide cambios después de enviada, pulsa <strong>Pasar a negociación</strong>; así puedes editar líneas y precios. Luego <strong>Marcar como enviada de nuevo</strong>, o directamente Aprobar o Rechazar.</>,
            <><strong>Expirada</strong> se calcula sola: una cotización Enviada o Negociando cuya fecha de validez ya pasó se ve como Expirada en la lista, el filtro y el detalle. <strong>Se puede aprobar igual</strong> si el cliente acepta tarde (o duplicarla con fecha nueva).</>,
            <>
              Aprobar una cotización requiere el permiso{" "}
              <code className="rounded bg-brand-surface-hover px-1 py-0.5 text-xs">
                quotations.approve
              </code>{" "}
              — normalmente un rol de supervisor o admin.
            </>,
            <>
              Una cotización aprobada se puede convertir directamente en un{" "}
              <strong>Proyecto</strong> con el botón de conversión, sin volver
              a capturar los datos del cliente ni los ítems.
            </>,
            "El listado resume lo que está en seguimiento (enviadas, vistas o negociando), lo aprobado, los borradores y la tasa de aprobación, y avisa cuántos días de validez le quedan a cada cotización abierta.",
            <><strong>Condición de pago</strong>: en una cotización nueva viene elegida la más común, <em>50% anticipo / 50% al finalizar</em>; cámbiala si ese cliente paga distinto (Contado, Crédito 30 días…). En una factura nueva pasa lo mismo con <em>Cliente directo</em>; <em>Desde un proyecto</em> queda vacía para heredar la de la cotización aprobada. Si esa condición se desactiva en Configuración, vuelve a salir «Sin especificar».</>,
            <>En el detalle, los pasos <em>Borrador → Enviada → Aprobada → Proyecto</em> muestran en qué punto está. Los botones principales (enviar, aprobar, rechazar, convertir) están a la izquierda y los secundarios (compartir, duplicar, cancelar) a la derecha. El resumen de totales, la condición de pago y las condiciones quedan en la columna derecha.</>,
          ]}
        />
      </>
    ),
  },
  {
    id: "proyectos",
    label: "Proyectos / Eventos",
    icon: CalendarDays,
    tone: "violet",
    summary: "El evento en sí — se crea directo o desde una cotización aprobada.",
    content: (
      <>
        <p className="text-sm text-brand-text">
          Un proyecto es el evento que se va a ejecutar. Tiene un responsable
          asignado, fechas, y acumula lo cotizado, lo facturado, lo cobrado y
          el costo real (gastos asociados), de donde sale la utilidad real y
          el margen — visibles también en el reporte de Rentabilidad.
        </p>
        <p className="text-sm text-brand-text">
          <strong>Incentivos por proyecto</strong>: un pago a un <em>empleado</em> o a un <em>tercero</em> por un evento
          (ej. por coordinarlo o por conseguirlo). Se registra en el proyecto con <strong>Nuevo incentivo</strong> (pestaña{" "}
          <em>Finanzas</em> o <em>Gastos y proveedores</em>; solo Administrador y Finanzas): para quién, si es empleado o
          tercero, el motivo y cómo se calcula — <strong>monto fijo</strong> o <strong>% de la ganancia antes de
          incentivos</strong> (lo vendido menos lo gastado, sin ITBIS; el sistema calcula el monto y guarda la base usada).
          Si ya se pagó, eliges el método y la cuenta en pesos; si no, queda pendiente y se paga después abriendo el
          incentivo → <em>Registrar pago</em> (sin proveedor; también desde una cuenta en <strong>dólares</strong>, con la
          conversión y la comisión del banco, o en partes). Queda como un gasto de la categoría <em>Incentivo por proyecto</em>,{" "}
          <strong>sin proveedor, sin ITBIS y sin retenciones</strong>, con la descripción armada sola (ej. «Incentivo por
          proyecto – María Rodríguez (empleado) – coordinación del evento – PROY-0010»). En <em>Finanzas</em> la
          rentabilidad sale en cascada: <em>Ventas sin ITBIS − Gastos sin ITBIS = Ganancia antes de incentivos −
          Incentivos = Ganancia final</em> (ej. 100,000 − 60,000 = 40,000; un incentivo del 10 % = 4,000 y otro fijo de
          2,000 → ganancia final 34,000, margen 34 %). Si después cambia la ganancia (entra otra factura o gasto), un
          incentivo por % <strong>no cambia solo</strong>: sale un aviso amarillo con lo que sería hoy y, si no se ha
          pagado, el botón <em>Recalcular</em>. Un incentivo no se edita como gasto: si está mal, se cancela y se crea otro.
          A un <strong>empleado</strong> se le paga <strong>aparte de la nómina</strong> (no dentro de la transferencia de
          nómina), para no contarlo dos veces. Un incentivo <strong>fuera de un proyecto</strong> se registra en Bancos →
          Movimiento manual → Salida con la categoría <em>Incentivo por proyecto</em>. Distinto de una{" "}
          <em>comisión comercial</em> a un proveedor que te factura con RNC/cédula: esa es un gasto normal con sus
          retenciones. En el Dashboard y Comparaciones los incentivos cuentan como gasto de la empresa; en el reporte de
          Rentabilidad tienen su propia columna.
        </p>
        <p className="text-sm text-brand-text">
          <strong>Rentabilidad sin ITBIS</strong> (desde el 25-oct): la utilidad y el margen se calculan{" "}
          <strong>sin ITBIS</strong>. Venta = total de la factura (o cotización) − ITBIS; costo = subtotal de cada gasto.
          El ITBIS que le cobras al cliente se le paga a la DGII y el de tus compras no es costo. Los gastos se siguen
          registrando y pagando <em>con</em> su ITBIS, y nada fiscal cambia (retenciones, neto a pagar, totales). En la
          pestaña <em>Finanzas</em>: <em>Cotizado</em> y <em>Facturado</em> muestran el monto del documento (con ITBIS) y
          debajo «Sin ITBIS: …»; <em>Costo real (gastos, sin ITBIS)</em> con «Pagado con ITBIS: …» debajo;{" "}
          <em>Cobrado</em> y <em>Por cobrar</em> son dinero (con ITBIS). El <em>presupuesto consumido</em> se compara con
          los gastos sin ITBIS. Lo mismo en Reportes → Rentabilidad, Comparaciones y el Dashboard. Ejemplo: un evento facturado en
          RD$11,800 (RD$10,000 + RD$1,800 de ITBIS) con gastos por RD$5,900 (RD$5,000 + RD$900 de ITBIS) tiene una
          utilidad real de 10,000 − 5,000 = <strong>RD$5,000</strong> (50 % de margen). <strong>Costo real</strong> y{" "}
          <strong>utilidad real</strong> son cosas distintas: el costo es lo gastado; la utilidad es lo facturado menos
          ese costo (solo coinciden en número cuando todavía no hay nada facturado). Cada tarjeta tiene su ⓘ con la
          explicación en palabras sencillas.
        </p>
        <p className="text-sm text-brand-text">
          <strong>Varias facturas por proyecto</strong>: un proyecto puede tener todas las facturas que haga falta
          (anticipo, balance, adicionales). En la pestaña <em>Ventas</em> del proyecto, el aviso{" "}
          <strong>Cotizado vs. facturado</strong> compara lo aprobado por el cliente (cotizaciones <em>Aprobadas</em>)
          con lo ya facturado (facturas emitidas) y dice cuánto falta por facturar; se pone verde cuando está todo,
          rojo si se facturó de más y amarillo si los borradores, al emitirse, se pasarían. En una factura en
          Borrador de un proyecto sale «con esta factura quedaría por facturar…». Es solo un aviso: no bloquea nada.
          La tarjeta <em>Facturado</em> de arriba muestra la misma barra.
        </p>
        <p className="text-sm text-brand-text">
          <strong>Pestañas y pasos con ⓘ</strong>: cada pestaña (Resumen, Servicios, Finanzas, Ventas y cobros…) y cada paso
          del avance (Planificación, Confirmado, En curso, Completado) tiene su ⓘ; al pasar el mouse dice qué hay o qué
          significa. <strong>Resumen</strong> muestra los servicios en una línea y los detalles del evento.
        </p>
        <p className="text-sm text-brand-text">
          <strong>Servicios</strong>: lo que se le vende al cliente en el evento, cada línea con su <em>origen</em> (la
          cotización de donde viene), <em>precio unit.</em> y <em>costo unit. est.</em> (por cada unidad),{" "}
          <em>costo total est.</em> (cantidad × costo unitario) y <em>total línea</em> (lo que paga el cliente, con
          impuesto). El costo se escribe sin ITBIS si el proveedor da comprobante válido para crédito fiscal; si no se
          puede recuperar (informal o venta exenta), con ITBIS. El <em>margen estimado</em> se calcula sobre la venta{" "}
          <strong>sin impuesto</strong> (el ITBIS no es ganancia). Si el proyecto viene de una cotización aprobada, las
          líneas quedan <strong>fijas</strong> (es lo que el cliente aprobó; también lo protege la base de datos): solo se
          corrige el <em>costo estimado</em> con el lápiz, y queda en la Auditoría. Si el cliente pide algo de más:{" "}
          <strong>Nueva cotización adicional</strong> (ya trae el cliente y el proyecto) → cuando el cliente la aprueba,
          sus líneas se suman solas con la marca «De COT-…», y lo cotizado del proyecto sube. Los costos que tú asumes y
          no le cobras van como <em>gasto</em> del proyecto. En un proyecto creado <strong>sin cotización</strong> las
          líneas se escriben a mano mientras no esté Completado, y con <strong>Crear cotización con estas líneas</strong>{" "}
          el cliente puede aprobarlas por escrito: al aprobarse, esa cotización pasa a ser la del proyecto y sus líneas
          reemplazan las escritas a mano.
        </p>
        <StatusRow
          items={[
            { label: "Planificación", status: "PLANNING" },
            { label: "Confirmado", status: "CONFIRMED" },
            { label: "En curso", status: "IN_PROGRESS" },
            { label: "Completado", status: "COMPLETED" },
            { label: "Cancelado", status: "CANCELLED" },
          ]}
        />
        <Bullets
          items={[
            <><strong>Siguiente paso</strong>: debajo del <em>Avance del proyecto</em> sale una barra que dice qué hacer ahora. En <strong>Planificación</strong>: «cuando el cliente confirme (por ejemplo, al pagar el anticipo), márcalo como Confirmado», con el botón <strong>Marcar como confirmado</strong>. En <strong>Confirmado</strong>: registrar anticipos y reservar proveedores, con el botón <strong>Marcar en curso</strong>. En <strong>En curso</strong> dice lo que realmente falta: facturar lo pendiente, aplicar los anticipos o cobrar; cuando está todo facturado y cobrado dice «todo facturado y cobrado ✓» con el botón <strong>Marcar como completado</strong> (ahí se ofrece la encuesta). También puedes cambiar el estado haciendo clic en el paso del Avance.</>,
            <><strong>Pasa solo a En curso</strong>: cada madrugada, los proyectos en <em>Confirmado</em> cuya <strong>fecha del evento</strong> ya llegó pasan solos a <em>En curso</em>; al responsable le llega un aviso a la campanita y queda en Auditoría como automático. Un proyecto <strong>sin fecha</strong> no se mueve solo: ponle fecha en <em>Detalles del evento</em>. Además, al emitir una factura de un proyecto en Confirmado, la factura pregunta «¿El evento ya empezó? ¿Pasamos el proyecto a En curso?».</>,
            <>Al registrar un <strong>anticipo</strong> en un proyecto que sigue en Planificación, la pantalla del anticipo pregunta <em>«¿Pasamos el proyecto a Confirmado?»</em> con <strong>Sí, confirmar</strong> / <strong>Ahora no</strong>. Nada cambia solo.</>,
            <>Los botones de cada bloque (<em>Registrar anticipo</em>, <em>Nueva factura</em>, <em>Nuevo gasto</em>…) se ven siempre, aunque el bloque esté plegado.</>,
            "Se puede crear un proyecto directo (sin pasar por cotización) o convertir una cotización ya aprobada. Arriba del listado aparecen las cotizaciones aprobadas que todavía no tienen proyecto ni factura (de 5 en 5, con Anterior / Siguiente; el recuadro se puede ocultar), con su botón Convertir en proyecto. Las que ya se facturaron sin proyecto no salen ahí.",
            "Los gastos que se le cargan a un proyecto son los que determinan su costo real y utilidad.",
            <>Cada bloque de las pestañas (Ingresos, Costos, Rentabilidad, Incentivos, Cotizaciones, Facturas, Cobros, Gastos, Proveedores, Pagos, Movimientos, Documentos, Tareas y Actividades) <strong>se pliega</strong> con la flecha del título y el sistema <strong>recuerda en tu computadora</strong> cuáles dejaste cerrados. El título trae la cantidad, un resumen (ej. «Por cobrar RD$…») y su ⓘ. Las facturas canceladas salen en gris (no se cobran).</>,
            <>El <strong>número del proyecto</strong> (PROY-…) sale primero y en negrita en las listas, reportes y comparaciones, con el nombre del evento debajo; en el detalle sale como etiqueta azul arriba del nombre. Así se distingue del número de la cotización de donde vino (COT-…).</>,
            "El listado se puede filtrar por estado y por cliente, y muestra cuánto falta para cada evento (Mañana, En 5 días, Hace 3 días en rojo si el proyecto sigue abierto).",
            <>En el detalle, el estado se cambia haciendo clic en los pasos <em>Planificación → Confirmado → En curso → Completado</em>. <strong>Cancelar proyecto</strong> es un botón aparte que pide confirmación; un proyecto cancelado se puede reactivar.</>,
            <>Siempre visibles: presupuesto (con barra de lo gastado), facturado, cobrado (y lo que falta por cobrar) y utilidad real. Pestañas: Resumen, Finanzas, Ventas y cobros, Gastos y proveedores, Bancos, Tareas, Documentos y Actividades.</>,
          ]}
        />
      </>
    ),
  },
  {
    id: "servicios",
    label: "Productos y Servicios",
    icon: Package,
    tone: "teal",
    summary: "El catálogo que se usa para armar cotizaciones y facturas.",
    content: (
      <>
        <p className="text-sm text-brand-text">
          Es el catálogo reutilizable de lo que Mindfreak Events vende:
          servicios y productos con su precio, para no tener que escribirlos
          desde cero cada vez que se arma una cotización o una factura.
        </p>
        <Bullets
          items={[
            "Se pueden organizar por categoría y filtrar por tipo (servicio o producto), categoría o nombre.",
            "Cada uno muestra su margen (precio vs. costo por defecto) en verde, ámbar o rojo.",
            "Un cambio de precio aquí no altera cotizaciones o facturas ya emitidas — esas quedan congeladas al valor con el que se crearon.",
            <><strong>Agregar uno</strong>: botón <strong>Nuevo producto/servicio</strong> (arriba a la derecha) → se abre una ventana con todos los campos (solo el nombre es obligatorio) → <em>Agregar al catálogo</em>. Cada uno tiene una sola <em>Unidad</em> (cómo se cobra: un evento completo = Unidad; por hora = Hora; por día = Día). Se elige de la lista oficial por el nombre; el número de la DGII lo pone el sistema por dentro. Se pone una vez y sale sola en cada cotización y factura.</>,
            <><strong>Categorías</strong>: botón <strong>Categorías</strong> (arriba, junto a Nuevo producto/servicio) → ventana con todas las categorías, cuántos productos tiene cada una, un buscador y <em>Ver productos</em> (filtra la lista). Ahí mismo Administración agrega una <strong>Nueva categoría</strong> (el nombre no se puede repetir: no cuentan mayúsculas ni acentos), la cambia con el <strong>lápiz</strong> y la borra con la <strong>papelera</strong> (solo si está vacía; si tiene productos, primero se mueven a otra categoría). Las repetidas de antes salen marcadas «Repetida»: borra la que tiene 0 productos.</>,
            <><strong>Quién puede</strong>: solo Administración agrega o cambia el catálogo; los demás lo ven en modo lectura.</>,
          ]}
        />
      </>
    ),
  },
  {
    id: "facturas",
    label: "Facturas",
    icon: Receipt,
    tone: "green",
    summary: "Ligadas a un cliente y, opcionalmente, a un proyecto/evento.",
    content: (
      <>
        <p className="text-sm text-brand-text">
          Una factura se emite a un cliente, casi siempre asociada a un
          proyecto. Puede ser factura regular o electrónica (e-CF, DGII), y
          lleva su propio impuesto, comisión y descuento igual que una
          cotización.
        </p>
        <p className="text-sm text-brand-text">
          <strong>Tres formas de facturar</strong>: (1) <em>Desde un proyecto</em> (eventos; también con <em>Nueva factura</em>{" "}
          en la pestaña Ventas y cobros del proyecto); (2) <em>Cliente directo</em> en Nueva factura, escribiendo las líneas;
          (3) <strong>Facturar sin proyecto</strong> desde una cotización <em>Aprobada</em> que no es un evento: crea la factura
          en Borrador con las mismas líneas, impuestos, comisión, condición de pago y datos bancarios que aprobó el cliente.
          <strong>Una cotización = una factura</strong>: si ya tiene su factura en Borrador, el botón abre ese borrador; si
          ya está emitida, no se crea otra (solo si se cancela). Si el cliente pide algo nuevo, <em>Duplicar cotización</em>{" "}
          y se factura la nueva; los pagos por partes van como abonos en la misma factura. La cotización muestra su factura
          con el estado y su último paso pasa a <em>Facturada</em>. Si ya se facturó sin proyecto, ya no se convierte en
          proyecto. <strong>Duplicar factura</strong> crea una <em>factura directa</em> (sin cotización): sirve para ventas que no
          necesitan cotización, como un servicio que se repite cada mes al mismo cliente (copias la anterior, ajustas fecha y
          montos, y la emites). Si la factura vino de una cotización sin proyecto, antes sale un aviso: la copia no queda
          amarrada a esa cotización ni a otra; para una venta nueva que el cliente debe aprobar, se usa <em>Duplicar
          cotización</em>. Las facturas de proyecto se duplican dentro del mismo proyecto. En la lista de Facturas, la columna <strong>Origen</strong> dice de dónde viene cada una (Proyecto,
          Cotización · sin proyecto, o Directa). Los proyectos sí pueden tener varias facturas (anticipo, balance).
        </p>
        <p className="text-sm text-brand-text">
          <strong>Para recordar hoy por WhatsApp</strong>: arriba de la lista de Facturas sale (cuando hay) un recuadro verde con las
          facturas a las que hoy les toca un recordatorio. El botón <em>WhatsApp</em> abre el chat del contacto con el mensaje ya
          escrito (solo tocas Enviar), lo anota en la <em>Gestión de cobro</em> y la factura sale de la lista. Funciona aunque los
          correos automáticos estén apagados. Los días se cambian en Configuración → Recordatorios y el mensaje en Configuración → Mensajes al cliente → Facturación.
        </p>
        <p className="mt-2 text-sm text-brand-text">
          <strong>De dónde viene</strong>: si la factura se creó desde un proyecto o una cotización, junto al cliente salen las etiquetas <em>Del proyecto PROY-…</em> y <em>De la cotización COT-…</em> (con enlace). En la lista de Facturas se ve un icono de carpeta 📁 junto al número si viene de un proyecto (o de documento si viene de una cotización); pasa el mouse para ver cuál. Lo mismo en Cotizaciones: la carpeta indica que esa cotización <em>ya es parte de un proyecto</em>, y dentro de la cotización sale la etiqueta <em>Ya es parte del proyecto PROY-…</em>. <strong>Cambiar cliente</strong>: en una factura en <em>Borrador</em>, al lado del nombre del cliente, el
          enlace <em>Cambiar cliente</em> te deja elegir otro (las líneas y los montos no cambian; revisa luego el
          tipo de NCF). No se puede si la factura viene de un proyecto o de una cotización (son del cliente
          original): en ese caso descarta el borrador y créala desde cero. Una vez emitida, el cliente ya no se
          cambia. Queda en Auditoría.
        </p>
        <StatusRow
          items={[
            { label: "Borrador", status: "DRAFT" },
            { label: "Emitida", status: "ISSUED" },
            { label: "Parcial", status: "PARTIALLY_PAID" },
            { label: "Pagada", status: "PAID" },
            { label: "Vencida", status: "OVERDUE" },
            { label: "Cancelada", status: "CANCELLED" },
          ]}
        />
        <Bullets
          items={[
            <><strong>Factura de un proyecto</strong>: nace vacía porque un proyecto puede tener varias facturas. En Borrador sale el botón <strong>Copiar todas las líneas pendientes del proyecto</strong>: copia de una vez lo que todavía no está en ninguna factura (las líneas de la cotización aprobada con su ITBIS y descuento, y las escritas a mano en el proyecto con el impuesto predeterminado). Si se pulsa otra vez, no duplica. Después puedes quitar o cambiar líneas antes de emitir. Para una sola línea sigue existiendo <em>Copiar una línea del proyecto</em>.</>,
            <><strong>Borrador → Emitir</strong>: mientras está en Borrador puedes agregar o quitar líneas y editar NCF y vencimiento. Si la factura <strong>no tiene vencimiento</strong>, arriba sale una alerta amarilla: sin fecha no recibe recordatorios de cobro ni se marca como vencida (ponle la fecha antes de emitirla). El botón <strong>Emitir factura</strong> la hace oficial: ya no se edita, empieza a contar el vencimiento, aparece en Por cobrar y se le pueden registrar cobros.</>,
            <><strong>¿Y &ldquo;enviada&rdquo;?</strong> Las facturas no tienen estado &ldquo;Enviada&rdquo; (las cotizaciones sí, porque el cliente todavía tiene que aceptarlas). Para mandársela al cliente usa <strong>Compartir</strong> (enlace sin acceso al sistema) o el PDF, siempre <strong>después de emitirla</strong>, para que reciba la versión definitiva.</>,
            <><strong>Marcar como enviada al cliente</strong>: después de mandarla, pulsa este botón en el detalle de la factura. Queda anotado <em>&ldquo;Enviada al cliente el 27 sept 2026, 12:49 p. m. por (tu nombre)&rdquo;</em> y en la lista aparece un sobre verde junto al número. Es solo una marca de control para la gestión de cobro (saber si el cliente ya la recibió): <strong>no cambia el estado</strong> de la factura, que sigue Emitida, Pago parcial, Pagada o Vencida según sus cobros. Solo aparece en facturas ya emitidas (no en borradores ni canceladas). Si la marcaste por error, usa <strong>Quitar marca de enviada</strong>.</>,
            <><strong>Datos bancarios para el pago</strong>: en el detalle de la factura, la tarjeta <em>Datos bancarios para el pago</em> dice qué cuentas salen abajo en el PDF (recuadro <strong>DATOS BANCARIOS PARA EL PAGO</strong>: banco, número y tipo de cuenta, moneda, titular y RNC) para que el cliente sepa dónde pagar. Al crear la factura se ponen <strong>solas</strong> las cuentas marcadas para facturas en la <strong>moneda de la factura</strong> (factura en USD → la cuenta en dólares). Puedes marcar otras o quitarlas y pulsar <strong>Guardar cuentas</strong>; <em>Usar la sugerida</em> vuelve a la de la misma moneda. Si marcas una cuenta en otra moneda sale un aviso. Se puede cambiar mientras la factura no esté pagada ni cancelada. La factura guarda una <strong>copia</strong> de los datos: si después cambias el número o el titular en Bancos, pulsa <strong>Actualizar datos</strong> en la factura. Las tarjetas de crédito nunca salen. Solo es información para el cliente: no cambia montos, impuestos ni cobros.</>,
            <><strong>Cómo está organizado el detalle</strong>: arriba el número, el estado y el <em>Avance de la factura</em> (Borrador → Emitida → Pago parcial → Pagada): cada paso tiene su ⓘ, una línea corta (ej. «Oficial · por cobrar») y, <strong>al pasar el mouse</strong>, qué significa y qué se puede hacer en él; los pasos 3 y 4 cambian solos al registrar cobros. Debajo, una franja <strong>Siguiente paso</strong> que dice qué hacer ahora (ej. &ldquo;revisa las líneas y pulsa Emitir factura&rdquo;, &ldquo;envíasela al cliente&rdquo;, &ldquo;registra los cobros… Falta US$3,720&rdquo;; en rojo si está vencida). Debajo, en una sola franja, <strong>Subtotal, Comisión, Descuento, Impuesto, Total, Pagado y Balance</strong> con la barra de lo cobrado. A la izquierda lo de trabajo: en Borrador primero las <strong>líneas</strong>; ya emitida, primero los <strong>cobros</strong> (con Registrar cobro) y después las líneas. A la derecha, tarjetas que se abren y cierran con la flecha: <em>Datos bancarios</em>, <em>NCF / Vencimiento</em> (solo en Borrador) y <em>Gestión de cobro</em>; cerradas muestran un resumen (ej. &ldquo;Cobrada en: Promerica USD&rdquo;, &ldquo;Sin responsable · 0 gestiones&rdquo;).</>,
            <><strong>Factura pagada</strong>: la tarjeta se llama <em>Datos bancarios</em> y dice <strong>Cobrada en</strong> la(s) cuenta(s) donde entraron los cobros; en la ⓘ están las cuentas que salieron en el PDF.</>,
            <><strong>El PDF de la factura no cambia al cobrarla</strong>: sale siempre igual al que se entregó al cliente (número, NCF, líneas, ITBIS y total), sin estado de pago, pagado ni balance. Lo que se ha cobrado se ve en el sistema y en el <strong>recibo de cada cobro</strong>. Solo un borrador o una factura cancelada llevan la marca &ldquo;no válida como factura&rdquo;.</>,
            "El balance pendiente baja automáticamente a medida que se registran cobros contra esa factura.",
            "Una factura vencida es la que pasó su fecha de vencimiento sin liquidarse — aparece en el Dashboard y en el reporte de Vencimientos.",
            "Se puede compartir un enlace de la factura sin dar acceso al sistema completo (botón de compartir en el detalle).",
            "El listado resume lo que hay por cobrar, lo vencido, lo que vence en 7 días y los borradores, y marca cada factura con su situación (Vence en 3 días / Vencida hace 2 días).",
            <><strong>Vencida</strong> se calcula sola por la fecha: una factura Emitida o con Pago parcial, con balance pendiente y fecha de vencimiento ya pasada, aparece como <strong>Vencida</strong> (etiqueta roja) en la lista, el filtro, el detalle, la ficha del cliente y el reporte de Cuentas por cobrar. Sigue aceptando pagos; al pagarla completa pasa a Pagada. Los borradores no cuentan como vencidos.</>,
            <>En el detalle, los pasos <em>Borrador → Emitida → Pago parcial → Pagada</em> muestran el avance (cada paso completado queda en verde con ✓, el paso en curso en azul y en rojo si está vencida; al terminar de pagar, <em>Pagada</em> también queda en verde). En la columna derecha están el resumen con la barra de lo pagado, NCF/vencimiento (en borrador) y la <strong>Gestión de cobro</strong> con su historial.</>,
          ]}
        />
        <div className="mt-3 rounded-[var(--radius-md)] border border-brand-border p-3">
          <p className="text-sm font-semibold text-brand-text">Facturar en el Facturador Gratuito de la DGII — paso a paso</p>
          <p className="mt-1 text-sm text-brand-text">
            Solo para las facturas <strong>electrónicas (e-CF)</strong>. La factura normal (NCF) queda igual. Los cobros, las
            retenciones, el ITBIS y los reportes funcionan <strong>igual</strong> en las dos: lo nuevo solo te ayuda a pasar la
            factura al Facturador de la DGII sin equivocarte.
          </p>
          <Bullets
            items={[
              <><strong>1 · Al crearla</strong>: en <em>Nueva factura</em> elige <em>Electrónica</em> y llena <em>Tipo de e-CF</em> (casi siempre 31 Crédito fiscal; 32 Consumo para personas sin RNC), <em>Tipo de pago</em> (Contado, Crédito o Gratuito), <em>Tipo de ingreso</em> (casi siempre 01 Operaciones) y, si quieres, <em>Comentarios</em> (ej. «PROY-0026 · Evento corporativo»). Cada campo tiene su ⓘ.</>,
              <><strong>2 · Las líneas</strong>: en una factura electrónica cada línea pide además la <em>Unidad de medida</em> (Unidad, Hora, Día, Conjunto, Ración…) y si es <em>Bien o Servicio</em>. Al elegir un producto o servicio del catálogo <strong>se llenan solos</strong> con lo que dice su ficha (debajo dice «Tomado de la ficha de…»); se pueden cambiar solo para esa línea. Para que un servicio salga siempre con su unidad (ej. <em>Técnico de iluminación</em> = Hora), ponla una vez en <em>Productos y Servicios → Unidad</em>. En una línea libre revisa tú la unidad: tiene que coincidir con el precio (por hora = Hora; un evento completo = Unidad).</>,
              <><strong>3 · El cliente</strong>: en su ficha, en <em>Datos del cliente</em>, el recuadro <em>Ubicación y datos fiscales</em> (pulsa <em>Ver / cambiar</em>): País, ID extranjero (solo clientes del exterior sin RNC), Provincia y Municipio (o distrito municipal; solo clientes de RD). Son opcionales; el municipio tiene que ser de la provincia elegida. Para un cliente de otro país, Provincia y Municipio quedan en blanco en el Facturador y su ciudad, estado y país se agregan a la Dirección. Para el tipo 31 el cliente necesita su RNC o cédula.</>,
              <><strong>4 · Emite la factura aquí</strong> (queda fija) y en la tarjeta <em>Factura electrónica (e-CF)</em> pulsa <strong>Datos para el Facturador DGII</strong>: sale todo en el mismo orden y número de casilla del Facturador (1 a 39), con un botón <em>Copiar</em> en cada dato, las líneas listas, los totales y una lista de revisión (✓ o ⚠).</>,
              <><strong>5 · En el Facturador</strong>: copia los datos en orden, revisa que el <strong>Monto total (39)</strong> sea igual al de la factura, genera, firma y guarda el PDF/XML.</>,
              <><strong>6 · Anota el e-CF</strong>: vuelve a la factura y en la misma tarjeta llena <em>e-NCF</em> (ej. E310000000371), <em>Código de seguridad</em> y <em>Fecha y hora de firma</em> → <strong>Anotar datos del e-CF</strong>. <strong>Se anota una sola vez</strong>. Si se escribió mal aquí (ej. un número cambiado) pero el e-CF de la DGII está bien, <strong>Administración</strong> lo arregla con <em>Corregir datos del e-CF</em> (con motivo; queda en la Auditoría). Los demás lo ven en gris. Si el error es de la factura en la DGII (montos, cliente, líneas), se corrige allá con una <strong>nota de crédito (34)</strong>.</>,
              <><strong>7 · Adjunta el e-CF de la DGII</strong>: en la misma tarjeta, <em>Adjuntar e-CF de la DGII</em> con el <strong>PDF y el XML</strong> que generó el Facturador (el XML tiene que tener el mismo e-NCF). La tarjeta pasa a verde «e-CF de la DGII adjunto». Estos archivos <strong>no se pueden borrar</strong> (son la evidencia fiscal): si subiste uno equivocado, sube el correcto y vale el más reciente.</>,
              <><strong>8 · Al cliente se le envía el e-CF de la DGII</strong>: en una factura electrónica el botón es <strong>Compartir e-CF de la DGII</strong> (enlace de 30 días por tu dominio al PDF de la DGII, que se puede desactivar). El PDF que hace el sistema sale marcado <strong>«COPIA INTERNA — no es un comprobante fiscal»</strong> y es solo para el registro interno. <em>Por qué así:</em> el ERP es el registro (cobros, reportes, proyectos) y la DGII emite el comprobante; los dos quedan iguales con el e-NCF anotado y el e-CF adjunto. En la versión 2 esto se hará solo, conectado a la DGII.</>,
              <><strong>Errores típicos</strong>: usar 32 para una empresa con RNC (debe ser 31); poner el descuento en % en el Facturador (va en <strong>monto</strong>, ej. 5 % de 100,000 = 5,000); confundir <strong>0 % con Exento</strong> (no son lo mismo: no los cambies para cuadrar); activar la <strong>propina legal</strong> (no aplica a eventos); escribir retenciones en un tipo 31 (el Facturador las bloquea: las retenciones que te haga el cliente se registran al cobrar, como siempre); marcar «Gratuito» en una factura con monto.</>,
              <>La <strong>comisión de agencia</strong> del sistema se pasa como una línea más (servicio) con su ITBIS: ya sale así en la ventana.</>,
            ]}
          />
        </div>
      </>
    ),
  },
  {
    id: "copias-seguridad",
    label: "Copias de seguridad",
    icon: DatabaseBackup,
    tone: "blue",
    summary: "Descargar todo el sistema (datos, documentos y usuarios) en un ZIP para poder restaurarlo si un día hay un problema.",
    content: (
      <>
        <p className="text-sm text-brand-text">
          En <strong>Configuración → Copias de seguridad</strong> (solo Administración) se descarga a tu computadora <strong>todo el
          sistema en un ZIP</strong>: los datos, los documentos (PDF, fotos, e-CF de la DGII) y los usuarios. Con él se puede restaurar
          el sistema si un día hay un problema.
        </p>
        <Bullets
          items={[
            <><strong>Cómo</strong>: <em>Crear respaldo completo</em> → escribe el código de 6 dígitos de tu aplicación de verificación → elige dónde guardar (Chrome lo pregunta) → espera la barra hasta «Copia creada». No cierres la ventana mientras tanto.</>,
            <><strong>Cada cuánto</strong>: cada semana y antes de cualquier cambio grande (ej. la limpieza antes de salir a producción). Se recupera hasta la fecha de la última copia.</>,
            <><strong>Dónde guardarla</strong>: en un disco cifrado y en dos lugares. Tiene toda la información de la empresa: no la envíes por correo ni WhatsApp ni la subas a nubes personales.</>,
            <><strong>Qué no trae</strong>: contraseñas ni la verificación en dos pasos de nadie. Al restaurar, cada persona pone una contraseña nueva y vuelve a activar la verificación.</>,
            <><strong>Solo la base de datos</strong>: más rápida, sin documentos. Úsala solo si te piden algo puntual; la recomendada es la completa.</>,
            <><strong>Restaurar</strong>: no hay botón; se hace con las instrucciones que van dentro del ZIP (<em>LEEME-RESTAURAR.txt</em>), idealmente con ayuda técnica y primero en un proyecto aparte.</>,
            <><strong>Registro</strong>: la pantalla muestra las últimas 10 copias (quién, cuándo, tamaño, si salió bien) y cada una queda en la Auditoría. El archivo no se guarda en el sistema.</>,
          ]}
        />
      </>
    ),
  },
  {
    id: "preparar-go-live",
    label: "Preparar Go-Live (limpieza)",
    icon: Eraser,
    tone: "amber",
    summary: "Borrar los datos de prueba antes de empezar a usar el sistema con los datos reales, y declarar el Go-Live.",
    content: (
      <>
        <p className="text-sm text-brand-text">
          En <strong>Configuración → Preparar Go-Live</strong> (solo Administración, y solo hasta declarar el Go-Live) se borra
          <strong> todo lo que se creó en las pruebas</strong> para arrancar limpio. Se hace en la Fase 5 del plan: después de publicar
          el sistema y de que el contador confirme las reglas fiscales.
        </p>
        <Bullets
          items={[
            <><strong>Qué se borra</strong>: facturas, cotizaciones, proyectos, gastos (con sus retenciones y cartas CR), cobros, pagos, anticipos, movimientos de banco y transferencias, solicitudes de corrección, acuses, encuestas enviadas, tareas, avisos, tasas de cambio, <strong>clientes</strong>, <strong>proveedores</strong>, las <strong>cuentas de banco de prueba</strong>, los documentos y archivos de todo eso, y la auditoría de las pruebas (queda guardada en el respaldo).</>,
            <><strong>Qué se conserva</strong>: la empresa y su logo, usuarios, roles y permisos, impuestos, reglas fiscales, condiciones de pago, monedas, categorías, tipos de servicio, productos y servicios, catálogo de bancos, el Directorio que no es «Proveedor» (con sus zonas y etiquetas), los <strong>Activos</strong> (menos los anulados), la encuesta, los mensajes, los recordatorios y la carta de retención.</>,
            <><strong>Antes</strong>: un <strong>respaldo completo</strong> de las últimas 24 horas (Configuración → Copias de seguridad), guardado en dos lugares. Es la única forma de volver atrás.</>,
            <><strong>Paso 1 · Vista previa</strong>: con tu código de 6 dígitos. No borra nada: muestra cuánto se borra (con los nombres de clientes, proveedores, cuentas y activos) y cuánto se conserva. Vale 30 minutos.</>,
            <><strong>Paso 2 · Borrar</strong>: escribe el nombre de la empresa. Se borra todo de una vez (si algo falla, no se borra nada) y después los archivos. La numeración vuelve a empezar en 0001 (FAC, PROY, ACU, ANT, CR); las cotizaciones siguen desde el número puesto en Datos de la empresa → «Próxima cotización desde el número» (por ejemplo, COT-0135). Si los datos cambiaron desde la vista previa, pide hacerla otra vez.</>,
            <><strong>Paso 3 · Comprobar</strong>: revisa solo que todo quedó en cero, que no quedó nada suelto, que la configuración no cambió, que se borraron los archivos y que la auditoría empieza con el registro de la limpieza. Si quedaron archivos, <em>Reintentar archivos</em>.</>,
            <><strong>Paso 4 · Declarar Go-Live</strong>: el día del arranque, cuando ya cargaste las cuentas con su saldo inicial real, los clientes y los proveedores. Pide el código y el nombre de la empresa. <strong>Bloquea la limpieza para siempre</strong> y la pestaña desaparece: desde entonces los errores se corrigen con <em>Anular</em> o <em>Corregir</em>, nunca borrando.</>,
            <><strong>¿Se puede repetir?</strong> Sí, mientras no declares el Go-Live (por ejemplo, si una carga de datos salió mal), siempre con un respaldo nuevo.</>,
          ]}
        />
      </>
    ),
  },
  {
    id: "cobros-pagos",
    label: "Cobros y pagos",
    icon: Wallet,
    tone: "green",
    summary: "El dinero que entra de clientes (cobros y anticipos) y el que sale a proveedores.",
    content: (
      <>
        <p className="text-sm text-brand-text">
          Un <strong>cobro</strong> es el dinero que un cliente paga contra
          una o varias facturas. Un <strong>pago a proveedor</strong> es lo
          contrario: lo que Mindfreak Events le paga a un proveedor por un
          gasto ya registrado. Ambos actualizan automáticamente el balance de
          la factura o el gasto correspondiente y quedan reflejados en
          Bancos.
        </p>
        <Bullets
          items={[
            "Cada cobro o pago se registra en la moneda en la que ocurrió, con su tasa de cambio congelada si es distinta a la moneda base de la empresa.",
            <><strong>Anticipos de clientes: ¿anticipo o cobro?</strong> La regla es sencilla: <strong>anticipo = dinero que llega ANTES de que exista la factura</strong> (ej. el 50 % para separar la fecha). Si la factura ya existe, lo que pague el cliente es un <strong>cobro</strong> normal (pago parcial) con <em>Registrar cobro</em>. El anticipo tiene su propio documento: <strong>RECIBO DE ANTICIPO</strong> con numeración <strong>ANT-0001</strong> (los cobros de facturas siguen siendo <em>RECIBO DE COBRO</em> REC-…). No es factura ni comprobante fiscal y no lleva impuestos.</>,
            <><strong>Registrar un anticipo</strong>: desde el proyecto (pestaña <em>Ventas y cobros</em> → bloque <em>Anticipos</em>), desde una <strong>cotización aprobada</strong> o desde <em>Cobros y pagos → Anticipos de clientes</em>. Pasos: <strong>1</strong> de quién es y para qué (un proyecto, una cotización aprobada o <em>Sin cotización ni proyecto</em> = solo el cliente) · <strong>2</strong> cuánto y cuándo (si la condición de pago de la cotización tiene un % de anticipo menor que 100, como «50% anticipo / 50% al finalizar», un enlace te lo llena; Contado y Crédito dicen 100 % porque se paga todo de una vez contra la factura, así que no sale; debajo dice cuánto resta por pagar de lo cotizado) · <strong>3</strong> cuenta donde entró el dinero (si es de otra moneda, sale el recuadro de moneda diferente) · <strong>4</strong> nota. Un proyecto o cotización <strong>ya pagado completo</strong> sale en gris con «Ya está pagado completo: no admite más anticipo»; si solo queda «Sin cotización ni proyecto», se marca sola. El recuadro azul <em>Qué va a pasar</em> lo explica antes de guardar. Al registrar se abre el anticipo con el botón <strong>Descargar recibo de anticipo</strong>.</>,
            <><strong>Ejemplo</strong>: cotización de una boda por RD$118,000 (RD$100,000 + ITBIS). El cliente adelanta RD$50,000 → recibo ANT-0001 «Recibido RD$50,000 · Total cotizado RD$118,000 · Resta RD$68,000»; el dinero entra al banco con la categoría <em>Anticipo de cliente</em>. Luego adelanta RD$30,000 → ANT-0002 «Recibidos hasta hoy RD$80,000 · Resta RD$38,000». Después del evento se emite <strong>una sola factura</strong> de RD$118,000. En la factura sale el recuadro <em>Este proyecto tiene RD$80,000 en anticipos sin aplicar</em> → <strong>Aplicar anticipos</strong> → la factura queda con balance RD$38,000 (el banco no se mueve: ese dinero ya entró). El resto se cobra con <em>Registrar cobro</em>; si el cliente retiene ITBIS o ISR, se anota ahí, en la factura final.</>,
            <><strong>Pasar aquí</strong>: si el cliente tiene un anticipo «solo del cliente» y luego se aprueba su cotización para ese evento, en la cotización (bloque <em>Anticipos</em>) sale el aviso «Este cliente tiene RD$X a su favor sin ligar a ningún evento» con el botón <strong>Pasar aquí</strong> (pide un motivo; no mueve dinero). Lo hacen Administración o Finanzas. No es obligatorio: un anticipo «solo del cliente» igual se ofrece en cualquier factura suya.</>,
            <><strong>En la ficha del cliente</strong>: en la pestaña <em>Facturas</em>, la columna <strong>Viene de</strong> dice de qué cotización o proyecto salió cada factura; en <em>Cotizaciones</em>, la columna <strong>Se convirtió en</strong> dice su proyecto y sus facturas («Sin facturar» si está aprobada sin factura). Además, la tarjeta <strong>Saldo a favor</strong> dice cuánto dinero adelantado tiene el cliente sin descontar todavía (incluye los anticipos «solo del cliente», que no salen en ningún proyecto). La pestaña <strong>Anticipos</strong> lista todos los suyos (lo último primero), con el botón <em>Registrar anticipo</em> que ya trae al cliente elegido.</>,
            <><strong>El anticipo no es venta</strong> hasta que se aplica a la factura: la ganancia del proyecto no cambia. En el proyecto, la tarjeta <em>Cobrado</em> muestra <strong>todo el dinero que el cliente ya entregó</strong> (anticipos + cobros de facturas) y debajo el detalle: «Anticipos RD$… (esperando la factura)» y lo que falta por cobrar (antes de facturar dice «Por cobrar: se sabe al facturar»). El dinero sí se ve en Bancos y en el flujo de efectivo.</>,
            <><strong>Moneda</strong>: el anticipo va en la moneda de la cotización y solo se aplica a facturas en esa misma moneda. Si el dinero entró a una cuenta en otra moneda, se anota cuánto entró realmente (como en los cobros). Un anticipo <em>solo del cliente</em> se aplica a cualquier factura suya en la misma moneda.</>,
            <><strong>Aplicar en la factura</strong>: el recuadro trae marcados los anticipos (del más viejo al más nuevo) con el monto sugerido hasta cubrir el balance; puedes desmarcar o cambiar montos. Debajo dice <em>Balance − anticipos = queda debiendo</em>. Lo aplicado sale en la factura en <strong>Anticipos aplicados</strong> y en el desglose de <em>Aplicado</em>. Si se aplicó por error, <strong>Quitar</strong> (Administrador o Finanzas, con motivo): la factura vuelve a deber ese monto y el anticipo queda disponible. Si se cancela la factura, lo aplicado vuelve solo al anticipo.</>,
            <><strong>Si el evento se cancela</strong> (en el anticipo, Administrador o Finanzas): <strong>Devolver al cliente</strong> (todo o una parte; sale de la cuenta que elijas con la categoría <em>Devolución a cliente</em>; pide motivo) o <strong>Pasar a otro proyecto o cotización</strong> del mismo cliente (no mueve dinero; solo si no se ha aplicado nada). La penalidad (quedarse con el anticipo) se verá en la versión 2 con el contador.</>,
            <><strong>Recibido antes del corte</strong>: para los eventos que ya estaban en curso al empezar a usar el sistema (antes del 1 de enero de 2027). Se marca en el paso 2: <strong>no</strong> se suma al banco (ya está en el saldo inicial) pero sí se descuenta de la factura final.</>,
            <><strong>Regla del banco: cada cuenta se mueve solo en su moneda.</strong> Una cuenta en dólares solo baja o sube en dólares; la factura o el gasto se quedan en su moneda. Se puede <strong>pagar un gasto</strong> y <strong>cobrar una factura</strong> con una cuenta en otra moneda (ver abajo): el sistema pide cuánto se movió realmente en el banco.</>,
            <><strong>Pago en moneda diferente</strong> (ej. un gasto de RD$97,000 pagado desde Promerica USD): al elegir la cuenta aparece el recuadro <em>Pago en moneda diferente</em>. Muestra el monto a pagar en la moneda del gasto, la <strong>tasa de referencia</strong> del día (la de Configuración → Monedas y tasas; se puede cambiar y queda marcada como manual) y el <strong>débito estimado</strong> (US$1,649.66). Tú escribes <strong>cuánto debitó realmente el banco</strong> (US$1,650) y, si hubo, la <strong>comisión</strong> (US$5). El sistema calcula la <strong>tasa efectiva</strong> (1 USD = 58.787879) y la <strong>diferencia informativa</strong> contra la referencia (RD$20; positiva = salió más de lo esperado). Resultado: el gasto baja RD$97,000; la cuenta baja US$1,650 y, aparte, US$5 de comisión en la categoría <em>Comisiones bancarias</em>. Diferencias de hasta la tolerancia (RD$1.00) se guardan como <strong>redondeo</strong>. La diferencia informativa <strong>no</strong> es una ganancia o pérdida contable. En el detalle del gasto, la columna <em>Salió del banco</em> muestra el monto en la moneda de la cuenta, la tasa efectiva y la diferencia. Lo mismo aplica al crear un gasto <strong>ya pagado</strong> con una cuenta o tarjeta en otra moneda (el cálculo usa el neto a pagar).</>,
            <><strong>Cobro en moneda diferente</strong> (ej. una factura de US$1,000 que el cliente pagó en tu cuenta en pesos): al elegir la cuenta aparece el recuadro <em>Cobro en moneda diferente</em> con la tasa de referencia del día y el <strong>crédito estimado</strong> (RD$58,800 a 58.80). Tú escribes <strong>cuánto entró realmente al banco</strong> (RD$58,500) y, si el banco cobró algo por recibirlo, la <strong>comisión del banco</strong>. Resultado: la factura baja US$1,000 (queda Pagada); la cuenta sube RD$58,500 y, aparte, baja la comisión en <em>Comisiones bancarias</em>. Tasa efectiva 1 USD = 58.50; diferencia informativa RD$300 (positiva = entró menos de lo esperado; negativa = entró más). Igual que en los pagos, no es ganancia ni pérdida contable y lo que esté dentro de la tolerancia se guarda como redondeo. En el detalle de la factura, la columna <em>Entró al banco</em> muestra el monto en la moneda de la cuenta, la comisión, la tasa efectiva y la diferencia. El cobro debe ser del mismo cliente de la factura y no puede ir a una tarjeta de crédito.</>,
            <><strong>Si falta la tasa o el monto del banco</strong>: al guardar sale una ventana roja <em>Falta un dato</em> y el campo vacío queda marcado en rojo (tasa de referencia, monto que debitó o entró en el banco, tasa del documento o monto recibido en una transferencia entre monedas). Si la tasa estaba vacía, al cerrar la ventana vuelve a aparecer sola: la de la fecha del pago o, si esa fecha no tiene, la <strong>tasa del día</strong> (con el aviso <em>revísala</em>). Pasa con cada error, aunque la hayas borrado antes. También puedes pulsar <strong>↻ Usar tasa del día</strong> al lado de la tasa cuando está vacía o cambiada a mano (en pagos, cobros y transferencias entre monedas).</>,
            <><strong>Aviso amarillo de tratamiento fiscal</strong> en <em>Registrar pago</em>: dice qué pasa en cada caso. <em>Faltan datos</em>: muestra lo que falta y el enlace a la ficha del proveedor (completar y pulsar Recalcular). <em>Sin regla</em>: ninguna regla aplica, revisarlo con el contador. <em>Por revisar</em>: los datos están completos y es la regla la que pide revisión; no hace falta recalcular. En los tres casos, si pagas sin resolverlo se paga el total, sin retenciones.</>,
            <><strong>Pantalla del gasto</strong>: cada tarjeta (Total, Pagado, Por pagar, Cómo se pagó) y cada bloque tienen su ⓘ. <em>Registrar pago</em> sale siempre: si el gasto <strong>no tiene proveedor</strong>, aparece desactivado con el aviso «Falta el proveedor» y el botón <em>Asignar proveedor</em>, que abre <em>Editar gasto</em> (que viene cerrado para que la página no baje tanto). Los <strong>incentivos por proyecto</strong> son la excepción: se pagan sin proveedor (el recibo dice a quién se le pagó).</>,
            <><strong>Cómo está ordenado Registrar pago</strong>: <strong>1 Datos del pago</strong> (fecha, monto y método) · <strong>2 Cuenta de donde sale el dinero</strong> (o <em>Tarjeta con que se paga</em>; aquí aparecen la referencia, el recuadro de moneda diferente y lo disponible) · <strong>3 Proveedor (opcional)</strong>, con <em>Cancelar</em> y <em>Registrar pago</em> abajo a la derecha. <em>Registrar cobro</em> en una factura sigue el mismo orden: Datos del cobro · Cuenta donde entra el dinero · Clasificación.</>,
            <><strong>Cancelar</strong>: en <em>Registrar pago</em> (gasto) y <em>Registrar cobro</em> (factura), el botón <strong>Cancelar</strong> pregunta <em>¿Cancelar este cobro/pago?</em>: <em>Seguir aquí</em> deja todo como está; <em>Sí, volver a Facturas</em> (o <em>a Gastos</em>) descarta lo escrito sin guardar nada y te lleva a la lista.</>,
            <><strong>Pagar después con tarjeta</strong>: un gasto pendiente también se puede pagar más tarde con una <strong>tarjeta de crédito</strong>. En <em>Registrar pago</em> elige el método <em>Tarjeta</em>: la lista muestra <strong>solo tus tarjetas</strong> (con cualquier otro método, solo las cuentas de banco). Debajo de la lista, el filtro <strong>Ver moneda</strong> (DOP · USD · Todas) arranca en la moneda del gasto para no elegir por error una cuenta en otra moneda. El pago sube la deuda de la tarjeta (si no alcanza el crédito disponible, sale <em>Crédito insuficiente</em> y no se registra). Si la tarjeta está en otra moneda, aparece el recuadro de moneda diferente. La tarjeta <em>Cómo se pagó</em> muestra el método y la cuenta de los pagos reales.</>,
            <><strong>Configuración → Monedas y tasas</strong>: monedas que usa la empresa (DOP y USD activas; se pueden agregar otras como EUR), la <strong>tasa de referencia</strong> de cada día (siempre &ldquo;1 USD = 58.80 DOP&rdquo;), de dónde sale (Banco Central/DGII, banco, manual u otra) y la <strong>tolerancia de redondeo</strong>. Cada operación guarda su propia tasa: cambiar o borrar una tasa no modifica lo ya registrado. La moneda funcional (la de los reportes) se elige en Organización y ya no se puede cambiar cuando hay documentos. Si eliges <em>Otra fuente</em>, escribe su nombre (ej. Infodolar). <strong>Borrar</strong> una moneda solo se puede si nunca se usó (sin cuentas, documentos ni movimientos); si ya se usó, el sistema te lo explica y la puedes <strong>desactivar</strong>. Al crear una <strong>cotización, factura o gasto</strong>, la moneda viene en pesos (la de la empresa); si eliges otra, la <strong>tasa se llena sola</strong> con la tasa del día y la puedes cambiar.</>,
            "No se puede cobrar o pagar más del balance pendiente.",
            <>La pantalla Cobros y pagos resume lo cobrado y pagado en el mes, el neto del mes y lo cobrado en el año, con tres pestañas: <strong>Cobros de clientes</strong>, <strong>Pagos a proveedores</strong> y <strong>Anticipos de clientes</strong> (con el total sin aplicar y el botón <em>Registrar anticipo</em>; por defecto muestra solo los que tienen saldo, con un enlace para ver también los ya usados).</>,
            <><strong>Columnas de Cobros de clientes</strong>: <em>Recibido</em> es el dinero que pagó el cliente, en la moneda de la factura (US$ si la factura es en dólares). Si en ese cobro solo se aplicó una retención (recibido 0) sale la etiqueta <strong>Solo retención</strong>. Cada encabezado tiene un ⓘ que lo explica. La columna <strong>Retenciones</strong> muestra <em>+ RD$…</em> (o US$) cuando el cliente retuvo ITBIS o ISR: rebaja la factura pero no entra al banco. El detalle de cada retención y su certificado está en la factura.</>,
            "Cada cobro o pago genera su movimiento en Bancos con la categoría asignada automáticamente (ver Bancos).",
            <><strong>Retenciones del cliente</strong>: si el cliente te retiene ITBIS o ISR y te paga el neto, en <em>Registrar cobro</em> marca <strong>¿El cliente realizó retenciones? Sí</strong> y agrega una fila por retención (tipo, monto y, si lo tienes, el número de certificado). El campo de arriba pasa a llamarse <strong>Recibido en banco</strong> y se ajusta solo: saldo − retenciones. El resumen muestra <em>Recibido + Retenciones = Total aplicado → saldo después</em>. Ejemplo: factura RD$118,000, el cliente retiene ITBIS RD$5,400 y deposita RD$112,600 → la factura queda <strong>Pagada</strong> y el banco sube solo RD$112,600 (la retención no entra al banco: el cliente la paga a la DGII). Funciona igual si el dinero entra en otra moneda (el bloque <em>Cobro en moneda diferente</em> usa solo el dinero; la retención no entra en la tasa).</>,
            <><strong>Factura en dólares con retención</strong>: el certificado de la DGII viene en pesos. En la fila escribe <strong>Monto del certificado (RD$)</strong> y el sistema lo convierte con la tasa de la factura (ej. RD$3,186 ÷ 59 = US$54); puedes corregir los US$ a mano. Se guardan los dos montos: US$ para el saldo de la factura y RD$ para el contador.</>,
            <><strong>Certificado después</strong>: si el cliente pagó el neto y el certificado llega luego, registra un cobro con <strong>Recibido en banco 0</strong> y la retención: no pide cuenta, no mueve el banco y deja la factura saldada (el recibo sale como <em>Constancia de retención aplicada</em>). En la lista de cobros de la factura, una retención sin certificado muestra <em>Sin certificado</em> con <strong>Agregar certificado</strong> (número, monto en RD$ si la factura es en otra moneda y el PDF o foto, que queda en los documentos de la factura).</>,
            <><strong>¿Para qué sirve anular una retención?</strong> Para corregir una retención que se registró mal sin borrar la historia. Casos: (1) <strong>monto equivocado</strong> (pusiste 349.38 y el certificado dice 300): anulas y registras la correcta con un cobro de recibido 0; (2) <strong>el cliente no retuvo</strong> al final y te va a pagar esa parte en dinero: anulas y la factura vuelve a tener ese saldo para registrar el cobro cuando pague; (3) <strong>tipo equivocado</strong> (era ISR y pusiste ITBIS) o se cargó <strong>en la factura equivocada</strong>. Como los cobros no se borran ni se editan (para que los números siempre cuadren con el banco y la DGII), la corrección queda a la vista: tachada, con quién, cuándo y por qué.</>,
            <><strong>Anular una retención</strong> (permiso <em>Anular retenciones</em>, Administrador y Finanzas): botón <strong>Anular</strong> en la retención, con motivo obligatorio (mínimo 10 letras). No se borra: queda tachada con quién, cuándo y por qué, y en Auditoría. La factura vuelve a tener ese saldo por cobrar; el banco no cambia. Para corregir un monto: anula y registra la correcta con un cobro de recibido 0.</>,
            <><strong>&ldquo;Aplicado&rdquo; en vez de &ldquo;Pagado&rdquo;</strong>: en la pantalla de la factura lo que rebajó el saldo se llama <strong>Aplicado</strong> = dinero recibido + retenciones; si hubo retenciones se ve el desglose (<em>Recibido … · Retenciones …</em>). El estado sigue siendo <em>Pagada</em>. El Dashboard, la rentabilidad y los reportes de cobros siguen contando solo el dinero recibido.</>,
            <><strong>Saldo de la cuenta al cobrar</strong>: al elegir la cuenta donde entra el dinero sale un recuadro informativo: <em>&ldquo;Saldo actual de la cuenta: RD$12,500.00 → con este cobro quedará en RD$13,416.00&rdquo;</em>. Como el dinero entra, no hay nada que validar (al pagar un gasto, en cambio, avisa si no alcanza). Si la cuenta es de otra moneda, el &ldquo;quedará en&rdquo; sale cuando escribes abajo <em>¿Cuánto acreditó realmente el banco?</em>: saldo actual + lo acreditado − la comisión (si la pones). Eso es lo que sube la cuenta al registrar el cobro.</>,
            <><strong>Categoría del cobro</strong>: al registrar un cobro en una factura, el campo <strong>Categoría</strong> viene con &ldquo;Cobro de factura&rdquo;. Déjalo así para un cobro normal, o elige otra si ese dinero se debe clasificar distinto (ej. Servicios, Reembolso). «Anticipo de cliente» ya no aparece aquí: un anticipo se registra aparte, con su recibo ANT (ver <strong>Anticipos de clientes</strong>). La categoría solo afecta cómo se ve el ingreso en Bancos y en el reporte de Ingresos y egresos por categoría; el monto, el balance y el estado de la factura se calculan igual. Si después quieres cambiarla, hazlo desde Bancos con el selector de la fila.</>,
            <><strong>Pagos a proveedores</strong>: no tienen campo de categoría porque toman la <strong>categoría del gasto</strong>. Elígela en el gasto antes de pagar (o cámbiala luego en Bancos).</>,
            <><strong>Anticipo a un proveedor (pagarle por partes)</strong>: al abrir <em>Nuevo gasto</em> sale arriba un consejo azul con estos pasos (se oculta con «Entendido, no mostrar de nuevo» y se vuelve a ver con «Ver consejo»). Si le adelantas dinero a un proveedor antes de que termine o te dé su factura, registra el <strong>gasto por el total acordado</strong> (con su ITBIS) y déjalo en «Aún no» (pendiente). Después, en el gasto, usa <em>Registrar pago</em> solo por lo que le adelantas: el gasto queda en <strong>Pago parcial</strong> y el recuadro azul dice cuánto falta. Cuando le pagues el resto, registras otro pago y queda <strong>Pagado</strong>. Su factura (NCF) la adjuntas en <em>Recibos y comprobantes</em> cuando llegue. Si el gasto tiene retenciones, se calcularon sobre el total y cada pago va contra el neto. Ejemplo: sonido por RD$100,000 + ITBIS, adelanto RD$40,000 → gasto de RD$118,000, pago de RD$40,000, falta RD$78,000. Los anticipos a proveedores con su propio documento quedan para la versión 2.</>,
            <><strong>Pago a proveedor con retenciones</strong>: se paga el <strong>neto</strong> (factura − ISR − ITBIS retenidos), no el total. El formulario lo explica paso a paso; ver <strong>Retenciones al pagar a un proveedor</strong>.</>,
          ]}
        />
      </>
    ),
  },
  {
    id: "directorio",
    label: "Directorio de Recursos y Aliados",
    icon: BookUser,
    tone: "violet",
    summary: "Talentos, lugares y aliados con los que podemos trabajar, antes de que sean proveedores.",
    content: (
      <>
        <p className="text-sm text-brand-text">
          El <strong>Directorio</strong> guarda a quienes <strong>todavía no son proveedores</strong>: un mago que vimos en
          otra boda, un salón que nos recomendaron, una banda que nos escribió. Es el <strong>mismo registro</strong> de
          Proveedores: cuando le pagas por primera vez se convierte en Proveedor, sin duplicarlo.
        </p>
        <p className="text-sm font-medium text-brand-text">El camino, en 4 pasos</p>
        <ol className="flex list-decimal flex-col gap-1.5 pl-5 text-sm text-brand-text">
          <li><strong>Prospecto</strong>: lo agregas con <em>Directorio → Nuevo en el directorio</em> (solo el nombre es obligatorio), o muchos a la vez con <em>Proveedores → Importar desde Excel</em> poniendo «Prospecto» en la columna <em>Estado en el Directorio</em>.</li>
          <li><strong>Evaluado</strong>: en su ficha (pestaña <em>Directorio</em>) le subes fotos, pones precio de referencia, calificación de 1 a 5 ★, etiquetas, zona, enlaces y notas.</li>
          <li><strong>Aprobado</strong>: nos sirve; lo tenemos a mano cuando haga falta.</li>
          <li><strong>Proveedor</strong>: con <em>Convertir en proveedor</em>, o solo al registrarle un gasto (en el gasto sale en el grupo «Del directorio»). Antes de pagarle, completa su RNC/cédula y tipo fiscal.</li>
        </ol>
        <Bullets
          items={[
            <><strong>Tarjetas o lista</strong>: en <em>Directorio</em> se ven como tarjetas pequeñas (foto, nombre, estado, estrellas y zona; pasa el mouse para ver categoría, precio y etiquetas), 12 por página (dos filas, cabe en una pantalla). Con el botón <em>Tarjetas / Lista</em> cambias a una tabla compacta de 10 en 10 (como las demás listas) para comparar; la vista que elijas se recuerda. Hay pestañas por estado y filtros por categoría, zona, etiqueta y calificación; el botón <em>Limpiar filtros</em> (al lado de los filtros) los quita todos de una vez.</>,
            <><strong>Fotos</strong>: en la pestaña Directorio de la ficha, recuadro <em>Elegir fotos o arrastrarlas aquí</em>: puedes subir varias a la vez (JPG, PNG o WEBP, hasta 15 MB cada una). Sube fotos de <strong>su trabajo</strong>: montajes, eventos donde lo vimos, su equipo, su local o su menú. La que dice <em>Portada</em> sale en la tarjeta; para cambiarla pasa el mouse sobre otra y pulsa <em>Usar de portada</em>.</>,
            <><strong>Precio de referencia</strong>: a la izquierda eliges la moneda, <strong>RD$</strong> (pesos) o <strong>US$</strong> (dólares), y a la derecha escribes el precio. Al salir del campo los números se ponen con comas, punto y la moneda (ej. 15000 → RD$15,000.00; con US$ → US$15,000.00; «desde 15000 por show» → «desde RD$15,000.00 por show»). Es solo una referencia: no crea gastos ni cambia saldos; la moneda de cada gasto se sigue eligiendo en el gasto.</>,
            <><strong>Enlaces</strong> (página web, Instagram, video y mapa): están plegados en el bloque <em>Enlaces</em>; ábrelo para escribirlos. Deben ser direcciones web reales (ej. youtube.com/watch?v=…); si escribes algo que no lo es (ej. «hola mundo»), el campo se pone en rojo y sale una ventana explicando cómo escribirlo.</>,
            <><strong>Avance en verde</strong>: verde = paso cumplido; azul = donde está ahora. Cuando llega a <em>Proveedor</em>, los 4 pasos quedan en verde.</>,
            <><strong>Historial protegido</strong>: si ya tiene gastos o pagos, los pasos Prospecto, Evaluado y Aprobado muestran un <strong>candado</strong> y debajo lo explica: no vuelve a esos pasos (solo Proveedor o Inactivo). El estado no cambia reportes ni cuentas por pagar.</>,
            <><strong>Proveedores</strong> muestra solo a los que ya son Proveedor (e Inactivos). Las listas de <strong>zonas</strong> y <strong>etiquetas</strong> se cambian en <em>Configuración → Directorio</em>. Ya vienen todas las provincias del país (más Boca Chica, Las Terrenas, Cabarete / Sosúa y «Fuera del país») y etiquetas por tipo de evento (Graduaciones, Activaciones de marca, Galas y premiaciones…), por lugar (Hoteles y resorts, Gran capacidad) y por cómo trabaja (Emite factura con NCF, Montaje incluido, Último minuto…).</>,
          ]}
        />
      </>
    ),
  },
  {
    id: "activos",
    label: "Activos de la empresa",
    icon: Boxes,
    tone: "teal",
    summary: "Lo que la empresa compró para usar: mobiliario, decoración, equipos y suministros, con código, foto y quién lo tiene.",
    content: (
      <>
        <p className="text-sm text-brand-text">
          En <strong>Activos</strong> (menú Operaciones) se lleva lo que la empresa tiene: una mesa, una bocina, unos jarrones, una
          impresora. Cada uno recibe un <strong>código</strong> (ACT-0001, ACT-0002…) y guarda su foto, cantidad, responsable, ubicación,
          valor de compra y estado. Es solo para control: <strong>no cambia gastos, pagos, bancos ni reportes</strong>.
        </p>
        <p className="text-sm font-medium text-brand-text">Cómo se usa</p>
        <ol className="flex list-decimal flex-col gap-1.5 pl-5 text-sm text-brand-text">
          <li><strong>Registrarlo</strong>: si lo compraste con un gasto, abre el gasto y pulsa <em>Registrar como activo</em> (ya trae la descripción, el valor y la fecha). Si no, <em>Activos → Nuevo activo</em>. Si son varios iguales (por ejemplo 15 jarrones), regístralos una sola vez con su cantidad.</li>
          <li><strong>Foto</strong>: en su ficha, a la derecha, <em>Elegir fotos o arrastrarlas aquí</em>. La portada sale en la lista.</li>
          <li><strong>Mantenerlo al día</strong>: cuando cambie de manos, de lugar o se dañe, edítalo. Hay dos formas: en la lista, el <strong>lápiz ✎</strong> de su fila abre una ventana para editarlo ahí mismo; o en su ficha, el botón <em>Editar activo</em> (arriba) o <em>Editar</em> (en «Datos del activo»). Cambia lo que haga falta y pulsa <em>Guardar cambios</em>, o <em>Cancelar</em> para dejarlo como estaba. Cada cambio queda en su <strong>Historial</strong> (quién y cuándo).</li>
        </ol>
        <Bullets
          items={[
            <><strong>Estados</strong>: <em>En uso</em> (se puede usar), <em>En reparación</em> (no contar con él por ahora) y <em>Dado de baja</em> (ya no se usa). Los activos no se borran: se dan de baja y quedan para el historial. En las listas no se repiten nombres aunque cambie un acento («Almacen» = «Almacén»).</>,
            <><strong>¿Se consume?</strong>: márcalo para lo que se gasta o se regala en los eventos (gorras, polos, lanyards, soportes de gafetes). No son activos fijos; se llevan para saber cuántos quedan. Hay un filtro para verlos aparte.</>,
            <><strong>Valor de compra</strong>: lo que costó en total (todas las unidades), en RD$ o US$. Si no lo sabes, se deja vacío. La tarjeta de arriba suma los pesos y los dólares por separado, sin los dados de baja.</>,
            <><strong>Cómo se compró</strong>: si se registró desde un gasto, la ficha muestra ese gasto, su total y cómo se pagó (tarjeta o banco). Al abrir el gasto desde ahí, arriba sale <em>Volver al activo</em>. El gasto no cambia.</>,
            <><strong>Dado de baja</strong>: sale un aviso gris en su ficha y ya no cuenta en las tarjetas de arriba de Activos (ni en la cantidad ni en el valor de compra).</>,
            <><strong>Me equivoqué y lo registré como activo</strong> (por ejemplo, era un servicio): en su ficha, debajo de <em>Editar activo</em>, pulsa <strong>Anular (fue un error)</strong> y escribe el motivo. Queda <em>Anulado</em>: sale de la lista y de las tarjetas, <strong>se suelta del gasto</strong> (el gasto no cambia) y ya no se edita. No se borra: queda en su historial y en la Auditoría, y se puede ver con el filtro «Anulados». Si sí lo tuvieron y ya no se usa, no lo anules: ponle <em>Dado de baja</em>.</>,
            <><strong>Responsable</strong>: escribe el nombre o elígelo de la lista (usuarios del sistema y responsables ya usados).</>,
            <><strong>Listas</strong>: los <strong>tipos</strong> (Mobiliario, Decoraciones, Equipo de evento, Suministro, Tecnología, Vestuario) y las <strong>ubicaciones</strong> se cambian en <em>Configuración → Activos</em>.</>,
            <><strong>Quién puede</strong>: todos los roles ven los activos; Administración y Gerente los registran y editan (se cambia en <em>Configuración → Roles y permisos → Activos</em>).</>,
          ]}
        />
      </>
    ),
  },
  {
    id: "anticipos",
    label: "Anticipos de clientes",
    icon: HandCoins,
    tone: "green",
    summary: "Dinero que el cliente adelanta antes de la factura (ej. el 50 % para separar la fecha).",
    content: (
      <>
        <p className="text-sm text-brand-text">
          Un <strong>anticipo</strong> es dinero que el cliente entrega <strong>antes</strong> de que exista la
          factura, casi siempre para separar la fecha del evento. Se guarda a su nombre con un recibo
          (<strong>ANT-0001</strong>, «Recibo de anticipo»), y cuando se emite la factura final se{" "}
          <strong>descuenta</strong> de lo que el cliente debe. Si la factura ya existe, lo que pague el cliente no es
          anticipo: es un <strong>cobro</strong> (se registra en la factura).
        </p>
        <p className="text-sm font-medium text-brand-text">El camino normal, en 4 pasos</p>
        <ol className="flex list-decimal flex-col gap-1.5 pl-5 text-sm text-brand-text">
          <li>
            <strong>Registrar anticipo</strong> desde el proyecto, la cotización aprobada, la ficha del cliente o{" "}
            <em>Cobros y pagos → Anticipos de clientes</em>. El dinero entra al banco.
          </li>
          <li>
            <strong>Entregar el recibo</strong> (<em>Descargar recibo de anticipo</em>): dice cuánto se recibió, el total
            cotizado y cuánto resta. No es factura ni lleva ITBIS.
          </li>
          <li>
            Cuando se <strong>emite la factura final</strong>, ábrela y pulsa <strong>Aplicar anticipos</strong>: baja lo
            que debe el cliente. El banco no se mueve (el dinero ya había entrado).
          </li>
          <li>
            El cliente paga <strong>lo que falta</strong> con <em>Registrar cobro</em>, como siempre.
          </li>
        </ol>
        <p className="text-sm text-brand-text">
          <strong>Ejemplo:</strong> boda cotizada en RD$118,000. El cliente adelanta RD$50,000 (ANT-0001) y luego
          RD$30,000 (ANT-0002). Se emite la factura por RD$118,000, se aplican los dos anticipos y queda debiendo
          RD$38,000, que paga al final.
        </p>
        <Bullets
          items={[
            <><strong>No es venta todavía</strong>: hasta que se aplica a la factura, la ganancia del proyecto no cambia. En el proyecto, la tarjeta <em>Cobrado</em> sí muestra todo el dinero recibido.</>,
            <><strong>¿Para qué evento?</strong> Se liga a un <strong>proyecto</strong>, a una <strong>cotización aprobada</strong>, o queda <strong>«solo del cliente»</strong> (a su favor) si aún no hay evento. No se puede recibir más de lo que resta por pagar de lo cotizado.</>,
            <><strong>Saldo a favor</strong>: en la ficha del cliente, la tarjeta <em>Saldo a favor</em> y la pestaña <em>Anticipos</em> muestran lo que tiene adelantado sin usar.</>,
            <><strong>Si el evento se cancela</strong>: <em>Devolver al cliente</em> (todo o una parte; sale del banco con su motivo).</>,
            <><strong>Si el evento cambia</strong>: <em>Pasar a otro proyecto o cotización</em> del mismo cliente (no mueve dinero), o desde la cotización nueva con <strong>Pasar aquí</strong>.</>,
            <><strong>Moneda</strong>: va en la moneda de la cotización y solo se descuenta de facturas en esa moneda.</>,
            <><strong>Quién puede</strong>: registrar y aplicar, quien registra cobros; devolver, pasar o quitar de una factura, solo Administración o Finanzas. Todo queda en <em>Auditoría</em>.</>,
            <>Los detalles de cada pantalla están en <strong>Cobros y pagos</strong>.</>,
          ]}
        />
      </>
    ),
  },
  {
    id: "correcciones",
    label: "Corregir o anular cobros y pagos",
    icon: ShieldCheck,
    tone: "green",
    summary: "Si algo se registró mal: se pide la corrección y otra persona la aprueba.",
    content: (
      <>
        <p className="text-sm text-brand-text">
          A veces un <strong>cobro</strong>, un <strong>pago a proveedor</strong> o un <strong>movimiento manual de
          banco</strong> se registra mal: un cero de más, la cuenta equivocada, la fecha mal o se registró dos veces.
          Para que nadie cambie el dinero solo, la corrección necesita <strong>dos personas</strong>: una la pide y otra
          de Administración o Finanzas la aprueba. <strong>Nada se borra</strong>: lo anulado queda tachado y todo queda
          en la Auditoría.
        </p>
        <p className="text-sm font-medium text-brand-text">Cómo se hace, en 3 pasos</p>
        <ol className="flex list-decimal flex-col gap-1.5 pl-5 text-sm text-brand-text">
          <li>
            En el registro que está mal pulsa <strong>Corregir</strong>: en la factura (lista de <em>Cobros</em>), en el
            gasto (lista de <em>Pagos</em>) o en <em>Bancos</em> (movimientos «Manual»). Elige <strong>«Un dato está
            mal»</strong> (escribes el dato correcto; al lado ves el de hoy) o <strong>«No debió registrarse»</strong>{" "}
            (se anula completo), escribe el <strong>motivo</strong> y pulsa <em>Enviar para aprobación</em>. El recuadro{" "}
            <em>Qué va a pasar</em> lo explica antes de enviar.
          </li>
          <li>
            A Administración y Finanzas les llega un aviso en la campanita. En <strong>Cobros y pagos → Correcciones</strong>{" "}
            ven el <strong>antes y el después</strong> y pulsan <strong>Aprobar</strong> o <strong>Rechazar</strong> (con
            una nota). <strong>Quien pidió no puede aprobar lo suyo.</strong> Mientras está pendiente, el registro dice
            «Corrección pendiente» y <strong>no cambia nada</strong>.
          </li>
          <li>
            Al aprobarse <strong>se aplica sola</strong> y quien la pidió recibe un aviso. Si fue un rechazo, recibe la
            nota de por qué.
          </li>
        </ol>
        <p className="text-sm text-brand-text">
          <strong>Ejemplo:</strong> se registró un cobro de RD$38,000 en Popular, pero el cliente pagó RD$3,800. Se pide
          «Monto correcto: 3,800». Al aprobarse: el cobro de 38,000 queda tachado como <em>Anulado</em>, en Popular sale
          un <em>Reverso</em> de 38,000, entra el cobro correcto de 3,800 y la factura vuelve a deber lo que falta.
        </p>
        <Bullets
          items={[
            <><strong>Qué pasa con el dinero</strong>: si cambias el <strong>monto</strong> o la <strong>cuenta</strong>, el registro original se anula con un <em>Reverso</em> en el banco (mismo monto, sentido contrario, fecha de hoy) y se crea uno nuevo con los datos correctos. Si cambias solo la <strong>fecha</strong>, la <strong>referencia</strong> o la <strong>descripción</strong>, se cambia en el mismo registro y el dinero no se mueve.</>,
            <><strong>Si está conciliado</strong>: primero quítale la marca de conciliado en Bancos; un movimiento conciliado no se puede corregir.</>,
            <><strong>Cobros con retenciones o en otra moneda</strong>: el monto y la cuenta no se cambian; elige «No debió registrarse» y regístralo de nuevo bien. La fecha y la referencia sí se corrigen.</>,
            <><strong>Recibos</strong>: el recibo o comprobante de un registro anulado sale con un letrero rojo <strong>ANULADO</strong> y el motivo.</>,
            <><strong>Retenciones de proveedores</strong>: no se recalculan; siguen en el gasto. Anular un pago solo hace que el gasto vuelva a deber.</>,
            <><strong>Retirar</strong>: si te equivocaste al pedir, en <em>Correcciones</em> pulsa <em>Retirar</em> mientras siga pendiente.</>,
            <><strong>Quién puede</strong>: pedir, quien registra cobros y pagos (Administración, Finanzas, Gerente); aprobar o rechazar, Administración o Finanzas, siempre otra persona. Todo queda en <em>Auditoría</em> («Pidió corrección», «Aprobó corrección», «Anuló»…).</>,
            <>Los anticipos tienen sus propias acciones (<em>Quitar</em>, <em>Devolver</em>, <em>Pasar</em>) y las transferencias entre cuentas se corrigen en una próxima versión.</>,
          ]}
        />
      </>
    ),
  },
  {
    id: "gastos",
    label: "Gastos",
    icon: CreditCard,
    tone: "green",
    summary: "De un proyecto/evento específico o de la empresa en general.",
    content: (
      <>
        <p className="text-sm text-brand-text">
          Un gasto puede estar ligado a un proveedor y a un proyecto (lo cual
          alimenta el costo real de ese proyecto), o ser un gasto general de
          la empresa sin proyecto asociado.
        </p>
        <StatusRow
          items={[
            { label: "Pendiente", status: "PENDING" },
            { label: "Parcial", status: "PARTIALLY_PAID" },
            { label: "Pagado", status: "PAID" },
            { label: "Cancelado", status: "CANCELLED" },
          ]}
        />
        <Bullets
          items={[
            "Se organizan por categoría (Configuración → Categorías). Es la misma lista que usan los movimientos de Bancos, así que al pagar un gasto su movimiento bancario hereda esa misma categoría.",
            "Al elegir el proveedor en un gasto nuevo, la categoría se sugiere sola con la categoría del proveedor.",
            <><strong>Cómo está ordenado Nuevo gasto</strong>: en 4 pasos que se <strong>pliegan</strong> — <strong>1 Qué es y a quién</strong> (descripción, proveedor, categoría, fecha y proyecto; el banco del proveedor en <em>Más datos</em>) · <strong>2 Monto</strong> (moneda, subtotal e impuesto %) · <strong>3 Impuestos y retención</strong> (tipo de servicio, comprobante, NCF y el tratamiento fiscal; aquí sale el recuadro del pago al exterior cuando aplica) · <strong>4 Pago</strong>. Se ve <strong>un paso abierto a la vez</strong>: <em>Continuar →</em> pasa al siguiente y los pasos cerrados muestran en una línea lo que llenaste, con ✓ cuando están completos (o <strong>!</strong> si falta algo para guardar). Para cambiar algo, haz clic en el paso. A la derecha (abajo en el celular) va el <strong>Resumen</strong>: total, retenciones, <em>se le paga al proveedor</em>, cómo se paga, la lista de pasos (clic para ir a uno) y el botón <strong>Crear gasto</strong>, que puedes pulsar en cualquier momento. Si falta un dato, se abre solo el paso donde está. <em>Editar gasto</em> abre con los pasos cerrados: abre solo el que quieras cambiar. El consejo de <em>pagar por partes</em> sale plegado en una línea: <em>Ver cómo</em>.</>,
            <><strong>Si sale un error al guardar</strong> (por ejemplo, falta la otra tasa de ISR), lo que escribiste se queda: corrige solo el dato que indica la ventana y vuelve a guardar.</>,
            <><strong>Gasto desde un proyecto</strong>: en el proyecto, pestaña <em>Gastos y proveedores</em>, el botón <strong>Nuevo gasto</strong> abre el formulario con ese proyecto ya elegido. Al guardar (o cancelar) vuelves al proyecto y el gasto aparece en su lista. Lo mismo desde un proveedor: el proveedor viene elegido, con su categoría sugerida, y al guardar vuelves al proveedor.</>,
            "Un gasto con proveedor se liquida registrando un pago a proveedor contra él.",
            <>Si pagas desde una cuenta sin fondos suficientes, el sistema no deja registrar el pago (ver <strong>Bancos → Reglas de cada tipo de cuenta</strong>). Si la cuenta es corriente con sobregiro autorizado, te pide confirmar.</>,
            "El listado resume lo que hay por pagar y lo gastado en el mes y el año; el detalle muestra la barra de lo pagado y sus recibos y comprobantes.",
            <><strong>Recibos en otra moneda</strong>: el recibo PDF que se envía al cliente o al proveedor muestra solo el monto en la moneda de la factura o del gasto. La cuenta usada, la tasa efectiva, la tasa del día, la comisión y la diferencia son información interna: se ven en el detalle de la factura o del gasto (columnas <em>Entró al banco</em> / <em>Salió del banco</em>) y en el reporte <em>Pagos y cobros por moneda</em>, no en el recibo.</>,
            <><strong>Tipo de servicio, comprobante y NCF</strong>: al elegir el proveedor se sugiere su tipo de servicio (puedes cambiarlo si este gasto es de otra cosa). Indica también el tipo de comprobante que te dio (B01, B02, E31…) y su NCF; el NCF debe empezar igual que el tipo elegido (ej. B01…). Con esto el sistema calcula las <strong>retenciones</strong> (ver <strong>Retenciones al pagar a un proveedor</strong>).</>,
            <>Las listas de <strong>Categoría</strong>, <strong>Proveedor</strong> y <strong>Tipo de servicio</strong> del gasto tienen <strong>buscador</strong>: haz clic y escribe parte del nombre. Con el teclado: flechas para moverte, Enter para elegir, Esc para cerrar.</>,
            <>El listado tiene el filtro <strong>Revisión fiscal</strong> (gastos a los que les falta información o regla) y <strong>Con retenciones</strong>; en la columna Total se ve lo retenido debajo del monto.</>,
          ]}
        />
      </>
    ),
  },
  {
    id: "retenciones",
    label: "Retenciones al pagar a un proveedor",
    icon: Scale,
    tone: "amber",
    summary: "Por qué a veces le pagas al proveedor menos que su factura, y cómo lo calcula el sistema.",
    content: (
      <>
        <p className="text-sm text-brand-text">
          En República Dominicana, cuando la empresa le paga a ciertos proveedores la ley la obliga a{" "}
          <strong>quedarse con una parte del pago</strong> y entregársela a la DGII a nombre del proveedor. Eso es una{" "}
          <strong>retención</strong>. No es un descuento ni dinero que se ahorra: es un impuesto del proveedor que la
          empresa paga por él. Por eso al proveedor se le paga el <strong>neto</strong>.
        </p>
        <Card className="flex flex-col gap-1 text-sm">
          <p className="font-medium text-brand-text">Ejemplo: técnico de iluminación, persona física registrada</p>
          <p className="text-brand-muted">Factura: RD$100,000 + ITBIS 18 % (RD$18,000) = <strong className="text-brand-text">RD$118,000</strong></p>
          <p className="text-brand-muted">− ISR retenido: 15 % sobre el 20 % del subtotal = RD$3,000</p>
          <p className="text-brand-muted">− ITBIS retenido: 100 % del ITBIS = RD$18,000</p>
          <p className="text-brand-text">= Le pagas al proveedor <strong>RD$97,000</strong>. Los RD$21,000 retenidos se pagan a la DGII (tu contador los declara el mes siguiente).</p>
        </Card>
        <Bullets
          items={[
            <><strong>Carta de retención al proveedor (PDF)</strong>: en el gasto con retenciones, después del primer pago, en <em>Pagos</em> sale el botón <strong>Carta de retención (PDF)</strong>. Eliges la fecha, <strong>a quién va dirigida</strong> (Director General de la DGII, que es lo usual; al proveedor; o «A quien pueda interesar») y quién firma. El sistema arma la carta con el logo de Mindfreak, número <strong>CR-0001</strong>, la tabla (fecha de factura, NCF, montos, fecha de retención = fecha del pago, ITBIS e ISR retenidos, total pagado) y el texto con los <strong>porcentajes calculados solos</strong> (ej. «retuvimos el 100 % del ITBIS facturado»). Se abre para imprimir, firmar y sellar, y queda guardada en <em>Documentos</em> del gasto. Si la vuelves a generar, mantiene su número. El nombre del Director de la DGII, el párrafo legal y quién firma por defecto se cambian en <em>Configuración → Documentos</em>.</>,
            <><strong>La carta que te da un cliente</strong> cuando él te retiene se guarda en el cobro de la factura con <em>Agregar certificado</em> (número, monto y archivo).</>,
            <><strong>Cómo lo decide el sistema</strong>: mira la <em>ficha fiscal del proveedor</em> (persona física o jurídica, registrado, informal, RST, del extranjero, si emite e-CF), el <em>tipo de servicio</em> del gasto (y su clasificación fiscal: técnico, profesional, alquiler, bienes…), el <em>comprobante</em> y la <em>fecha</em>, y busca la regla vigente en Configuración → Reglas fiscales. Nadie escribe porcentajes en el gasto.</>,
            <><strong>Al registrar el gasto</strong> aparece la tarjeta <strong>Tratamiento fiscal</strong>, que se actualiza sola mientras llenas el formulario: total de la factura, ISR retenido, ITBIS retenido y <strong>neto a pagar</strong>. Cada término tiene un <strong>ⓘ</strong>: pasa el mouse por encima para ver qué significa. En <em>¿Por qué se aplicó esto?</em> ves la regla, su base legal y el enlace a la fuente.</>,
            <><strong>Si falta información</strong> (el proveedor no tiene ficha fiscal o el tipo de servicio no está clasificado), la tarjeta lo dice y trae el enlace para completarlo. El gasto se puede guardar igual: queda con retención 0 y marcado <strong>Faltan datos</strong> o <strong>Sin regla</strong> (filtro <em>Revisión fiscal</em>). Nunca se inventa una retención.</>,
            <><strong>Recalcular</strong>: si completaste los datos después, en el detalle del gasto pulsa <strong>Recalcular</strong> (solo mientras el gasto no tenga pagos). Hazlo <strong>antes del primer pago</strong>: una vez pagado, lo retenido queda como se pagó.</>,
            <><strong>Al pagar</strong>: el formulario de pago explica &ldquo;¿Cuánto le pago al proveedor?&rdquo; con el mismo desglose y propone el <strong>neto pendiente</strong>. Puedes pagar en abonos, pero no más que el neto. Del banco sale solo el neto. El comprobante de pago (PDF) muestra las retenciones.</>,
            <><strong>Pagado al crearlo</strong>: si al registrar el gasto eliges el banco o la tarjeta, se paga en ese momento <strong>el neto</strong>. Si dejas <em>Aún no — queda pendiente de pago</em> (también con método Tarjeta), el gasto queda <strong>Pendiente</strong> y lo pagas después, completo o en partes, con la cuenta o tarjeta que quieras. El método de pago va antes de la tarjeta <em>Tratamiento fiscal</em>, que queda al final.</>,
            <><strong>Las reglas cambian, los gastos no</strong>: cada gasto guarda la regla, la versión y los montos con los que se calculó. Si la DGII cambia una tasa, se crea una versión nueva de la regla y solo afecta a los gastos nuevos.</>,
            <><strong>Pagos al exterior</strong> (Google, Meta, software, proveedores del extranjero): el sistema no calcula la retención sola; al registrar el gasto aparece el recuadro <strong>Retención del pago al exterior</strong>. Elige la <strong>tasa de ISR</strong> (15 % publicidad digital, software, regalías y datos; 27 % los demás; 0 % u otra solo si tu contador lo indica) y <strong>quién la paga</strong>: <em>La asume Mindfreak</em> cuando la plataforma cobra el total (lo normal con tarjeta: al proveedor se le paga todo y el ISR es un costo más del gasto y del proyecto) o <em>Se descuenta al proveedor</em> (le pagas el neto). El ISR se calcula sobre el valor de la factura sin ITBIS. Opcional: el ITBIS de servicios del exterior (18 %), solo si el contador lo pide. Si lo pagas al registrarlo con cuenta o tarjeta, elige la tasa antes de guardar: después no se puede ajustar. El pago de ese impuesto a la DGII (comprobante E47) se registra como movimiento de banco con la categoría «Impuestos».</>,
            <><strong>Ajustar</strong> (solo quien puede aprobar gastos): si tu contador indica un tratamiento distinto, en el detalle del gasto pulsa <strong>Ajustar</strong>, corrige el ISR o ITBIS retenido y escribe el motivo. Queda marcado <em>Ajuste manual</em> y registrado en Auditoría con los montos de antes y después.</>,
            <><strong>Gastos anteriores</strong> a esta función quedan <em>Sin evaluar</em>: se pagan por el total, como siempre.</>,
            <>Las reglas iniciales son una <strong>propuesta</strong> basada en fuentes públicas de la DGII; revísalas con tu contador (Configuración → Reglas fiscales).</>,
          ]}
        />
        <StatusRow
          items={[
            { label: "Con retenciones", tone: "info" },
            { label: "Sin retención", tone: "success" },
            { label: "Faltan datos / Sin regla / Por revisar", tone: "warning" },
            { label: "Bloqueado (no se deja guardar)", tone: "danger" },
            { label: "Sin evaluar / Sin proveedor", tone: "neutral" },
          ]}
        />
      </>
    ),
  },
  {
    id: "bancos",
    label: "Bancos",
    icon: Landmark,
    tone: "green",
    summary: "Cuentas, tarjetas y cada movimiento con su Tipo y su Categoría.",
    content: (
      <>
        <p className="text-sm text-brand-text">
          Bancos reúne automáticamente los movimientos que genera el resto del
          sistema (cobros de facturas, pagos a proveedores, gastos pagados,
          transferencias) por cuenta o tarjeta, y permite registrar
          movimientos manuales para lo demás (intereses, comisiones,
          ajustes).
        </p>
        <p className="mt-2 text-sm text-brand-text">
          <strong>Color y logo de cada banco</strong>: las tarjetas de Bancos
          llevan arriba el color del banco y su logo (Banreservas, Popular, BHD y
          Promerica ya vienen con el suyo). Para cambiarlos o ponerlos a otro
          banco: <em>Configuración → Catálogo de bancos → Color y logo</em>
          (o el enlace <em>Color y logo del banco</em> dentro de la cuenta). Se
          hace <strong>una vez por banco</strong> y aplica a todas sus cuentas y
          tarjetas. El logo se sube como imagen (PNG, JPG, WEBP o SVG) y se
          reduce solo; sin logo salen las iniciales en el color del banco. Las
          cuentas con banco <em>Otro</em> se ven blancas, como antes. En
          <em> Cobros y pagos</em> cada cuenta lleva el cuadrito de su banco. Es
          solo visual: no cambia saldos ni movimientos. La vista
          <em> Tarjetas</em> o <em>Lista</em> que elijas se recuerda la próxima vez que entres.
        </p>
        <p className="text-sm text-brand-text">
          Cada movimiento tiene dos datos <strong>independientes</strong>:
        </p>
        <Bullets
          items={[
            <><strong>Tipo</strong>: Ingreso (entra dinero, se ve en verde con +), Egreso (sale dinero, en rojo con −) o Transferencia (entre tus propias cuentas).</>,
            <><strong>Categoría</strong>: de qué proviene o en qué se usó el dinero (Nómina, Alquiler, Cobro de factura, Catering…). Las categorías no tienen tipo: la misma categoría puede aparecer en ingresos y en egresos (ej. Comisión cobrada o pagada). Salen de Configuración → Categorías.</>,
          ]}
        />
        <p className="text-sm font-medium text-brand-text">La categoría se asigna sola según el origen:</p>
        <Bullets
          items={[
            <>Cobro de una factura → <strong>Cobro de factura</strong>, o la categoría que elijas en el formulario de cobro (ej. Anticipo de cliente).</>,
            <>Pago a proveedor o gasto pagado → <strong>la categoría del gasto</strong> (Catering, Sonido, Alquiler…). Si el gasto no tiene categoría: Pago a suplidor u Otros gastos.</>,
            <>Transferencia hacia o desde una tarjeta → <strong>Pago de tarjeta de crédito</strong>; cualquier otra transferencia → <strong>Transferencia entre cuentas</strong>.</>,
            "Siempre puedes cambiar la categoría de cualquier movimiento con el selector de su fila: solo cambia la categoría, nunca el monto, la fecha ni la cuenta.",
          ]}
        />
        <p className="text-sm font-medium text-brand-text">Movimientos manuales:</p>
        <Bullets
          items={[
            "Elige el tipo (Ingreso o Egreso), la fecha, el monto y la categoría del desplegable. El detalle es opcional si eliges categoría.",
            <>Si todavía no sabes la categoría, elige <strong>Sin categoría (clasificar después)</strong> y escribe una descripción: el movimiento se guarda igual y queda en la alerta <strong>⚠️ N movimientos sin categoría</strong> para corregirlo luego.</>,
            <>El campo <strong>Referencia</strong> (opcional) guarda el número de cheque, depósito o transacción.</>,
          ]}
        />
        <p className="text-sm font-medium text-brand-text">En el detalle de una cuenta:</p>
        <Bullets
          items={[
            "Balance actual (o deuda y crédito disponible si es tarjeta), entradas, salidas y neto del mes, y cuántos movimientos faltan por conciliar.",
            <>Columna <strong>Origen</strong>: la factura, el gasto, el pago o la otra cuenta que generó el movimiento, con enlace. Las dos partes de una transferencia quedan enlazadas entre sí.</>,
            <>Columna <strong>Saldo</strong>: cómo quedó la cuenta después de cada movimiento, como un estado de cuenta (se oculta al filtrar).</>,
            "Filtros por tipo, por conciliación y por categoría (incluida Sin categoría).",
            "Movimiento manual, Transferir y Editar cuenta están en paneles plegables arriba de la tabla: haz clic en el título para abrirlos.",
            <><strong>Movimiento manual en una cuenta en dólares</strong>: la <strong>tasa se llena sola</strong> con la tasa de referencia de la fecha del movimiento (Configuración → Monedas y tasas); si cambias la fecha, cambia la tasa. La puedes escribir a mano (queda marcada <em>cambiada a mano</em>).</>,
            "Cada cuenta tiene su propia moneda.",
          ]}
        />

        <p className="text-sm font-medium text-brand-text">Reglas de cada tipo de cuenta (fondos, sobregiro y tarjetas):</p>
        <p className="text-sm text-brand-text">
          El sistema maneja tres tipos: <strong>Cuenta de ahorro</strong>, <strong>Cuenta corriente</strong> y{" "}
          <strong>Tarjeta de crédito</strong>. Antes de registrar cualquier salida de dinero (egreso, pago a
          proveedor, gasto pagado, transferencia) revisa el saldo de la cuenta de origen. La revisión la hace
          la base de datos, así que aplica desde cualquier pantalla.
        </p>
        <Bullets
          items={[
            <><strong>Ahorro</strong>: nunca puede quedar en negativo. Si la operación supera el saldo, se bloquea y no se registra nada. Ejemplo: saldo RD$10,000 y transferencia de RD$15,000 → <em>&ldquo;Fondos insuficientes. La cuenta de ahorro tiene un saldo disponible de RD$10,000.00 y la operación requiere RD$15,000.00. Las cuentas de ahorro no permiten sobregiros.&rdquo;</em> El saldo sigue en RD$10,000.</>,
            <><strong>Corriente sin sobregiro</strong> (así viene por defecto): igual que ahorro, se bloquea si no hay fondos.</>,
            <><strong>Corriente con sobregiro autorizado</strong>: si la operación deja la cuenta en negativo, aparece el aviso <em>&ldquo;Fondos insuficientes. Esta operación generará un sobregiro de RD$5,000.00. ¿Desea continuar?&rdquo;</em> con <strong>Cancelar</strong> y <strong>Continuar</strong>. Solo si pulsas Continuar se registra, la cuenta queda en negativo (se ve <em>En sobregiro</em>) y la confirmación queda guardada en el movimiento.</>,
            <>Para activar el sobregiro: <strong>Editar cuenta → Tipo de cuenta: Corriente → marcar Permitir sobregiro</strong>. En cuentas de ahorro esa casilla aparece bloqueada.</>,
            <>Las cuentas creadas antes que no tienen tipo se tratan como <strong>corriente sin sobregiro</strong> hasta que les pongas el tipo en Editar cuenta.</>,
            "Las entradas de dinero (cobros, ingresos, transferencias recibidas) nunca se bloquean.",
            <><strong>Cómo se ve</strong>: si no hay fondos o crédito, aparece una <strong>ventana roja</strong> (&ldquo;Fondos insuficientes&rdquo; o &ldquo;Crédito insuficiente&rdquo;) con el detalle y el botón <strong>Cerrar</strong>; no se registró nada y puedes cambiar el monto o la cuenta. Si es un sobregiro autorizado, la ventana es <strong>amarilla</strong> con <strong>Cancelar</strong> / <strong>Continuar</strong>.</>,
            <><strong>Saber antes de pagar</strong>: al elegir la cuenta en <strong>Registrar pago</strong> de un gasto o en <strong>Nuevo gasto</strong>, debajo aparece un recuadro con lo <strong>disponible en la cuenta</strong> (en tarjetas, el crédito disponible y la deuda). En Registrar pago además avisa si el monto no alcanza (rojo) o si dejaría la cuenta en sobregiro (amarillo). Es solo un aviso: la validación real se hace al guardar.</>,
            <><strong>Al terminar</strong>: una transferencia o un pago a proveedor muestran una <strong>ventana verde</strong> (&ldquo;Transferencia realizada&rdquo; / &ldquo;Pago registrado&rdquo;) con el monto y las cuentas; un movimiento manual muestra un aviso corto arriba a la derecha. En todos los casos el formulario <strong>queda en blanco</strong> para la siguiente operación.</>,
          ]}
        />
        <p className="text-sm font-medium text-brand-text">Tarjetas de crédito: deuda, saldo a favor y crédito disponible:</p>
        <Bullets
          items={[
            <>La tarjeta muestra <strong>Deuda actual</strong> (lo que le debes al banco), <strong>Saldo a favor</strong> (dinero tuyo que el banco tiene en la tarjeta) y <strong>Disponible</strong> (lo que aún puedes comprar). Un saldo a favor <strong>nunca se muestra como deuda negativa</strong>.</>,
            <><strong>Pagar la tarjeta</strong> primero baja la deuda; si pagas más de lo que debes, el excedente queda como saldo a favor. Ejemplo: deuda RD$600 y pago de RD$1,000 → deuda RD$0 y saldo a favor RD$400. Antes de transferir, el formulario te avisa: <em>&ldquo;La tarjeta no tiene suficiente deuda para aplicar el pago completo. El excedente de RD$400.00 se registrará como saldo a favor.&rdquo;</em></>,
            <>También puedes pasar dinero a una tarjeta <strong>sin deuda</strong> (pago anticipado): todo queda como saldo a favor. Ejemplo: transferir US$1,000 a una tarjeta en dólares sin deuda → Saldo a favor US$1,000.</>,
            <><strong>Compras con la tarjeta</strong>: primero consumen el saldo a favor y lo que exceda se vuelve deuda. Ejemplo: saldo a favor RD$400 y compra de RD$600 → saldo a favor RD$0 y deuda RD$200.</>,
            <><strong>Crédito disponible</strong> = límite − deuda. Si tu banco deja que el saldo a favor aumente el poder de compra por encima del límite, marca en la tarjeta <em>&ldquo;El saldo a favor aumenta el crédito disponible por encima del límite&rdquo;</em>: entonces disponible = límite − deuda + saldo a favor (ej. límite 2,000 + 1,000 a favor = 3,000).</>,
            <>Una compra que supere el crédito disponible se bloquea: <em>&ldquo;Crédito insuficiente. La operación supera el crédito disponible de RD$X.&rdquo;</em> Si la tarjeta no tiene límite configurado, no se valida.</>,
          ]}
        />

        <p className="text-sm font-medium text-brand-text">Crear una cuenta (incluida una cuenta en dólares):</p>
        <ol className="flex list-decimal flex-col gap-1.5 pl-5 text-sm text-brand-text">
          <li>Ve a <strong>Bancos → Nueva cuenta o tarjeta</strong>.</li>
          <li>En <strong>Tipo</strong> elige <em>Cuenta bancaria</em> (o <em>Tarjeta de crédito</em>).</li>
          <li>En <strong>Tipo de cuenta</strong> elige <em>Ahorros</em> o <em>Corriente</em> (solo para cuentas bancarias). Si es corriente y el banco te autorizó sobregiro, marca <strong>Permitir sobregiro</strong>.</li>
          <li>Ponle un <strong>Nombre</strong> que la identifique, ej. <em>Popular Ahorros USD</em>, y elige el banco.</li>
          <li>En <strong>Moneda</strong> elige <em>DOP (pesos)</em> o <em>USD (dólares)</em>. <strong>No se puede cambiar después</strong>, para no alterar los movimientos ya registrados.</li>
          <li>En <strong>Balance inicial</strong> escribe el saldo que tiene hoy, en la moneda de la cuenta, con su fecha.</li>
        </ol>
        <Bullets
          items={[
            <>En la lista de Bancos puedes filtrar por <strong>tipo</strong> (Ahorros / Corriente / <strong>Tarjetas de crédito</strong>) y por <strong>moneda</strong> (DOP / USD). Con muchas cuentas, cambia a la vista <strong>Lista</strong> (arriba a la derecha): una fila por cuenta con tipo, moneda, saldo o deuda y avisos; la vista <strong>Tarjetas</strong> muestra hasta 4 por fila en pantallas grandes. Las cuentas creadas antes quedan como <em>sin indicar</em>: complétalas desde <strong>Editar cuenta</strong>.</>,
            <><strong>Cuánto dinero tiene la empresa</strong>: arriba en Bancos, <strong>Disponible en pesos</strong> suma todas las cuentas de ahorro y corrientes activas en RD$, y <strong>Disponible en dólares</strong> hace lo mismo con las cuentas en US$. Son dos totales separados: los dólares <strong>no</strong> se convierten ni se suman a los pesos. Debajo de cada total ves el desglose (Ahorros · Corriente · cantidad de cuentas). Las <strong>tarjetas de crédito no cuentan</strong> como dinero disponible (tienen sus propias tarjetas: Deuda y Crédito disponible). Una cuenta corriente en sobregiro resta del total.</>,
            <><strong>Cuentas en facturas y cotizaciones</strong>: en <strong>Editar cuenta</strong> (o al crearla) marca <em>Mostrar en facturas y cotizaciones</em> para que la cuenta se pueda escoger en el recuadro <strong>Datos bancarios para el pago</strong> del PDF. Escribe el <strong>Número de cuenta</strong> completo (es el que verá el cliente) y el tipo (Ahorros o Corriente). El titular y el RNC salen del nombre legal de la empresa (Configuración → Empresa); si la cuenta está a otro nombre, escríbelo en <em>Titular</em>. En la lista de Bancos esas cuentas tienen la marca <em>En facturas</em>. Las tarjetas de crédito no tienen esta opción.</>,
            <><strong>Movimientos manuales en cuentas en dólares</strong>: el formulario pide la <strong>Tasa</strong> (pesos por 1 dólar). El movimiento se guarda en dólares en la cuenta, y la tasa sirve para que los reportes lo conviertan a pesos. Ejemplo: intereses de US$10 a tasa 59.50 cuentan como RD$595 en el reporte de Ingresos y egresos.</>,
            "Cobros, pagos y transferencias en dólares ya guardan su propia tasa, así que también se convierten bien en los reportes.",
          ]}
        />

        <p className="text-sm font-medium text-brand-text">Transferir entre cuentas y pagar tarjetas:</p>
        <p className="text-sm text-brand-text">
          El panel <strong>Transferir o pagar tarjeta</strong> mueve dinero desde la cuenta que
          estás viendo hacia otra cuenta o tarjeta tuya. En <em>Cuenta destino</em> aparecen todas
          tus demás cuentas y tarjetas <strong>activas</strong> (nunca la cuenta en la que estás).
          Si no aparece la que buscas, créala primero en <strong>Bancos → Nueva cuenta o
          tarjeta</strong> o revisa que no esté inactiva.
        </p>
        <Bullets
          items={[
            <><strong>Entre bancos</strong> (ej. de Banreservas a Popular): la cuenta de origen baja y la de destino sube por el mismo monto. Queda con la categoría <em>Transferencia entre cuentas</em>.</>,
            <><strong>Pagar una tarjeta de crédito</strong>: desde tu cuenta de banco elige la tarjeta como destino. El banco baja y la <strong>deuda de la tarjeta baja</strong> por lo pagado (si pagas de más, el excedente queda como saldo a favor). Queda con la categoría <em>Pago de tarjeta de crédito</em>.</>,
            <>La cuenta de origen tiene que tener fondos (o sobregiro autorizado y confirmado); si no, la transferencia no se registra en ninguna de las dos cuentas.</>,
            <>Una transferencia <strong>no es ingreso ni gasto</strong>: solo mueve tu propio dinero. Por eso el reporte de Ingresos y egresos la excluye por defecto.</>,
            <>Las dos partes quedan <strong>enlazadas</strong>: en la columna Origen de cada una verás <em>A Popular</em> o <em>Desde Banreservas</em>, con enlace a la otra cuenta.</>,
            <><strong>Comisión del banco</strong> (opcional): lo que cobró el banco de origen por enviar. Se registra <strong>aparte</strong> en la cuenta de origen, en la categoría <em>Comisiones bancarias</em>, ligada a la transferencia (en Origen dice <em>Comisión de: Transferencia a …</em>). Lo transferido no cambia: sale RD$5,000 + RD$50 de comisión y entran RD$5,000.</>,
          ]}
        />
        <p className="text-sm font-medium text-brand-text">Transferencias entre monedas distintas (ej. pagar una tarjeta en dólares desde una cuenta en pesos):</p>
        <Bullets
          items={[
            <>Al elegir una cuenta destino con otra moneda aparece el recuadro <strong>Transferencia entre monedas</strong> con la <strong>tasa del día</strong> (la de Configuración → Monedas y tasas; opcional, solo para comparar) y el campo <strong>¿Cuánto entró en …?</strong>.</>,
            <>Escribe en <strong>Monto que sale</strong> lo que se descontó de la cuenta de origen y en <strong>¿Cuánto entró?</strong> lo que realmente recibió la otra cuenta (su estado de cuenta). El sistema calcula la <strong>tasa efectiva</strong> con los dos montos. Ejemplo: sale <strong>US$1,000</strong> de Promerica y entran <strong>RD$60,000</strong> en Popular → tasa efectiva 1 USD = 60.00; con la tasa del día 59.80 la <strong>diferencia informativa</strong> es −RD$200 (verde: se recibió más valor). No es ganancia ni pérdida contable.</>,
            "También funciona al revés (de pesos a dólares, por ejemplo para pagar una tarjeta en dólares): sale el monto en pesos y escribes los dólares que entraron.",
            "Cada movimiento guarda su tasa (la efectiva), así los reportes convierten correctamente a pesos. Una de las dos cuentas debe estar en la moneda base de la empresa (pesos).",
            <><strong>Tarjetas con dos monedas</strong> (balance en pesos y en dólares): regístrala como <strong>dos tarjetas</strong>, una en DOP y otra en USD (ej. <em>Visa Popular DOP</em> y <em>Visa Popular USD</em>). Así cada balance lleva su propia deuda y límite, y pagas cada uno desde la cuenta que corresponda.</>,
          ]}
        />

        <p className="text-sm font-medium text-brand-text">Conciliación: ¿qué es y para qué sirve?</p>
        <p className="text-sm text-brand-text">
          Conciliar es <strong>comparar cada movimiento del sistema con el estado de cuenta real
          del banco</strong> y marcar los que confirmaste que sí aparecen ahí, con la misma fecha y
          el mismo monto. No cambia montos ni balances: es una verificación.
        </p>
        <Bullets
          items={[
            "Te asegura que lo registrado en el sistema coincide con lo que realmente pasó en el banco.",
            "Ayuda a encontrar errores: cobros registrados que no llegaron, montos mal digitados, movimientos duplicados, o cargos del banco (comisiones, intereses) que faltan por registrar.",
            <>La tarjeta <strong>Sin conciliar</strong> y el filtro del mismo nombre te dicen cuántos movimientos te faltan por verificar.</>,
          ]}
        />
        <p className="text-sm font-medium text-brand-text">Cómo conciliar paso a paso (por ejemplo, una vez al mes):</p>
        <ol className="flex list-decimal flex-col gap-1.5 pl-5 text-sm text-brand-text">
          <li>Descarga o abre el estado de cuenta del banco del período.</li>
          <li>En Bancos, abre la cuenta y filtra por <strong>Sin conciliar</strong>.</li>
          <li>Por cada línea del estado de cuenta, busca el movimiento con la misma fecha y monto y haz clic en <strong>Marcar</strong>: pasa a <em>✓ Conciliado</em>.</li>
          <li>Lo que quede sin marcar en el sistema, investígalo (¿se registró de más o con otro monto?).</li>
          <li>Lo que esté en el banco y no en el sistema (ej. una comisión), regístralo como <strong>Movimiento manual</strong> y márcalo. Si es una comisión que el banco cobró días después por un pago, cobro o transferencia, elige el tipo <strong>Gasto</strong> y en <strong>¿Comisión de una operación?</strong> la operación: queda ligada a ella y en <em>Comisiones bancarias</em>.</li>
          <li>Al terminar, el balance del sistema debe coincidir con el saldo final del estado de cuenta.</li>
        </ol>
        <p className="text-sm text-brand-muted">
          Si marcas uno por error, vuelve a hacer clic y se desmarca. Conciliar requiere el permiso{" "}
          <code className="rounded bg-brand-surface-hover px-1 py-0.5 text-xs">banks.reconcile</code>.
        </p>
      </>
    ),
  },
  {
    id: "tareas",
    label: "Tareas",
    icon: CheckSquare,
    tone: "teal",
    summary: "Pendientes internos, con alertas cuando te asignan una.",
    content: (
      <>
        <p className="text-sm text-brand-text">
          Una tarea se le puede asignar a cualquier usuario del sistema, con
          fecha límite y prioridad. Al asignar (o reasignar) una tarea a
          alguien más, esa persona recibe una notificación automática — la
          campana de notificaciones en la barra superior.
        </p>
        <Bullets
          items={[
            "Las tareas pendientes de cada usuario aparecen también como widget en su Dashboard.",
            "Asignarte una tarea a ti mismo no genera notificación — solo se notifica cuando es a otra persona.",
            "El estado se cambia directo en la lista (el selector de color de cada fila). Las tareas abiertas con fecha pasada se marcan como Atrasadas en rojo, y la prioridad se ve por color (alta en rojo, media en ámbar).",
          ]}
        />
      </>
    ),
  },
  {
    id: "reportes",
    label: "Reportes",
    icon: BarChart3,
    tone: "amber",
    summary: "Vistas de solo lectura, consolidadas en la moneda base.",
    content: (
      <>
        <p className="text-sm text-brand-text">
          <strong>Cada rol ve solo sus reportes</strong>: además de <em>Ver reportes</em>, cada reporte pide el
          permiso de los datos que muestra (por ejemplo, Cuentas por cobrar pide ver facturas; Ingresos y egresos
          por categoría pide ver bancos; Comparaciones pide ver facturas y gastos). Si un rol no tiene ninguno,
          Reportes no aparece en su menú. Todos los reportes son de solo lectura (no se edita nada desde
          aquí) y se pueden filtrar por fecha, cliente/proveedor, proyecto,
          estado y moneda. Las tablas largas se muestran <strong>de 10 en 10</strong> con
          páginas abajo (« primera · Anterior · 1 … 5 6 7 … 12 · Siguiente · » última), igual que las listas; los
          filtros se mantienen al cambiar de página. Las tarjetas de arriba
          muestran el resultado <strong>del filtro</strong> completo (cambian al filtrar), no solo la
          página que ves. En los reportes con varias tablas (ej. <em>Cuentas por cobrar y
          vencimientos</em>, <em>Retenciones de clientes</em>) cada tabla es un bloque
          desplegable: el título muestra la cantidad y el total, y se abre con <em>Ver detalle</em>. Los disponibles hoy:
        </p>
        <p className="mt-2 text-sm text-brand-text">
          <strong>Exportar a Excel o PDF</strong>: arriba a la derecha de cada reporte, botón{" "}
          <em>Exportar</em>. Sale con los <strong>mismos filtros</strong> que tienes puestos y con{" "}
          <strong>todas las filas</strong> (no solo la página que ves). <strong>Excel (.xlsx)</strong> es
          para analizar: los montos y las fechas quedan como números de verdad (se pueden sumar, ordenar y
          filtrar) y cada monto lleva su moneda (RD$, US$). <strong>PDF</strong> es para enviar o imprimir:
          horizontal, con el nombre de la empresa, los filtros, la fecha y quién lo generó, y{" "}
          <em>Página X de Y</em>. Ideal para mandarle al contador. Cada exportación queda anotada en
          Auditoría (quién, qué reporte y con qué filtros).
        </p>
        <Bullets
          items={[
            <><strong>Comparaciones</strong> (menú Análisis) — cada pestaña dice arriba, en un recuadro azul, <em>para qué sirve</em> (y al pasar el mouse por las otras pestañas se ve de qué trata cada una): Rentabilidad por proyecto (qué eventos dejan más ganancia), CxC vs. CxP (lo que te deben contra lo que debes), Ventas por cliente (quién compra más y quién debe), Rentabilidad por cliente (con quién ganas más) y Período vs. período (si el negocio va mejor o peor que el período anterior).</>,
            <><strong>Filtros de los reportes</strong>: se eligen y se pulsa <em>Aplicar filtros</em>; <em>Limpiar</em> vuelve a mostrar todo y deja las listas en «Todos». Exportar siempre lleva los filtros que están aplicados.</>,
            <><strong>Rentabilidad por proyecto</strong> — cotizado, facturado, cobrado, costo real y margen de cada proyecto. Cotizado, facturado, costo y utilidad van <strong>sin ITBIS</strong>; cobrado es dinero (con ITBIS).</>,
            <><strong>Cuentas por Cobrar y Vencimientos</strong> — el mismo consolidado que ve el Dashboard, con línea de tiempo de vencimientos.</>,
            <><strong>Cuentas por cobrar (detalle)</strong> — el listado completo de facturas pendientes, filtrable.</>,
            <><strong>Cuentas por pagar</strong> — gastos pendientes de pago a proveedores.</>,
            <><strong>Ventas por cliente</strong> — total facturado, agrupado por cliente.</>,
            <><strong>Ingresos por tipo de impuesto</strong> (sección Ventas) — las facturas <strong>emitidas</strong> por mes: cantidad, ingreso <strong>gravado</strong> (con ITBIS, sin el ITBIS), <strong>exento</strong> (exento o no sujeto), <strong>total sin ITBIS</strong>, <strong>ITBIS facturado</strong> y <strong>total facturado</strong>. Se separa por el impuesto de cada línea y del cargo por servicio; gravado + exento = total sin ITBIS. Además, <strong>ITBIS retenido</strong> e <strong>ISR retenido</strong> por los clientes (informativo: el cliente se lo pagó a la DGII por ti, así que no baja la venta; es impuesto ya pagado a tu favor; el detalle está en <em>Retenciones de clientes</em>). Abajo, <em>Detalle por factura</em> (la etiqueta dice cuántas facturas hay, ej. «21 facturas»; en el detalle, lo retenido va en una sola columna <em>Retenido</em> con ITBIS e ISR uno debajo del otro) con su NCF (número de comprobante fiscal que exige la DGII), cliente y proyecto. Filtros: fechas (de emisión), cliente y proyecto. Todo en pesos con la tasa de cada factura; en las facturas en otra moneda, debajo del total sale el monto original y la tasa (ej. «US$1,000.00 · tasa 60»). Cada tarjeta y columna tiene su ⓘ. Se exporta a Excel y PDF (con el monto original, la tasa y las retenciones); útil para revisar con el contador.</>,
            <>En todos los reportes, el Dashboard y el detalle del proyecto, <strong>ventas / facturado</strong> = facturas emitidas, pagadas o vencidas: los <strong>borradores</strong> (en espera) y las canceladas no cuentan.</>,
            <><strong>Gastos por categoría</strong> — total gastado, agrupado por categoría.</>,
            <><strong>Ingresos y egresos por categoría</strong> (sección Bancos) — el flujo real de dinero de tus cuentas agrupado por categoría: ingresos, egresos y neto, con vista <em>Por mes</em>. Filtros: fechas, cuenta, <strong>proyecto</strong> (incluye <em>Sin proyecto</em> para ver lo general de la empresa, ej. pagos a suplidores que no son de un evento), <strong>tipo</strong> (solo ingresos o solo egresos), <strong>origen</strong> (cobros de clientes, pagos a proveedores, gastos sin proveedor, movimientos manuales o transferencias), <strong>cliente</strong>, <strong>proveedor</strong> y <strong>categoría</strong>. Ejemplo: Origen <em>Movimientos manuales</em> + Tipo <em>Solo egresos</em> + Proyecto <em>Sin proyecto</em> muestra los egresos manuales generales. Las transferencias entre tus cuentas se excluyen por defecto (no son ingreso ni gasto) y se pueden incluir con la casilla. La fila <em>Sin categoría</em> muestra lo que falta clasificar.</>,
            <><strong>Retenciones de clientes</strong> (sección Cobros) — lo que los clientes retuvieron (ISR, ITBIS, otras) con su factura, certificado y cobro. Tarjetas con el total por tipo, lo que dicen los certificados en RD$ y cuántas están <strong>sin certificado</strong>; bloque <em>Recibido en banco vs aplicado</em> del período y totales por cliente. Filtros: fechas, cliente, tipo, estado (activas, anuladas o todas) y <em>Solo sin certificado</em> (lo que te pedirá el contador).</>,
            <><strong>Pagos y cobros por moneda</strong> (sección Bancos) — cada cobro y pago a proveedor con lo <strong>aplicado</strong> a la factura o gasto (en su moneda) y lo que realmente <strong>se movió en el banco</strong> (en la moneda de la cuenta), la <strong>comisión</strong>, la <strong>tasa efectiva</strong>, la <strong>tasa de referencia</strong> (marcada <em>manual</em> si se cambió), el <strong>redondeo</strong> o la <strong>diferencia informativa</strong> y el equivalente en pesos. Arriba, una tarjeta por moneda de cuenta con lo que entró, salió y las comisiones, y el total de diferencias. Filtros: fechas, tipo (cobros o pagos), cuenta, moneda del documento, cliente, proveedor y <em>Solo en moneda diferente</em>. Es un reporte operativo: la diferencia informativa no es ganancia ni pérdida contable. Los cobros y pagos anteriores a la multimoneda se muestran como misma moneda.</>,
          ]}
        />
        <p className="text-sm text-brand-muted">
          Requiere el permiso <code className="rounded bg-brand-surface-hover px-1 py-0.5 text-xs">reports.view</code>.
        </p>
      </>
    ),
  },
  {
    id: "auditoria",
    label: "Auditoría",
    icon: History,
    tone: "amber",
    summary: "Quién hizo qué y cuándo, en toda la operación.",
    content: (
      <p className="text-sm text-brand-text">
        Registra automáticamente los cambios importantes (creación, edición,
        cambios de estado) en cotizaciones, facturas, proyectos, gastos y
        pagos, con el usuario y la fecha/hora. Es de solo lectura y sirve
        para resolver dudas de &ldquo;quién cambió esto&rdquo; sin tener que
        preguntarle a nadie.
      </p>
    ),
  },
  {
    id: "configuracion",
    label: "Configuración y Usuarios",
    icon: Settings,
    tone: "neutral",
    summary: "Datos de la empresa, catálogos, roles y usuarios.",
    content: (
      <>
        <p className="text-sm text-brand-text">
          Agrupa todo lo que normalmente se configura una sola vez: datos de
          la empresa (nombre, logo, color de acento), cuentas bancarias,
          categorías de gasto, tasas de impuesto, términos de pago,
          notificaciones, seguridad y documentos.
        </p>
        <Bullets
          items={[
            <><strong>Numeración de cotizaciones</strong> (Datos de la empresa) — «Próxima cotización desde el número» sirve para seguir la numeración que usabas antes del sistema: si escribes 135, la próxima cotización será la <strong>COT-0135</strong> y después 0136, 0137… Si ya existe una cotización con un número mayor, sigue después de esa. Vacío = empieza en COT-0001. Debajo del campo se ve cuál sería la próxima. No cambia las facturas (su número es el NCF / e-CF de la DGII).</>,
            <><strong>Categorías</strong> — una sola lista para los gastos y para los ingresos y egresos de Bancos. Se crean una por una o <strong>en lote desde un CSV</strong> (botón Importar, con plantilla descargable: columnas <em>nombre</em> y <em>descripcion</em>). <strong>No se permiten nombres repetidos</strong>: dos nombres que solo cambian en mayúsculas, acentos o espacios cuentan como el mismo (<em>Decoracion</em> = <em>Decoración</em>); al intentarlo sale &ldquo;Ya existe la categoría…&rdquo; y en la importación se omite. Al borrar una categoría en uso, sus gastos y movimientos quedan Sin categoría; no se borran.</>,
            <><strong>Tipos de servicio</strong> — qué hace cada proveedor, dentro de su categoría (ej. Audiovisuales → Alquiler de sonido). Se agregan uno por uno o <strong>en lote desde un CSV</strong> (columnas <em>categoria</em>, <em>tipo_servicio</em> y, opcional, <em>descripcion_categoria</em>; si la categoría no existe se crea con esa descripción, y una fila con el tipo vacío crea solo la categoría). <strong>Un tipo de servicio no se repite</strong> en ninguna categoría (mismas reglas de mayúsculas, acentos y espacios): si ya existe, el sistema dice en qué categoría está. Al borrar un tipo en uso, sus proveedores quedan sin tipo de servicio; no se borran.</>,
            <><strong>Clasificación fiscal</strong> (Tipos de servicio) — para la DGII no es lo mismo pagar un <em>servicio técnico</em>, un <em>servicio profesional</em>, un <em>alquiler</em> o <em>comprar productos</em>: cada uno lleva retenciones distintas. En la columna <strong>Clasificación fiscal</strong> eliges a cuál se parece cada tipo de servicio; se guarda al elegir. Arriba se ve cuántos faltan por clasificar (clic para verlos). Con el filtro de clasificación o de categoría puedes usar <strong>Clasificar los N filtrados</strong> para ponerles la misma de una vez. En <em>Ver y editar las clasificaciones</em> se agregan, renombran o desactivan. Aquí <strong>no</strong> se ponen porcentajes: eso lo deciden las reglas fiscales. El CSV acepta una columna opcional <em>clasificacion_fiscal</em> (ej. &ldquo;Servicio técnico&rdquo;), que también clasifica los tipos que ya existen.</>,
            <><strong>Reglas fiscales</strong> — deciden las <strong>retenciones</strong> al pagar a un proveedor. Cada regla dice <em>a quién aplica</em> (tipo de proveedor, condición fiscal, si es del extranjero, si emite e-CF), <em>qué servicio</em> (clasificación fiscal), <em>qué hacer</em> (retener ISR y/o ITBIS, no retener, pedir revisión o bloquear), <em>desde cuándo</em> y <em>de dónde sale</em> (ley, norma, enlace a la DGII). Arriba se ve cuántas hay vigentes, programadas, vencidas e inactivas. <strong>Nueva regla</strong> abre un asistente de 6 pasos con explicación y un ejemplo en pesos (&ldquo;factura de RD$100,000 + ITBIS → le pagas al proveedor RD$97,000&rdquo;). Si dos reglas aplican, gana la de <strong>prioridad</strong> más baja (número menor); si empatan con resultados distintos, el gasto queda &ldquo;por revisar&rdquo;. Cuando la DGII cambia una tasa no se edita la regla vieja: se guarda una <strong>nueva versión</strong> con la fecha nueva y la anterior se cierra sola; los gastos ya registrados no cambian. <strong>Probar reglas</strong> simula un pago y muestra qué regla aplicaría y por qué. Las reglas iniciales son una propuesta basada en fuentes públicas (Ley 30-26, Normas 07-2007 y 02-05): todas dicen <strong>Revisar con su contador</strong> hasta que pulses <em>Marcar como revisada</em>; las dudosas (como la de emisores e-CF, NG 02-2026) vienen <strong>inactivas</strong>. Una regla usada por gastos no se borra: se desactiva.</>,
            <><strong>Revisión por el contador</strong> — crea al contador un usuario con el rol <strong>Contador</strong> (Configuración → Usuarios). Al entrar ve en el menú <strong>Análisis → Revisión fiscal</strong>: la misma lista de reglas, <em>Probar reglas</em> y, en cada regla, <strong>Marcar como revisada</strong>. También puede <em>ver</em> gastos, pagos, proveedores y reportes para entender los casos reales. <strong>No puede</strong> crear, editar, activar, desactivar ni borrar reglas, ni registrar nada. Cada regla muestra «Revisada por <em>nombre</em> · fecha» y queda en la Auditoría. Si encuentra algo mal, te avisa y Administración corrige la regla (si se edita, la versión nueva vuelve a quedar «por revisar»). Al terminar, <strong>desactiva</strong> su usuario (no lo borres: se pierde el nombre de quien revisó).</>,
            <>Las dos listas (Categorías y Tipos de servicio) se ven <strong>de 10 en 10</strong> con <strong>Anterior / Siguiente</strong> abajo, y tienen <strong>buscador que filtra mientras escribes</strong> (no hace falta pulsar Enter; sin importar mayúsculas ni acentos: con escribir &ldquo;an&rdquo; ya aparece todo lo que lo contiene). En Tipos de servicio también hay un <strong>filtro por categoría</strong>. Arriba a la derecha se ve cuántas hay en total.</>,
            <><strong>Sistema → Información del sistema</strong> — nombre, versión (ej. <em>v1.0.0</em>), ambiente (Producción o Desarrollo), fecha de la última actualización y enlaces a la <strong>Política de Privacidad</strong>, los <strong>Términos de Uso</strong> y <strong>Soporte</strong> (info@mindfreakevents.com · 809-890-9206). Los mismos enlaces, el «© Todos los derechos reservados» y la versión salen <strong>abajo en todas las pantallas</strong> (también en el inicio de sesión) y en el <strong>menú de tu usuario</strong> (arriba a la derecha). La política y los términos se abren en una ventana con índice; «Abrir aparte» los muestra en una página que se puede compartir sin iniciar sesión.</>,
            <><strong>Usuarios</strong> — quién tiene acceso al sistema y con qué rol. El <strong>Estado</strong> dice <em>Invitación pendiente</em> (amarillo) mientras la persona no abra el correo de invitación y cree su contraseña; luego pasa a <em>Activo</em>. Cada fila muestra el nombre y el correo, el estado y los roles que tiene (el lápiz abre una ventana para cambiarlos); a la derecha, tres íconos: <strong>llave</strong> (restablecer contraseña), <strong>apagar</strong> (desactivar / activar) y <strong>papelera</strong> (eliminar, con tu código del autenticador). <strong>Desactivar</strong> un usuario le quita el acceso de inmediato: no puede iniciar sesión ni seguir usando una sesión abierta, aunque haya marcado «recordar este equipo» (al entrar ve <em>Tu cuenta está desactivada</em>). No se borran sus datos ni su historial; <em>Activar</em> le devuelve el acceso con su mismo rol. No puedes desactivarte a ti mismo ni al último Administrador activo.</>,
            <><strong>Recordatorios</strong> — «Ver qué sale hoy» avisa en una ventana si hoy no hay nada para enviar. El sistema recuerda a los clientes por correo sus <strong>facturas</strong> abiertas (por defecto <em>3 días antes</em>, <em>el día que vencen</em> y <em>10 días después</em>; se agregan o quitan días) y las <strong>encuestas sin responder</strong> (cada X días, hasta N veces). Se configura en dos pantallas: <strong>Configuración → Recordatorios</strong> decide <em>qué está encendido y cuándo sale</em> (interruptor general, que se guarda al tocarlo, y una lista para elegir el tipo: <em>Facturas por cobrar</em> con su encendido y los días; <em>Encuesta de satisfacción</em> con «ofrecer al finalizar», su encendido, cada cuántos días y máximo; <em>Cotizaciones</em> próximamente). <strong>Configuración → Mensajes al cliente</strong> tiene <em>lo que dice</em> cada uno (lista: Encuesta con sus preguntas y textos; Facturación con el correo y el WhatsApp de cobro). Cada tipo tiene su enlace «Editar el texto que recibe el cliente». El 8:15 a. m. es la hora de la revisión diaria, no la de cuando se encendió. Va a los contactos del cliente marcados <strong>Recibe recordatorios de cobro</strong> (ej. el contable) o, si no hay, al <strong>correo registrado del cliente</strong>; solo facturas emitidas, contando desde su vencimiento (en una factura de un proyecto, el aviso junto a <em>Vencimiento</em> muestra la fecha del evento para poner una fecha posterior; <em>Usar otra fecha</em> deja escribirla aunque haya condición de pago). No llega copia a nadie. Aplica a <strong>cualquier factura</strong> emitida con saldo (suelta, de una cotización o de un proyecto), pero <strong>sin fecha de vencimiento no hay recordatorios</strong>: la factura en Borrador lo avisa en amarillo. Arranca <strong>apagado</strong>: se enciende con <em>Enviar los recordatorios a los clientes</em> y <em>Guardar cambios</em>; entonces sale solo cada día a las 8:15 a. m. Un mismo recordatorio nunca sale dos veces. <em>Ver qué sale hoy</em> muestra, sin enviar, a quién le toca y el correo tal cual; <em>Enviar ahora</em> hace lo mismo que la tarea diaria. Cada envío queda en el <em>Historial de envíos</em>, en la <em>Gestión de cobro</em> de la factura y en la campana del responsable. Los mensajes se editan con variables ({"{cliente}"}, {"{factura}"}, {"{monto}"}, {"{cuando}"}…).</>,
            <><strong>Lo que ve cada usuario</strong> — el menú, los botones <em>Nuevo …</em>, los atajos y los indicadores del Dashboard muestran solo lo que su rol permite (Ventas no ve bancos, cobros, gastos ni utilidad). Ojo: el permiso <em>Ver reportes</em> deja ver los números de la empresa en Reportes. Si alguien abre directo una dirección sin permiso, vuelve al inicio con el aviso <em>No tienes permiso</em>.</>,
            <><strong>Roles</strong> — arriba eliges <strong>un rol</strong> (cada botón dice cuántos permisos tiene, ej. <em>Finanzas 27/39</em>) y abajo ves sus permisos <strong>agrupados por módulo</strong> en tarjetas (Clientes, Cotizaciones, Facturas, Cobros…), cada una con <em>Todo</em>, <em>Nada</em> o <em>3 de 4</em>. Marca o desmarca (lo que cambió se pinta amarillo; <em>Marcar todo</em> / <em>Quitar todo</em> por módulo) y pulsa <strong>Guardar cambios</strong> en la barra de abajo; <em>Descartar</em> vuelve a lo guardado. Puedes cambiar varios roles y guardar todo junto (el rol con cambios pendientes tiene un punto naranja). Administrador no se puede editar (tiene todo). Qué puede hacer cada rol (los permisos como <code className="rounded bg-brand-surface-hover px-1 py-0.5 text-xs">quotations.approve</code> o <code className="rounded bg-brand-surface-hover px-1 py-0.5 text-xs">reports.view</code> que se mencionan en este manual se activan o desactivan aquí, por rol).</>,
            <>
              Todo lo de esta sección requiere el permiso{" "}
              <code className="rounded bg-brand-surface-hover px-1 py-0.5 text-xs">
                settings.manage
              </code>{" "}
              — normalmente reservado al Admin.
            </>,
          ]}
        />
      </>
    ),
  },
  {
    id: "seguridad",
    label: "Seguridad de los datos",
    icon: ShieldCheck,
    tone: "red",
    summary: "Cómo protege el sistema la información financiera.",
    content: (
      <Bullets
        items={[
          "Cada registro financiero (cotización, factura, gasto, pago) queda protegido a nivel de base de datos, no solo por la pantalla — aunque alguien intentara acceder por otra vía, las reglas de seguridad de la base de datos se aplican igual.",
          "El dinero siempre se maneja con precisión exacta (nunca se usan decimales aproximados que puedan generar diferencias de centavos).",
          "Cuando una transacción ocurre en una moneda distinta a la moneda base de la empresa, la tasa de cambio del día queda congelada en ese registro — los reportes históricos no cambian si la tasa de cambio actual es distinta.",
            <><strong>Bloqueo por intentos fallidos.</strong> Después de 3 intentos fallidos seguidos con el mismo correo se pide confirmar que no eres un robot y se avisa cuántos intentos quedan; al 5.º la cuenta queda <strong>bloqueada 15 minutos</strong> (el mensaje dice a qué hora se libera). Si olvidaste la contraseña, usa <em>¿Olvidaste tu contraseña?</em>.</>,
            <><strong>Contraseña segura obligatoria.</strong> Al crearla o cambiarla debe tener al menos 10 caracteres con mayúscula, minúscula, número y símbolo, y no puede ser común (como 12345678 o «password»), ni una serie (12345, abcde), ni contener tu nombre o tu correo. Debajo del campo se ve en vivo lo que falta. Al restablecer la de otra persona, <em>Generar</em> crea una que cumple.</>,
            <><strong>Cierre de sesión por inactividad.</strong> Si nadie usa el sistema en un navegador (mouse, teclado o pantalla) durante <strong>30 minutos</strong>, sale el aviso <em>¿Sigues ahí?</em> con una cuenta regresiva de 60 segundos y los botones <em>Seguir conectado</em> o <em>Cerrar sesión</em>. Si nadie responde, se cierra la sesión y el inicio de sesión muestra «Se cerró tu sesión por inactividad». Trabajar en una pestaña mantiene abiertas las demás; al cerrarse, se cierran todas. Si la computadora estuvo suspendida más de ese tiempo, la sesión se cierra al volver. Lo que no se haya guardado se pierde. Administración cambia el tiempo (15, 30, 45, 60, 90 o 120 minutos) en <strong>Configuración → Seguridad</strong>.</>,
            <><strong>Verificación en dos pasos obligatoria para todos.</strong> Todo usuario debe tenerla activada (app como Google Authenticator). Quien no la tenga (por ejemplo, un usuario recién invitado, después de crear su contraseña) ve la pantalla <em>Activa la verificación en dos pasos</em>: pulsa <em>Mostrar código QR</em>, lo escanea con la app y escribe el código de 6 dígitos. No puede usar el sistema hasta activarla. La base de datos también lo exige: sin ella, ningún permiso funciona. <em>Recordar este equipo</em> sigue disponible (30 días sin pedir el código en ese equipo). Si alguien pierde el teléfono, entra con un código de recuperación y la vuelve a activar.</>,
            <><strong>Facturas y cotizaciones emitidas no se alteran.</strong> Una factura que ya no está en Borrador no puede cambiar sus líneas, cliente, NCF, fechas, moneda, tasa ni montos — ni desde la pantalla ni por ninguna otra vía, porque lo bloquea la propia base de datos. Sí se puede: registrar cobros, anularla, marcarla enviada, asignar responsable de cobro y cambiar los datos bancarios del pie. Una cotización solo cambia sus líneas en Borrador o en Negociación. Para corregir una factura emitida: anulación o nota de crédito.</>,
        ]}
      />
    ),
  },
];

const QUICK_TOPICS = [
  "moneda diferente",
  "tasa",
  "tarjeta",
  "retención",
  "transferencia",
  "comisión",
  "anular",
  "PDF",
  "categoría",
  "sobregiro",
];

function SectionCard({ s, words }: { s: Section; words: string[] }) {
  const Icon = s.icon;
  // Si el nombre del módulo coincide, se muestra completo.
  const titleHit = words.length > 0 && matches(`${s.label} ${s.summary}`, words);
  return (
    <Card id={s.id} className="scroll-mt-20">
      <div className="flex flex-col gap-3">
        <div className="flex items-center gap-3">
          <IconBadge icon={<Icon size={18} />} tone={s.tone} size="md" />
          <div>
            <h2 className="text-base font-semibold text-brand-text">{s.label}</h2>
            <p className="text-xs text-brand-muted">{s.summary}</p>
          </div>
        </div>
        <SearchCtx.Provider value={titleHit ? [] : words}>
          <div className="flex flex-col gap-3">{titleHit ? s.content : filterContent(s.content, words)}</div>
        </SearchCtx.Provider>
      </div>
    </Card>
  );
}

export default function HelpPage() {
  const [query, setQuery] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);

  // Enlaces directos (/help#bancos) abren ese tema.
  useEffect(() => {
    function fromHash() {
      const id = window.location.hash.slice(1);
      if (SECTIONS.some((s) => s.id === id)) {
        setOpenId(id);
        setQuery("");
      }
    }
    fromHash();
    window.addEventListener("hashchange", fromHash);
    return () => window.removeEventListener("hashchange", fromHash);
  }, []);

  const words = useMemo(
    () => norm(query).split(/\s+/).filter((w) => w.length > 1 && !STOP.has(w)),
    [query],
  );
  const index = useMemo(
    () =>
      SECTIONS.map((s) => ({
        title: `${s.label} ${s.summary}`,
        units: contentUnits(s.content).map(nodeText),
      })),
    [],
  );
  // Un módulo aparece si su nombre coincide o si algún párrafo o punto tiene todas las palabras.
  const results = words.length
    ? SECTIONS.filter((_, i) => matches(index[i].title, words) || index[i].units.some((t) => matches(t, words)))
    : [];
  const open = SECTIONS.find((s) => s.id === openId) ?? null;
  const openIndex = open ? SECTIONS.indexOf(open) : -1;

  function openSection(id: string | null) {
    setOpenId(id);
    setQuery("");
    history.replaceState(null, "", id ? `#${id}` : window.location.pathname);
    window.scrollTo({ top: 0 });
  }

  return (
    <main className="flex flex-1 flex-col gap-5 p-4 md:p-8">
      <div className="flex flex-col gap-3">
        <div>
          <h1 className="text-xl font-semibold text-brand-primary">Manual del sistema</h1>
          <p className="text-sm text-brand-muted">
            Busca un tema o elige un módulo. Las explicaciones largas se abren con <em>Ver más</em>.
          </p>
        </div>
        <div className="relative max-w-2xl">
          <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-brand-muted" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar en el manual: tasa, tarjeta, retención, cobro, transferencia…"
            aria-label="Buscar en el manual"
            className="w-full rounded-[var(--radius-md)] border border-brand-border bg-brand-surface py-2.5 pl-9 pr-9 text-sm text-brand-text outline-none placeholder:text-brand-muted focus:border-brand-accent focus:ring-2 focus:ring-brand-accent-light"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label="Borrar búsqueda"
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-brand-muted hover:text-brand-text"
            >
              <X size={15} />
            </button>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <span className="text-brand-muted">Temas frecuentes:</span>
          {QUICK_TOPICS.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setQuery(t)}
              className={`rounded-full border px-2.5 py-0.5 ${
                norm(query) === norm(t)
                  ? "border-brand-accent bg-brand-accent-light font-medium text-brand-accent"
                  : "border-brand-border text-brand-muted hover:text-brand-text"
              }`}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-col gap-6 md:flex-row md:items-start">
        <aside className="hidden w-full shrink-0 md:sticky md:top-20 md:block md:w-60">
          <nav className="flex flex-col gap-0.5 rounded-[var(--radius-lg)] border border-brand-border bg-brand-surface p-2 shadow-[var(--shadow-sm)]">
            <button
              type="button"
              onClick={() => openSection(null)}
              className={`rounded-[var(--radius-md)] px-2 py-1.5 text-left text-xs font-semibold uppercase tracking-wide ${
                !open && !words.length ? "text-brand-accent" : "text-brand-muted hover:text-brand-text"
              }`}
            >
              Todos los temas
            </button>
            {SECTIONS.map((s) => {
              const Icon = s.icon;
              const active = open?.id === s.id && !words.length;
              const hit = words.length > 0 && results.includes(s);
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => openSection(s.id)}
                  className={`flex items-center gap-2.5 rounded-[var(--radius-md)] px-2 py-1.5 text-left text-sm font-medium transition-colors ${
                    active ? "bg-brand-accent-light text-brand-accent" : "text-brand-text hover:bg-brand-surface-hover"
                  } ${words.length > 0 && !hit ? "opacity-40" : ""}`}
                >
                  <IconBadge icon={<Icon size={15} />} tone={s.tone} size="sm" />
                  <span className="truncate">{s.label}</span>
                </button>
              );
            })}
          </nav>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col gap-4">
          {words.length > 0 ? (
            <>
              <p className="text-sm text-brand-muted">
                {results.length === 0
                  ? `No hay temas con “${query}”. Prueba con otra palabra (ej. tasa, cobro, tarjeta).`
                  : `${results.length} ${results.length === 1 ? "módulo habla" : "módulos hablan"} de “${query}”. Solo se muestran los puntos que lo mencionan.`}
              </p>
              {results.map((s) => (
                <SectionCard key={s.id} s={s} words={words} />
              ))}
            </>
          ) : open ? (
            <>
              <button
                type="button"
                onClick={() => openSection(null)}
                className="inline-flex w-fit items-center gap-1 text-sm text-brand-accent hover:underline"
              >
                <ChevronLeft size={15} /> Todos los temas
              </button>
              <SectionCard s={open} words={[]} />
              <div className="flex justify-between gap-2 text-sm">
                {openIndex > 0 ? (
                  <button type="button" onClick={() => openSection(SECTIONS[openIndex - 1].id)} className="inline-flex items-center gap-1 text-brand-accent hover:underline">
                    <ChevronLeft size={15} /> {SECTIONS[openIndex - 1].label}
                  </button>
                ) : (
                  <span />
                )}
                {openIndex < SECTIONS.length - 1 && (
                  <button type="button" onClick={() => openSection(SECTIONS[openIndex + 1].id)} className="inline-flex items-center gap-1 text-brand-accent hover:underline">
                    {SECTIONS[openIndex + 1].label} <ChevronRight size={15} />
                  </button>
                )}
              </div>
            </>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {SECTIONS.map((s) => {
                const Icon = s.icon;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => openSection(s.id)}
                    className="flex items-start gap-3 rounded-[var(--radius-lg)] border border-brand-border bg-brand-surface p-4 text-left shadow-[var(--shadow-sm)] transition-colors hover:border-brand-accent"
                  >
                    <IconBadge icon={<Icon size={18} />} tone={s.tone} size="md" />
                    <span className="min-w-0">
                      <span className="block text-sm font-semibold text-brand-text">{s.label}</span>
                      <span className="block text-xs text-brand-muted">{s.summary}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
