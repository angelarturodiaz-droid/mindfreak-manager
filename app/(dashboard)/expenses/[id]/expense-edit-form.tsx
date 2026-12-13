"use client";

import { useActionState, useEffect, useState, useTransition, type FormEvent } from "react";
import { updateExpenseAction, type ActionState } from "@/features/expenses/actions";
import { PAYMENT_METHODS, PAYMENT_METHOD_LABELS } from "@/features/payments/schema";
import { Input, Select } from "@/components/ui/field";
import { SearchSelect } from "@/components/ui/search-select";
import { MoneyInput } from "@/components/ui/money-input";
import { MissingDataDialog } from "@/components/ui/missing-data-dialog";
import { CurrencyExchangeFields } from "@/components/ui/currency-exchange-fields";
import type { RateHistory } from "@/components/payments/foreign-payment-block";
import { Button } from "@/components/ui/button";
import { ExpenseFiscalFields, type ExpenseFiscalSummary } from "@/components/fiscal/expense-fiscal-fields";
import { FormFooter } from "@/components/payments/form-section";
import { FormStep, useFormSnapshot, useSteps, validateSteps } from "@/components/ui/form-step";
import { formatDate } from "@/lib/utils/dates";
import { formatMoney } from "@/lib/utils/money";
import { EXPENSE_FISCAL_STATUS_LABELS } from "@/features/fiscal/expense-labels";

const initialState: ActionState = { error: null };

type Option = { id: string; name: string };
type ProjectOption = { id: string; number: string; name: string };
type ServiceTypeOption = {
  id: string;
  name: string;
  category_id: string;
  fiscal_classification_id: string | null;
};

