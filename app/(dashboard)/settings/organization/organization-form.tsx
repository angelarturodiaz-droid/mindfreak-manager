"use client";

import { useActionState } from "react";
import { updateOrganizationAction, type ActionState } from "@/features/settings/actions";
import { Input, Select } from "@/components/ui/field";
import { Button } from "@/components/ui/button";
import { FIELD_HINTS } from "@/lib/ui/field-hints";

const initialState: ActionState = { error: null };

export function OrganizationForm({
  company,
  currencies,
  currencyLocked,
  quotationStartNumber = null,
  nextQuotation,
}: {
  currencies: { code: string; name: string }[];
  /** Ya hay documentos o movimientos: la moneda funcional no se puede cambiar. */
  currencyLocked: boolean;
  /** «Próxima cotización desde el número» (migración 109). */
  quotationStartNumber?: number | null;
  /** Número que tendrá la próxima cotización, ya calculado. */
  nextQuotation?: string;
  company: {
    legal_name: string | null;
    tax_id: string | null;
    address: string | null;
    phone: string | null;
    email: string | null;
    base_currency: string;
  };
}) {
  const [state, formAction, pending] = useActionState(updateOrganizationAction, initialState);

  return (
    <form action={formAction} className="max-w-md space-y-4">
      <Input label="Nombre legal" name="legal_name" defaultValue={company.legal_name ?? ""} />
      <Input label="RNC" name="tax_id" defaultValue={company.tax_id ?? ""} />
      <Input label="Dirección" name="address" defaultValue={company.address ?? ""} />

      <div className="grid grid-cols-2 gap-3">
        <Input label="Teléfono" name="phone" defaultValue={company.phone ?? ""} />
        <Input label="Correo" name="email" type="email" defaultValue={company.email ?? ""} />
      </div>

      <Select
        label="Moneda base (funcional)"
        name="base_currency"
        defaultValue={company.base_currency}
        disabled={currencyLocked}
        info={FIELD_HINTS.functionalCurrency}
        hint={
          currencyLocked
            ? "Ya hay documentos o movimientos registrados: la moneda funcional no se puede cambiar."
            : "Usada para consolidar reportes, dashboard y rentabilidad. Las monedas se administran en Monedas y tasas."
        }
      >
        {(currencies.some((c) => c.code === company.base_currency)
          ? currencies
          : [{ code: company.base_currency, name: company.base_currency }, ...currencies]
        ).map((c) => (
          <option key={c.code} value={c.code}>
            {c.code} — {c.name}
          </option>
        ))}
      </Select>
      {currencyLocked && <input type="hidden" name="base_currency" value={company.base_currency} />}

      <fieldset className="space-y-2 rounded-[var(--radius-md)] border border-brand-border p-3">
        <legend className="px-1 text-sm font-semibold text-brand-text">Numeración de cotizaciones</legend>
        <Input
          label="Próxima cotización desde el número"
          name="quotation_start_number"
          type="number"
          min={1}
          max={999999}
          step={1}
          inputMode="numeric"
          placeholder="Ej. 135"
          defaultValue={quotationStartNumber ?? ""}
          info="Sirve para seguir la numeración que usabas antes del sistema. Si escribes 135, la próxima cotización será la COT-0135 y después sigue 0136, 0137… Si ya hay una cotización con un número mayor, sigue después de esa. Déjalo vacío para empezar en COT-0001."
          hint={nextQuotation ? `Hoy, la próxima cotización sería la ${nextQuotation}.` : undefined}
        />
      </fieldset>

      {state.error && <p className="text-sm text-brand-danger">{state.error}</p>}

      <Button type="submit" loading={pending}>
        Guardar cambios
      </Button>
    </form>
  );
}
