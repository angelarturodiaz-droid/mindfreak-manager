/**
 * Franja «AMBIENTE DE PRUEBAS» (24-dic-2026). Sale solo cuando la app está conectada a la base de pruebas
 * («mindfreak-pruebas»), para que nadie confunda esa copia con el sistema real. En la base real no aparece nunca.
 */
const TEST_PROJECT_REF = "yunredaufxpnluecfxce";

export function isTestEnvironment(): boolean {
  return (
    process.env.NEXT_PUBLIC_APP_ENV === "pruebas" ||
    (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").includes(TEST_PROJECT_REF)
  );
}

export function EnvironmentBanner() {
  if (!isTestEnvironment()) return null;
  return (
    <div
      role="status"
      className="sticky top-0 z-[70] w-full bg-brand-warning px-3 py-1 text-center text-xs font-semibold tracking-wide text-white"
    >
      AMBIENTE DE PRUEBAS · lo que hagas aquí no afecta el sistema real
    </div>
  );
}
