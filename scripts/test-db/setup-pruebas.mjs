#!/usr/bin/env node
/**
 * Prepara la BASE DE PRUEBAS (proyecto «mindfreak-pruebas», 24-dic-2026).
 *
 *   1. Si la base está vacía, le aplica TODAS las migraciones de supabase/migrations, en orden
 *      (misma estructura que la base real: tablas, reglas de seguridad, funciones).
 *   2. Le copia SOLO LA CONFIGURACIÓN desde un respaldo descomprimido (database/tables/*.json):
 *      empresa, roles y permisos, impuestos, monedas, términos de pago, categorías, catálogo de servicios,
 *      clasificaciones y reglas fiscales, tipos de servicio, catálogo de bancos y ajustes.
 *      NO copia clientes, proveedores, cotizaciones, facturas, gastos, bancos, pagos ni usuarios.
 *   3. Marca la base como ambiente de PRUEBAS (DEVELOPMENT) para que nunca se pueda declarar Go-Live en ella.
 *
 * Uso (en la Terminal de la Mac, dentro de la carpeta del proyecto):
 *   TEST_DB_URL='<cadena «Session pooler» de mindfreak-pruebas>' \
 *     node scripts/test-db/setup-pruebas.mjs "<carpeta del respaldo descomprimido>"
 *
 * Seguridad: se niega a correr si la cadena apunta a la base REAL. La cadena (con la contraseña) la escribes tú
 * en tu Terminal; no se guarda en ningún archivo.
 */
import postgres from "postgres";
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const PROD_REF = "hcospysvvwdfndihmemb"; // base REAL: prohibida
const TEST_REF = "yunredaufxpnluecfxce"; // base de PRUEBAS

/** Tablas de configuración, en orden de dependencias. */
export const CONFIG_TABLES = [
  "companies",
  "settings",
  "currency_settings",
  "currencies",
  "exchange_rates",
  "tax_rates",
  "payment_terms",
  "roles",
  "permissions",
  "role_permissions",
  "expense_categories",
  "service_categories",
  "services",
  "fiscal_classifications",
  "supplier_service_types",
  "fiscal_rules",
  "bank_catalog",
  "reminder_settings",
  "retention_letter_settings",
  "survey_settings",
  "survey_questions",
  "asset_types",
  "asset_locations",
  "directory_tags",
  "directory_zones",
  "system_environment",
];

const here = dirname(fileURLToPath(import.meta.url));
const MIGRATIONS_DIR = join(here, "..", "..", "supabase", "migrations");

function fail(msg) {
  console.error(`\n✖ ${msg}\n`);
  process.exit(1);
}