export function ExpenseEditForm({
  expense,
  categories,
  suppliers,
  projects,
  bankCatalog,
  baseCurrency,
  currencies,
  rates,
  serviceTypes = [],
  canSeeRules = false,
}: {
  expense: {
    id: string;
    category_id: string | null;
    supplier_id: string | null;
    project_id: string | null;
    expense_date: string;
    description: string;
    subtotal: number;
    tax: number;
    payment_method: string | null;
    currency: string;
    exchange_rate: number;
    payee_bank_name: string | null;
    service_type_id?: string | null;
    document_type?: string | null;
    ncf?: string | null;
  };
  categories: Option[];
  suppliers: (Option & { service_type_id?: string | null })[];
  projects: ProjectOption[];
  bankCatalog: Option[];
  baseCurrency: string;
  currencies: string[];
  /** Tasas de referencia (Configuración → Monedas y tasas). */
  rates?: RateHistory;
  serviceTypes?: ServiceTypeOption[];
  canSeeRules?: boolean;
}) {
  const updateWithId = updateExpenseAction.bind(null, expense.id);
  const [state, formAction, pending] = useActionState(updateWithId, initialState);
  const impliedPercent = expense.subtotal > 0 ? Math.round((expense.tax / expense.subtotal) * 10000) / 100 : 0;

  // Envío sin el reinicio automático de React 19 (13-dic): si sale un error, lo escrito se queda.
  const [, startTransition] = useTransition();
  // Pasos plegables (13-dic): todos cerrados con su línea de resumen; se abre solo el que se quiere cambiar.
  const { openStep, go, toggle } = useSteps(null);
  const { formRef, snap, refresh } = useFormSnapshot();
  const [summary, setSummary] = useState<ExpenseFiscalSummary | null>(null);
  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!validateSteps(e, go)) return;
    const fd = new FormData(e.currentTarget);
    startTransition(() => formAction(fd));
  }
  useEffect(() => {
    const msg = state.error;
    if (!msg) return;
    const n =
      state.field === "rate" || /subtotal|monto|moneda|impuesto|m[eé]todo de pago/i.test(msg)
        ? 2
        : /ISR|retenci|fiscal|comprobante|NCF|tipo de servicio/i.test(msg)
          ? 3
          : /descripci|fecha|proveedor|categor|proyecto|banco/i.test(msg)
            ? 1
            : null;
    if (n) go(n);
  }, [state, go]);

  const supplierName = suppliers.find((x) => x.id === (snap.supplier_id ?? expense.supplier_id))?.name;
  const projectName = projects.find((x) => x.id === (snap.project_id ?? expense.project_id))?.name;
  const description = snap.description ?? expense.description;
  const date = snap.expense_date ?? expense.expense_date;
  const curr = snap.currency || expense.currency;
  const subtotalNum =
    snap.subtotal !== undefined ? Number(String(snap.subtotal).replace(/,/g, "")) || 0 : expense.subtotal;
  const method = snap.payment_method ?? expense.payment_method ?? "";
  const serviceName = serviceTypes.find((x) => x.id === (snap.service_type_id ?? expense.service_type_id))?.name;
  const step3Warn = Boolean(summary && (summary.blocked || (summary.foreignReview && !summary.foreign)));
  const line1 = [
    description?.trim() || "Sin descripción",
    supplierName ?? "Sin proveedor",
    formatDate(date),
    projectName ?? null,
  ]
    .filter(Boolean)
    .join(" · ");
  const line2 = [
    `${formatMoney(subtotalNum, curr)} · impuesto ${snap.tax_percent ?? impliedPercent} %`,
    method ? PAYMENT_METHOD_LABELS[method as keyof typeof PAYMENT_METHOD_LABELS] : null,
  ]
    .filter(Boolean)
    .join(" · ");
  const line3 = [
    summary?.foreignReview
      ? summary.foreign
        ? `Pago al exterior: ISR ${summary.foreign.rate} % ${summary.foreign.mode === "ASSUMED" ? "asumido por Mindfreak" : "descontado al proveedor"}`
        : "Pago al exterior: falta elegir la tasa de ISR"
      : summary?.status
        ? EXPENSE_FISCAL_STATUS_LABELS[summary.status]
        : null,
    serviceName ?? null,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <form
      ref={formRef}
      noValidate
      onSubmit={onSubmit}
      onInput={refresh}
      onChange={refresh}
      className="flex flex-col gap-3"
    >
      <FormStep
        step={1}
        title="Qué es y a quién"
        collapsible
        open={openStep === 1}
        onToggle={() => toggle(1)}
        line={line1}
        done
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <Input label="Descripción" name="description" required defaultValue={expense.description} />
          </div>
          <SearchSelect
            label="Proveedor"
            name="supplier_id"
            defaultValue={expense.supplier_id ?? ""}
            onChange={refresh}
            emptyLabel="Sin proveedor (gasto general)"
            placeholder="Escribe el nombre del proveedor…"
            options={[...suppliers]
              .sort(
                (a, b) =>
                  Number(((a as { directory_status?: string }).directory_status ?? "PROVEEDOR") !== "PROVEEDOR") -
                  Number(((b as { directory_status?: string }).directory_status ?? "PROVEEDOR") !== "PROVEEDOR"),
              )
              .map((s) => {
                // Directorio (5): quien aún no es proveedor sale aparte; al guardar el gasto pasa solo a Proveedor.
                const fromDirectory =
                  (s as { directory_status?: string }).directory_status !== undefined &&
                  (s as { directory_status?: string }).directory_status !== "PROVEEDOR";
                return {
                  value: s.id,
                  label: s.name,
                  group: fromDirectory ? "Del directorio (pasa a Proveedor al guardar)" : "Proveedores",
                  detail: fromDirectory ? "Aún no es proveedor: al guardar el gasto se convierte solo" : undefined,
                };
              })}
          />
          <SearchSelect
            label="Categoría"
            name="category_id"
            defaultValue={expense.category_id ?? ""}
            onChange={refresh}
            emptyLabel="Sin categoría"
            options={categories.map((c) => ({ value: c.id, label: c.name }))}
          />
          <Input label="Fecha" name="expense_date" type="date" required defaultValue={expense.expense_date} />
          <Select label="Proyecto/Evento" name="project_id" defaultValue={expense.project_id ?? ""}>
            <option value="">Sin proyecto (gasto general de la empresa)</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.number} — {p.name}
              </option>
            ))}
          </Select>
          <Select
            label="Banco del proveedor (opcional)"
            name="payee_bank_name"
            defaultValue={expense.payee_bank_name ?? ""}
            info="A qué banco se le deposita a él. No es la cuenta desde la que tú pagas."
          >
            <option value="">Sin especificar</option>
            {expense.payee_bank_name && !bankCatalog.some((b) => b.name === expense.payee_bank_name) && (
              <option value={expense.payee_bank_name}>{expense.payee_bank_name} (no está en el catálogo)</option>
            )}
            {bankCatalog.map((b) => (
              <option key={b.id} value={b.name}>
                {b.name}
              </option>
            ))}
          </Select>
        </div>
      </FormStep>

      <FormStep
        step={2}
        title="Monto y método de pago"
        collapsible
        open={openStep === 2}
        onToggle={() => toggle(2)}
        line={line2}
        done
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <CurrencyExchangeFields
              markMissing={state.field === "rate"}
              baseCurrency={baseCurrency}
              currencies={currencies}
              defaultCurrency={expense.currency}
              defaultExchangeRate={expense.exchange_rate}
              rates={rates}
            />
          </div>
          <MoneyInput label="Subtotal" name="subtotal" min={0} required defaultValue={expense.subtotal} />
          <Input
            label="Impuesto (%)"
            name="tax_percent"
            type="number"
            step="0.01"
            min="0"
            defaultValue={impliedPercent}
          />
          <Select
            label="Método de pago"
            name="payment_method"
            defaultValue={expense.payment_method ?? ""}
            info="Cómo se le paga o se le pagará. Los pagos se registran con «Registrar pago»."
          >
            <option value="">Sin especificar</option>
            {PAYMENT_METHODS.map((m) => (
              <option key={m} value={m}>
                {PAYMENT_METHOD_LABELS[m]}
              </option>
            ))}
          </Select>
        </div>
      </FormStep>

      <FormStep
        step={3}
        title="Impuestos y retención"
        collapsible
        open={openStep === 3}
        onToggle={() => toggle(3)}
        line={line3}
        done={!step3Warn}
        warn={step3Warn}
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <ExpenseFiscalFields
              serviceTypes={serviceTypes}
              categories={categories}
              suppliers={suppliers}
              defaults={{
                supplierId: expense.supplier_id,
                serviceTypeId: expense.service_type_id,
                documentType: expense.document_type,
                ncf: expense.ncf,
              }}
              canSeeRules={canSeeRules}
              onSummary={(next) => {
                setSummary(next);
                refresh();
              }}
            />
          </div>
        </div>
      </FormStep>

      <MissingDataDialog state={state} />

      <FormFooter error={state.error}>
        <Button type="submit" loading={pending}>
          Guardar cambios
        </Button>
      </FormFooter>
    </form>
  );
}
