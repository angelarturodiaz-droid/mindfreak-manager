/**
 * Pagos al exterior con tasa elegida e impuesto asumido (migración 108, 13-dic-2026).
 *
 * El contador pidió que los pagos al exterior queden en revisión manual (no fijar 27 %). Cuando el motor fiscal
 * responde «Pago al exterior – revisión», el formulario del gasto deja elegir:
 * - la tasa de ISR (15 % servicios digitales/software/publicidad digital, 27 % general, 0 % u otra por convenio);
 * - si se DESCUENTA al proveedor (se le paga el neto) o la ASUME Mindfreak (la plataforma cobra el total);
 * - opcional: el ITBIS de servicios del exterior (18 %) asumido por Mindfreak (apagado por defecto).
 *
 * El ISR se calcula sobre el valor de la factura sin ITBIS (subtotal), como lo usual. Funciones puras: el servidor
 * vuelve a calcular todo (el navegador nunca decide los montos). No cambia evaluateFiscal ni las reglas: es un ajuste
 * manual estructurado (estado «Ajustado manualmente»), guardado en fiscal_snapshot.foreign_retention.
 */

export type ForeignRetentionMode = "WITHHELD" | "ASSUMED";

export const FOREIGN_ISR_OPTIONS = [
  { value: "15", label: "15 % — servicios digitales, software, publicidad digital, regalías, almacenamiento de datos" },
  { value: "27", label: "27 % — regla general de pagos al exterior" },
  { value: "0", label: "0 % — no aplica (exento o convenio)" },
  { value: "OTHER", label: "Otra tasa (convenio para evitar doble tributación)" },
] as const;

export const FOREIGN_ITBIS_RATE = 18;

export type ForeignRetentionChoice = {
  rate: number;
  mode: ForeignRetentionMode;
  itbis: boolean;
  note: string;
};

const r2 = (v: number) => Math.round(v * 100) / 100;

/** Lee la elección del formulario. null = no se eligió (el gasto queda «Por revisar» como antes). */
export function parseForeignRetention(get: (key: string) => string): { choice: ForeignRetentionChoice | null; error: string | null } {
  const rateKey = get("ext_rate").trim();
  if (!rateKey) return { choice: null, error: null };
  let rate: number;
  if (rateKey === "OTHER") {
    const raw = get("ext_rate_other").replace(",", ".").trim();
    rate = Number(raw);
    if (!raw || !Number.isFinite(rate) || rate < 0 || rate > 100) {
      return { choice: null, error: "Escribe la otra tasa de ISR (entre 0 y 100 %)." };
    }
  } else {
    rate = Number(rateKey);
    if (!Number.isFinite(rate)) return { choice: null, error: "Elige una tasa de ISR válida." };
  }
  const modeRaw = get("ext_mode").trim();
  const mode: ForeignRetentionMode = modeRaw === "ASSUMED" ? "ASSUMED" : "WITHHELD";
  const itbis = get("ext_itbis") === "on" || get("ext_itbis") === "true";
  const note = get("ext_note").trim().slice(0, 300);
  return { choice: { rate: r2(rate), mode, itbis, note }, error: null };
}

export type ForeignRetentionAmounts = {
  isr: number;
  itbisAssumed: number;
  isrWithheld: number;
  totalWithheld: number;
  netPayable: number;
  /** Costo extra para Mindfreak (ISR asumido; el ITBIS asumido se informa aparte). */
  extraCost: number;
};

export function computeForeignRetention(
  choice: Pick<ForeignRetentionChoice, "rate" | "mode" | "itbis">,
  amounts: { subtotal: number; total: number },
): ForeignRetentionAmounts {
  const subtotal = Math.max(0, amounts.subtotal);
  const total = Math.max(0, amounts.total);
  const isr = r2(subtotal * (choice.rate / 100));
  const itbisAssumed = choice.itbis ? r2(subtotal * (FOREIGN_ITBIS_RATE / 100)) : 0;
  if (choice.mode === "ASSUMED") {
    return { isr, itbisAssumed, isrWithheld: 0, totalWithheld: 0, netPayable: r2(total), extraCost: isr };
  }
  const withheld = Math.min(isr, total);
  return { isr, itbisAssumed, isrWithheld: withheld, totalWithheld: withheld, netPayable: r2(total - withheld), extraCost: 0 };
}

export function foreignRetentionReason(choice: ForeignRetentionChoice): string {
  const who = choice.mode === "ASSUMED" ? "asumido por Mindfreak (no se descuenta al proveedor)" : "descontado al proveedor";
  const itbis = choice.itbis ? `; ITBIS de servicios del exterior ${FOREIGN_ITBIS_RATE} % asumido por Mindfreak` : "";
  const note = choice.note ? `. Nota: ${choice.note}` : "";
  return `Pago al exterior: ISR ${choice.rate} % ${who}${itbis}${note}`;
}

type Columns = {
  fiscal_status: string;
  isr_rate: number;
  isr_base_pct: number;
  itbis_retention_pct: number;
  isr_withheld: number;
  itbis_withheld: number;
  total_withheld: number;
  net_payable: number;
  fiscal_snapshot: Record<string, unknown>;
};

/** Aplica la elección a las columnas fiscales que se guardan (solo para «Pago al exterior – revisión»). */
export function applyForeignRetention<C extends Columns>(
  columns: C,
  choice: ForeignRetentionChoice,
  amounts: { subtotal: number; total: number },
): C {
  const a = computeForeignRetention(choice, amounts);
  const reason = foreignRetentionReason(choice);
  return {
    ...columns,
    fiscal_status: "OVERRIDDEN",
    isr_rate: choice.rate,
    isr_base_pct: 100,
    itbis_retention_pct: 0,
    isr_withheld: a.isrWithheld,
    itbis_withheld: 0,
    total_withheld: a.totalWithheld,
    net_payable: a.netPayable,
    fiscal_snapshot: {
      ...columns.fiscal_snapshot,
      status: "OVERRIDDEN",
      message:
        choice.mode === "ASSUMED"
          ? `Pago al exterior: ISR ${choice.rate} % asumido por Mindfreak. Al proveedor se le paga el total.`
          : `Pago al exterior: ISR ${choice.rate} % descontado al proveedor.`,
      foreign_retention: {
        rate: choice.rate,
        mode: choice.mode,
        isr: a.isr,
        itbis: choice.itbis,
        itbis_rate: choice.itbis ? FOREIGN_ITBIS_RATE : 0,
        itbis_assumed: a.itbisAssumed,
        note: choice.note || null,
        reason,
        base: "subtotal",
      },
    },
  };
}

/** ¿El tratamiento calculado es un pago al exterior en revisión (donde se elige la tasa)? */
export function isForeignReview(res: { operationType: string; status: string }): boolean {
  return res.operationType === "PAGO_EXTERIOR" && res.status === "REVIEW";
}