async function main() {
  const url = process.env.TEST_DB_URL ?? "";
  const backupDir = process.argv[2];
  if (!url) fail("Falta TEST_DB_URL (la cadena de conexión «Session pooler» de mindfreak-pruebas).");
  if (url.includes(PROD_REF)) fail("¡Esa cadena es de la base REAL! Este programa solo trabaja con la base de pruebas.");
  const local = process.env.ALLOW_LOCAL_DB === "1" && /@(localhost|127\.0\.0\.1)|host=\/tmp/.test(url);
  if (!url.includes(TEST_REF) && !local) fail(`La cadena no es de la base de pruebas (${TEST_REF}). Revisa que copiaste la de «mindfreak-pruebas».`);
  if (!backupDir || !existsSync(join(backupDir, "database", "tables"))) {
    fail("Indica la carpeta del respaldo DESCOMPRIMIDO (la que tiene database/tables/).");
  }

  const sql = postgres(url, { max: 1, prepare: false, onnotice: () => {}, connect_timeout: 20 });
  try {
    // 1. Estructura
    const [{ ok: hasSchema }] = await sql`select to_regclass('public.companies') is not null as ok`;
    if (hasSchema) {
      console.log("• La base ya tiene la estructura: no se aplican migraciones.");
    } else {
      const files = readdirSync(MIGRATIONS_DIR).filter((f) => f.endsWith(".sql")).sort();
      console.log(`• Aplicando ${files.length} migraciones…`);
      for (const f of files) {
        const text = readFileSync(join(MIGRATIONS_DIR, f), "utf8");
        try {
          await sql.begin((tx) => tx.unsafe(text));
        } catch (e) {
          fail(`La migración ${f} falló: ${e.message}`);
        }
        process.stdout.write(".");
      }
      console.log("\n  ✔ Estructura lista.");
    }

    // 2. Configuración
    const [{ n: users }] = await sql`select count(*)::int as n from public.profiles`;
    const [{ n: companies }] = await sql`select count(*)::int as n from public.companies`;
    if (companies > 0) fail("La base de pruebas ya tiene una empresa cargada: no se vuelve a copiar la configuración.");
    if (users === 0) {
      // Roles y permisos de ejemplo que crean las migraciones: se reemplazan por los reales del respaldo.
      await sql.begin(async (tx) => {
        await tx`delete from public.role_permissions`;
        await tx`delete from public.user_roles`;
        await tx`delete from public.permissions`;
        await tx`delete from public.roles`;
      });
    }

    const loadSet = new Set(CONFIG_TABLES);
    console.log("• Copiando la configuración…");
    for (const t of CONFIG_TABLES) {
      const file = join(backupDir, "database", "tables", `${t}.json`);
      if (!existsSync(file)) {
        console.log(`  - ${t}: no está en el respaldo (se omite)`);
        continue;
      }
      const rows = JSON.parse(readFileSync(file, "utf8"));
      if (!Array.isArray(rows) || rows.length === 0) {
        console.log(`  - ${t}: 0 filas`);
        continue;
      }
      const cols = (
        await sql`
          select a.attname as name from pg_attribute a
          where a.attrelid = ${"public." + t}::regclass and a.attnum > 0 and not a.attisdropped and a.attgenerated = ''
          order by a.attnum`
      ).map((r) => r.name);
      // Columnas que apuntan a tablas que NO se copian (usuarios): se dejan vacías.
      const nullCols = (
        await sql`
          select a.attname as name, c.confrelid::regclass::text as ref
          from pg_constraint c join pg_attribute a on a.attrelid = c.conrelid and a.attnum = c.conkey[1]
          where c.contype = 'f' and c.conrelid = ${"public." + t}::regclass`
      )
        .filter((r) => !loadSet.has(r.ref.replace(/^public\./, "")))
        .map((r) => r.name);
      const clean = rows.map((r) => {
        const o = {};
        for (const c of cols) if (c in r) o[c] = nullCols.includes(c) ? null : r[c];
        if (t === "system_environment") Object.assign(o, { environment: "DEVELOPMENT", go_live_at: null, go_live_by: null, cleanup_locked: false });
        return o;
      });
      const present = cols.filter((c) => clean.some((r) => c in r));
      const list = present.map((c) => `"${c}"`).join(", ");
      await sql.unsafe(
        `insert into public."${t}" (${list}) select ${list} from json_populate_recordset(null::public."${t}", ($1::text)::json) on conflict do nothing`,
        [JSON.stringify(clean)],
      );
      console.log(`  ✔ ${t}: ${clean.length}`);
    }

    // 3. Ambiente de pruebas (aunque el respaldo no traiga la fila).
    await sql`
      insert into public.system_environment (company_id, environment)
      select id, 'DEVELOPMENT' from public.companies
      on conflict (company_id) do update set environment = 'DEVELOPMENT', go_live_at = null, go_live_by = null, cleanup_locked = false`;
    console.log("\n✔ Base de pruebas lista. Siguiente: crear tu usuario en Supabase (Authentication → Add user) y avisar a Claude.\n");
  } finally {
    await sql.end({ timeout: 5 });
  }
}

main().catch((e) => fail(e.message));
