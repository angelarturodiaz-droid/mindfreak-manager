# Base de pruebas — «mindfreak-pruebas» (24-dic-2026)

Copia gemela del sistema para probar cambios sin tocar los datos reales.

| | Real | Pruebas |
|---|---|---|
| Supabase | `mindfreak-manager` (hcospysvvwdfndihmemb) | `mindfreak-pruebas` (yunredaufxpnluecfxce) |
| Cloudflare Worker | `mindfreak-manager` | `mindfreak-pruebas` (`wrangler.jsonc` → `env.pruebas`) |
| Dirección | business.mindfreakevents.com | pruebas.mindfreakevents.com |
| Aviso | — | franja naranja «AMBIENTE DE PRUEBAS» y título «[PRUEBAS]» |

## 1. Estructura y configuración (una sola vez)

1. Respaldo completo reciente de la base real (Configuración → Copias de seguridad) y descomprimirlo.
2. En Supabase → mindfreak-pruebas → Project Settings → Database → **Reset database password** (anótala tú).
3. Connect → **Session pooler** → copiar la cadena y poner la contraseña en lugar de `[YOUR-PASSWORD]`.
4. En la Terminal, en la carpeta del proyecto:

```bash
npm ci
TEST_DB_URL='<cadena session pooler>' node scripts/test-db/setup-pruebas.mjs "<carpeta del respaldo descomprimido>"
```

El programa se niega a correr con la cadena de la base real. Aplica las 109 migraciones (si la base está vacía) y
copia solo la configuración (empresa, roles y permisos, impuestos, monedas, términos, categorías, catálogo,
clasificaciones y reglas fiscales, tipos de servicio, catálogo de bancos, ajustes). Marca la base como DEVELOPMENT.
Probado el 24-dic en un Postgres local: la estructura resultante es idéntica a la real (columnas, funciones,
políticas y disparadores).

## 2. Usuario

Supabase → mindfreak-pruebas → Authentication → Add user (correo y contraseña, «Auto confirm»). Claude le asigna el
rol de Administrador en la empresa. Al entrar, se activa la verificación en dos pasos.

## 3. Cloudflare

Worker nuevo **mindfreak-pruebas** conectado al mismo repositorio:
- Build command: `npx opennextjs-cloudflare build` · Deploy command: `npx opennextjs-cloudflare deploy --env pruebas`.
- Variables (las mismas que el Worker real, con los valores de la base de pruebas): `NEXT_PUBLIC_SUPABASE_URL`,
  `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY` (secreto), `APP_URL`
  (`https://pruebas.mindfreakevents.com`), `NEXT_PUBLIC_TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY` (secreto) y
  `NEXT_PUBLIC_APP_ENV=pruebas`. Las `NEXT_PUBLIC_*` también como *Build variables*. SMTP es opcional.
- Dominio: `pruebas.mindfreakevents.com`. En Turnstile, agregar ese dominio al widget.
- Supabase (pruebas) → Authentication → URL Configuration: Site URL y Redirect URL con `https://pruebas.mindfreakevents.com`.

Rama de producción del Worker **mindfreak-pruebas**: `pruebas` (Settings → Build → Branch control), con «Builds for
Preview branches» apagado. Así cada cambio va primero a pruebas:

```
git push origin main:pruebas   # 1) solo pruebas
git push origin main           # 2) después de probar, el real
```

## 4. Ensayo de la limpieza del Go-Live

Para ensayar Configuración → Preparar Go-Live en pruebas, la base se marca PRODUCTION solo durante el ensayo y luego
se devuelve a DEVELOPMENT (`update public.system_environment set environment = 'DEVELOPMENT';`). Nunca pulsar
«Declarar Go-Live» en pruebas. Ensayo hecho el 25-dic-2026: encontró el error de la migración 111 y luego salió todo
en verde.
