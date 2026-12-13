"use client";

import { useEffect, useRef, useState } from "react";
import { Globe } from "lucide-react";
import { Input, Select } from "@/components/ui/field";
import { InfoHint } from "@/components/ui/info-hint";
import { formatMoney } from "@/lib/utils/money";
import {
  FOREIGN_ISR_OPTIONS,
  FOREIGN_ITBIS_RATE,
  computeForeignRetention,
  type ForeignRetentionMode,
} from "@/features/fiscal/foreign-retention";

/**
 * Recuadro «Retención del pago al exterior» (migración 108). Aparece en el formulario del gasto cuando el
 * tratamiento sale «Pago al exterior – revisión». Los montos de aquí son una vista previa: el servidor los
 * recalcula al guardar.
 */
/** Lo elegido en el recuadro, para el resumen del formulario (null = todavía sin tasa). */
export type ForeignRetentionPreview = {
  rate: number;
  mode: ForeignRetentionMode;
  isr: number;
  itbisAssumed: number;
  netPayable: number;
} | null;

export function ForeignRetentionBox({
  subtotal,
  total,
  currency,
  onChange,
}: {
  subtotal: number;
  total: number;
  currency: string;
  onChange?: (preview: ForeignRetentionPreview) => void;
}) {
  const [rateKey, setRateKey] = useState("");
  const [other, setOther] = useState("");
  const [mode, setMode] = useState<ForeignRetentionMode>("ASSUMED");
  const [itbis, setItbis] = useState(false);

  const rate = rateKey === "OTHER" ? Number(other.replace(",", ".")) : Number(rateKey);
  const ready = rateKey !== "" && Number.isFinite(rate) && rate >= 0 && rate <= 100 && (rateKey !== "OTHER" || other !== "");
  const a = ready ? computeForeignRetention({ rate, mode, itbis }, { subtotal, total }) : null;

  // Avisa al formulario (resumen de la derecha) solo cuando cambia algo de verdad.
  const onChangeRef = useRef(onChange);
  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);
  const key = a ? `${rate}|${mode}|${a.isr}|${a.itbisAssumed}|${a.netPayable}` : "";
  useEffect(() => {
    onChangeRef.current?.(
      a ? { rate, mode, isr: a.isr, itbisAssumed: a.itbisAssumed, netPayable: a.netPayable } : null,
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `key` resume rate, mode y los montos.
  }, [key]);
  useEffect(() => () => onChangeRef.current?.(null), []);

  return (
    <div className="flex flex-col gap-3 rounded-[var(--radius-md)] border border-brand-warning/40 bg-brand-warning/5 p-3">
      <p className="inline-flex items-center gap-2 text-sm font-semibold text-brand-text">
        <Globe size={16} className="text-brand-warning" aria-hidden />
        Retención del pago al exterior
        <InfoHint
          text="Los pagos a proveedores del extranjero no se calculan solos (lo indicó el contador). Elige la tasa de ISR y quién la paga. El ISR se calcula sobre el valor de la factura sin ITBIS. Si no eliges nada, el gasto queda «Por revisar»; pero si lo pagas ahora con una cuenta o tarjeta, después no se podrá ajustar."
          label="Qué es la retención del pago al exterior"
        />
      </p>

      <Select
        label="Tasa de ISR"
        name="ext_rate"
        value={rateKey}
        onChange={(e) => setRateKey(e.target.value)}
        info="15 %: publicidad digital (Google, Meta, TikTok), licencias de software, regalías y almacenamiento de datos (Ley 30-26). 27 %: los demás pagos al exterior. 0 % u otra: solo si tu contador lo indica (exención o convenio para evitar doble tributación)."
      >
        <option value="">— Elegir después (queda «Por revisar») —</option>
        {FOREIGN_ISR_OPTIONS.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </Select>
      {rateKey === "OTHER" && (
        <Input
          label="Otra tasa (%)"
          name="ext_rate_other"
          type="number"
          step="0.01"
          min="0"
          max="100"
          value={other}
          onChange={(e) => setOther(e.currentTarget.value)}
          placeholder="Ej. 10"
        />
      )}

      {rateKey !== "" && (
        <>
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1 inline-flex items-center gap-1 text-sm font-medium text-brand-text">
              ¿Quién paga el ISR?
              <InfoHint
                text="Asume Mindfreak: la plataforma te cobra el total (lo normal con Google, Meta o un software pagado con tarjeta). Mindfreak paga el ISR a la DGII aparte; es un costo más del gasto y del proyecto. Se descuenta: le pagas al proveedor el neto (por ejemplo, un freelancer del exterior al que le transfieres)."
                label="Quién paga el ISR"
              />
            </legend>
            <label className="inline-flex items-start gap-2 text-sm text-brand-text">
              <input
                type="radio"
                name="ext_mode"
                value="ASSUMED"
                checked={mode === "ASSUMED"}
                onChange={() => setMode("ASSUMED")}
                className="mt-0.5"
              />
              <span>
                <strong>La asume Mindfreak</strong> — la plataforma cobra el total (Google, Meta, software con tarjeta)
              </span>
            </label>
            <label className="inline-flex items-start gap-2 text-sm text-brand-text">
              <input
                type="radio"
                name="ext_mode"
                value="WITHHELD"
                checked={mode === "WITHHELD"}
                onChange={() => setMode("WITHHELD")}
                className="mt-0.5"
              />
              <span>
                <strong>Se descuenta al proveedor</strong> — le pagas el neto
              </span>
            </label>
          </fieldset>

          <label className="inline-flex items-start gap-2 text-sm text-brand-text">
            <input type="checkbox" name="ext_itbis" checked={itbis} onChange={(e) => setItbis(e.currentTarget.checked)} className="mt-0.5" />
            <span>
              Registrar también el ITBIS de servicios del exterior ({FOREIGN_ITBIS_RATE} %) asumido por Mindfreak
              <InfoHint
                text="Márcalo solo si tu contador te lo indica. Hoy muchas empresas no lo pagan por Google o Meta mientras la DGII no emita el reglamento de servicios digitales."
                label="ITBIS de servicios del exterior"
              />
            </span>
          </label>

          <Input label="Nota (opcional)" name="ext_note" maxLength={300} placeholder="Ej. Factura de Google Ads de noviembre" />

          {a && (
            <div className="flex flex-col gap-1 rounded-[var(--radius-md)] bg-brand-surface px-3 py-2 text-sm">
              <div className="flex justify-between gap-3">
                <span>ISR {rate} % sobre {formatMoney(subtotal, currency)}</span>
                <span className="tabular-nums">{formatMoney(a.isr, currency)}</span>
              </div>
              {a.itbisAssumed > 0 && (
                <div className="flex justify-between gap-3">
                  <span>ITBIS del exterior asumido ({FOREIGN_ITBIS_RATE} %)</span>
                  <span className="tabular-nums">{formatMoney(a.itbisAssumed, currency)}</span>
                </div>
              )}
              <div className="flex justify-between gap-3 border-t border-brand-border pt-1 font-semibold">
                <span>Se le paga al proveedor</span>
                <span className="tabular-nums text-brand-primary">{formatMoney(a.netPayable, currency)}</span>
              </div>
              <p className="text-xs text-brand-muted">
                {mode === "ASSUMED"
                  ? `Mindfreak paga ${formatMoney(a.isr + a.itbisAssumed, currency)} a la DGII aparte (comprobante de pagos al exterior E47). Mientras no exista el reporte IR-17 en el sistema, ese pago se registra como movimiento de banco con la categoría «Impuestos».`
                  : `Los ${formatMoney(a.isr, currency)} retenidos se pagan a la DGII a nombre del proveedor (comprobante de pagos al exterior E47).`}
              </p>
            </div>
          )}
        </>
      )}
    </div>
  );
}
