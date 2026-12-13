"use client";

import type { ReactNode } from "react";
import { Check } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { formatMoney } from "@/lib/utils/money";
import { EXPENSE_FISCAL_STATUS_LABELS, EXPENSE_FISCAL_STATUS_TONE } from "@/features/fiscal/expense-labels";
import type { ExpenseFiscalSummary } from "./expense-fiscal-fields";

/**
 * Resumen del gasto mientras se llena el formulario (13-dic). En pantalla grande queda fijo a la
 * derecha con el botón de guardar, para no tener que bajar hasta el final; en el celular va abajo.
 * Solo muestra lo que ya calcula el formulario: al guardar, el servidor lo vuelve a calcular.
 */
export function ExpenseSummaryPanel({
  summary,
  payment,
  error,
  steps,
  current,
  onGo,
  children,
}: {
  summary: ExpenseFiscalSummary | null;
  /** Texto de cómo se paga (ej. «Se paga ahora con: Tarjeta QIK» o «Queda pendiente de pago»). */
  payment: string;
  error?: string | null;
  /** Lista de pasos para saltar entre ellos (13-dic, pasos plegables). */
  steps?: { n: number; title: string; done: boolean; warn: boolean }[];
  current?: number | null;
  onGo?: (n: number) => void;
  /** Botones (Crear gasto / Cancelar). */
  children: ReactNode;
}) {
  const s = summary;
  const cur = s?.currency ?? "DOP";
  const assumed = s?.foreign && s.foreign.mode === "ASSUMED" ? s.foreign.isr : 0;
  const extItbis = s?.foreign?.itbisAssumed ?? 0;

  return (
    <aside
      aria-label="Resumen del gasto"
      className="flex flex-col gap-3 rounded-[var(--radius-lg)] border border-brand-border bg-brand-surface p-4 shadow-[var(--shadow-sm)] lg:sticky lg:top-4"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-brand-text">Resumen</h2>
        {s?.status && (
          <Badge tone={s.foreignReview && s.foreign ? "info" : EXPENSE_FISCAL_STATUS_TONE[s.status]}>
            {s.loading
              ? "Calculando…"
              : s.foreignReview && s.foreign
                ? "Ajuste manual"
                : EXPENSE_FISCAL_STATUS_LABELS[s.status]}
          </Badge>
        )}
      </div>

      <dl className="flex flex-col gap-1.5 text-sm">
        <Row label="Subtotal" value={formatMoney(s?.subtotal ?? 0, cur)} />
        <Row label="Impuesto" value={formatMoney(s?.tax ?? 0, cur)} />
        <Row label="Total de la factura" value={formatMoney(s?.total ?? 0, cur)} strong />
        {(s?.isrWithheld ?? 0) > 0 && <Row label="ISR retenido" value={`− ${formatMoney(s!.isrWithheld, cur)}`} danger />}
        {(s?.itbisWithheld ?? 0) > 0 && (
          <Row label="ITBIS retenido" value={`− ${formatMoney(s!.itbisWithheld, cur)}`} danger />
        )}
        <div className="mt-1 flex items-baseline justify-between gap-3 border-t border-brand-border pt-2">
          <dt className="font-semibold text-brand-text">Se le paga al proveedor</dt>
          <dd className="text-base font-semibold tabular-nums text-brand-primary">
            {formatMoney(s?.netPayable ?? 0, cur)}
          </dd>
        </div>
        {(assumed > 0 || extItbis > 0) && (
          <p className="text-xs text-brand-muted">
            Mindfreak paga aparte a la DGII {formatMoney(assumed + extItbis, cur)}
            {assumed > 0 && extItbis > 0 ? " (ISR + ITBIS del exterior)" : assumed > 0 ? " de ISR" : " de ITBIS del exterior"}.
          </p>
        )}
        {s?.foreignReview && !s.foreign && (
          <p className="text-xs text-brand-warning">Pago al exterior: elige la tasa de ISR en el paso 3.</p>
        )}
        {s?.blocked && <p className="text-xs text-brand-danger">Así como está, el gasto no se podrá guardar (paso 3).</p>}
      </dl>

      <p className="rounded-[var(--radius-md)] bg-brand-surface-hover px-3 py-2 text-xs text-brand-muted">{payment}</p>

      {steps && steps.length > 0 && (
        <nav aria-label="Pasos del formulario">
          <ol className="flex flex-col gap-0.5 text-sm">
            {steps.map((st) => (
              <li key={st.n}>
                <button
                  type="button"
                  onClick={() => onGo?.(st.n)}
                  aria-current={current === st.n ? "step" : undefined}
                  className={`flex w-full items-center gap-2 rounded-[var(--radius-md)] px-2 py-1 text-left hover:bg-brand-surface-hover ${
                    current === st.n ? "bg-brand-accent-light font-medium text-brand-text" : "text-brand-muted"
                  }`}
                >
                  <span
                    aria-hidden
                    className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold ${
                      st.warn
                        ? "bg-brand-warning-bg text-brand-warning"
                        : st.done
                          ? "bg-brand-success-bg text-brand-success"
                          : "bg-brand-accent-light text-brand-accent"
                    }`}
                  >
                    {st.warn ? "!" : st.done ? <Check size={12} strokeWidth={3} /> : st.n}
                  </span>
                  <span className="truncate">{st.title}</span>
                  {st.warn && <span className="ml-auto shrink-0 text-xs text-brand-warning">falta</span>}
                </button>
              </li>
            ))}
          </ol>
        </nav>
      )}

      {error && <p className="text-sm text-brand-danger">{error}</p>}

      <div className="flex flex-wrap items-center gap-2">{children}</div>
    </aside>
  );
}

function Row({ label, value, strong, danger }: { label: string; value: string; strong?: boolean; danger?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className={strong ? "font-medium text-brand-text" : "text-brand-muted"}>{label}</dt>
      <dd className={`tabular-nums ${danger ? "text-brand-danger" : "text-brand-text"} ${strong ? "font-medium" : ""}`}>
        {value}
      </dd>
    </div>
  );
}
