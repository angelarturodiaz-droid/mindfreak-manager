"use client";

import { useActionState, useTransition, type FormEvent } from "react";
import { updateExpenseAction, type ActionState } from "@/features/expenses/actions";
import { PAYMENT_METHODS, PAYMENT_METHOD_LABELS } from "@/features/payments/schema";
import { Input, Select } from "@/components/ui/field";
import { SearchSelect } from "@/components/ui/search-select";
import { MoneyInput } from "@/components/ui/money-input";
import { MissingDataDialog } from "@/components/ui/missing-data-dialog";
import { CurrencyExchangeFields } from "@/components/ui/currency-exchange-fields";
import type { RateHistory } from "@/components/payments/foreign-payment-block";
import { Button } from "@/components/ui/button";
import { ExpenseFiscalFields } from "@/components/fiscal/expense-fiscal-fields";
import { FormSection, FormFooter } from "@/components/payments/form-section";

const initialState: ActionState = { error: null };

type Option = { id: string; name: string };
type ProjectOption = { id: string; number: string; name: string };
type ServiceTypeOption = { id: string; name: string; category_id: string; fiscal_classification_id: string | null };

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
  const impliedPercent =
    expense.subtotal > 0 ? Math.round((expense.tax / expense.subtotal) * 10000) / 100 : 0;

  // Envío sin el reinicio automático de React 19 (13-dic): si sale un error, lo escrito se queda.
  const [, startTransition] = useTransition();
  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    startTransition(() => formAction(fd));
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-6">
      <FormSection step={1} title="Qué es y a quién" cols={2}>
        <div className="sm:col-span-2">
          <Input label="Descripción" name="description" required defaultValue={expense.description} />
        </div>
        <SearchSelect
          label="Proveedor"
          name="supplier_id"
          defaultValue={expense.supplier_id ?? ""}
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
      </FormSection>

      <FormSection step={2} title="Monto" cols={2}>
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
        <Input label="Impuesto (%)" name="tax_percent" type="number" step="0.01" min="0" defaultValue={impliedPercent} />
        <Select label="Método de pago" name="payment_method" defaultValue={expense.payment_method ?? ""} info="Cómo se le paga o se le pagará. Los pagos se registran con «Registrar pago»."> 
          <option value="">Sin especificar</option>
          {PAYMENT_METHODS.map((m) => (
            <option key={m} value={m}>
              {PAYMENT_METHOD_LABELS[m]}
            </option>
          ))}
        </Select>
      </FormSection>

      <FormSection step={3} title="Impuestos y retención" cols={2}>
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
          />
        </div>
      </FormSection>

      <MissingDataDialog state={state} />

      <FormFooter error={state.error}>
        <Button type="submit" loading={pending}>
          Guardar cambios
        </Button>
      </FormFooter>
    </form>
  );
}
