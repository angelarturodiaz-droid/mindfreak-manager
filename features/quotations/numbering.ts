/**
 * Número de la próxima cotización (COT-NNNN).
 *
 * Toma el número más alto que ya existe y le suma 1 (parseado como número, no como texto, para que no falle
 * con huecos ni con más de 9999). Si la empresa fijó «Próxima cotización desde el número» (22-dic-2026,
 * migración 109) y ese número es mayor, se usa ese: así se sigue la numeración de antes del sistema.
 */
export function nextQuotationNumber(existing: readonly string[], startNumber: number | null | undefined): string {
  const maxNum = existing.reduce((max, raw) => {
    const n = parseInt(String(raw).replace(/\D/g, ""), 10);
    return Number.isFinite(n) && n > max ? n : max;
  }, 0);
  const start = startNumber && Number.isFinite(startNumber) && startNumber > 0 ? Math.floor(startNumber) : 1;
  return formatQuotationNumber(Math.max(maxNum + 1, start));
}

export function formatQuotationNumber(n: number): string {
  return `COT-${String(n).padStart(4, "0")}`;
}
