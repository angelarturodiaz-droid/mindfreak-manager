"use client";

import { useEffect, useState, useTransition, type FormEvent } from "react";
import { useOverdraftConfirmAction } from "@/components/ui/overdraft-confirm";
import { AccountFundsHint } from "@/components/banks/account-funds-hint";
import type { AccountFunds } from "@/features/banks/queries";
import Link from "next/link";
import { createExpenseAction, type ActionState } from "@/features/expenses/actions";
import { PAYMENT_METHODS, PAYMENT_METHOD_LABELS } from "@/features/payments/schema";
import { Input, Select } from "@/components/ui/field";
import { SearchSelect } from "@/components/ui/search-select";
import { MoneyInput } from "@/components/ui/money-input";
import { CurrencyExchangeFields } from "@/components/ui/currency-exchange-fields";
import { AccountPicker } from "@/components/payments/account-picker";
import { Button } from "@/components/ui/button";
import { formatDate, todayISO } from "@/lib/utils/dates";
import { formatMoney } from "@/lib/utils/money";
import { EXPENSE_FISCAL_STATUS_LABELS } from "@/features/fiscal/expense-labels";
import { ExpenseFiscalFields, type ExpenseFiscalSummary } from "@/components/fiscal/expense-fiscal-fields";
import { ExpenseSummaryPanel } from "@/components/fiscal/expense-summary-panel";
import { FormStep, useFormSnapshot, useSteps, validateSteps } from "@/components/ui/form-step";
import { ForeignPaymentBlock, type RateHistory } from "@/components/payments/foreign-payment-block";

const initialState: ActionState = { error: null };

type Option = { id: string; name: string };
type SupplierOption = Option & { category_id?: string | null; service_type_id?: string | null };
type ServiceTypeOption = { id: string; name: string; category_id: string; fiscal_classification_id: string | null };
type ProjectOption = { id: string; number: string; name: string };
type Account = { id: string; name: string; bank_name: string | null; type: string; currency: string };

export function NewExpenseForm({
  categories,
  suppliers,
  projects,
  accounts,
  bankCatalog,
  baseCurrency,
  currencies,
  defaultProjectId = "",
  defaultSupplierId = "",
  returnTo = null,
  funds = {},
  serviceTypes = [],
  canSeeRules = false,
  fxContext,
}: {
  categories: Option[];
  suppliers: SupplierOption[];
  projects: ProjectOption[];
  accounts: Account[];
  bankCatalog: Option[];
  baseCurrency: string;
  currencies: string[];
  /** Viene de un proyecto o proveedor: se preselecciona y al guardar/cancelar se vuelve ahí. */
  defaultProjectId?: string;
  defaultSupplierId?: string;
  returnTo?: string | null;
  /** Saldo de cada cuenta, para mostrar cuánto hay disponible en la elegida. */
  funds?: Record<string, AccountFunds>;
  /** Tipos de servicio (para el tratamiento fiscal). */
  serviceTypes?: ServiceTypeOption[];
  canSeeRules?: boolean;
  /** Moneda funcional, tolerancia y tasas de referencia (pago en moneda diferente). */
  fxContext: { functionalCurrency: string; tolerance: number; rates: RateHistory };
}) {
  const [state, formAction, pending, dialogs] = useOverdraftConfirmAction(createExpenseAction, initialState);
  const [paymentMethod, setPaymentMethod] = useState("");
  const [accountId, setAccountId] = useState("");
  // Categoría sugerida por el proveedor: se llena sola al elegirlo, salvo
  // que el usuario ya haya elegido una a mano.
  const defaultSupplier = suppliers.find((s) => s.id === defaultSupplierId);
  const [categoryId, setCategoryId] = useState(defaultSupplier?.category_id ?? "");
  const [categoryTouched, setCategoryTouched] = useState(false);
  const [suggestedFrom, setSuggestedFrom] = useState<string | null>(
    defaultSupplier?.category_id ? defaultSupplier.name : null,
  );

  // Neto a pagar y moneda (los calcula la tarjeta fiscal) y fecha del gasto,
  // para el bloque "Pago en moneda diferente".
  const [net, setNet] = useState<{ netPayable: number; currency: string } | null>(null);
  const [expenseDate, setExpenseDate] = useState(todayISO());
  const isCard = paymentMethod === "CARD";
  const account = accounts.find((a) => a.id === accountId);
  const docCurrency = net?.currency ?? baseCurrency;
  const foreign = Boolean(account && account.currency !== docCurrency);
  const relevantAccounts = accounts.filter((a) =>
    isCard ? a.type === "CREDIT_CARD" : a.type === "BANK",
  );
  const [summary, setSummary] = useState<ExpenseFiscalSummary | null>(null);

  // Envío sin el reinicio automático del formulario de React 19 (13-dic): si sale un error, todo lo
  // escrito se queda (descripción, proveedor, montos, lo elegido en el pago al exterior…).
  const [, startTransition] = useTransition();
  // Pasos plegables (13-dic): uno abierto a la vez; cerrados muestran una línea con lo llenado.
  const { openStep, visited, go, toggle } = useSteps(1);
  const { formRef, snap, refresh } = useFormSnapshot();
  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!validateSteps(e, go)) return;
    const fd = new FormData(e.currentTarget);
    startTransition(() => formAction(fd));
  }
  // Si el servidor devuelve un error, se abre el paso donde está el problema.
  useEffect(() => {
    const msg = state.error;
    if (!msg) return;
    const n =
      state.field === "rate"
        ? 2
        : state.field === "fx"
          ? 4
          : /ISR|retenci|fiscal|comprobante|NCF|tipo de servicio/i.test(msg)
            ? 3
            : /cuenta|tarjeta|sobregiro|fondos|disponible/i.test(msg)
              ? 4
              : /subtotal|monto|moneda|impuesto/i.test(msg)
                ? 2
                : /descripci|fecha|proveedor|categor|proyecto/i.test(msg)
                  ? 1
                  : null;
    if (n) go(n);
  }, [state, go]);


  // Resumen de una línea de cada paso cerrado, y si está completo.
  const supplierName = suppliers.find((x) => x.id === snap.supplier_id)?.name;
  const projectName = projects.find((x) => x.id === snap.project_id)?.name;
  const curr = snap.currency || baseCurrency;
  const subtotalNum = Number(String(snap.subtotal ?? "").replace(/,/g, "")) || 0;
  const serviceName = serviceTypes.find((x) => x.id === snap.service_type_id)?.name;
  const step1Done = Boolean(snap.description?.trim() && snap.expense_date);
  const step2Done = subtotalNum > 0;
  const step3Warn = Boolean(summary && (summary.blocked || (summary.foreignReview && !summary.foreign)));
  // El ✓ del paso 3 solo cuando el cálculo ya tiene con qué hacerse: monto y (proveedor o paso revisado).
  const step3Done = Boolean(
    summary && !summary.loading && !step3Warn && step2Done && (snap.supplier_id || visited.has(3)),
  );
  const step4Done = visited.has(4) || paymentMethod !== "";
  const line1 = [
    snap.description?.trim() || "Sin descripción",
    supplierName ?? "Sin proveedor",
    snap.expense_date ? formatDate(snap.expense_date) : null,
    projectName ?? null,
  ]
    .filter(Boolean)
    .join(" · ");
  const line2 = `${formatMoney(subtotalNum, curr)} · impuesto ${snap.tax_percent || "0"} %`;
  const line3 = summary
    ? [
        summary.foreignReview
          ? summary.foreign
            ? `Pago al exterior: ISR ${summary.foreign.rate} % ${summary.foreign.mode === "ASSUMED" ? "asumido por Mindfreak" : "descontado al proveedor"}`
            : "Pago al exterior: falta elegir la tasa de ISR"
          : summary.status
            ? EXPENSE_FISCAL_STATUS_LABELS[summary.status]
            : null,
        serviceName ?? null,
      ]
        .filter(Boolean)
        .join(" · ")
    : "";
  const line4 = !paymentMethod
    ? "Pendiente de pago"
    : account
      ? `Se paga ahora con ${account.name}`
      : `${PAYMENT_METHOD_LABELS[paymentMethod as keyof typeof PAYMENT_METHOD_LABELS] ?? "Pago"} · pendiente`;

  const paymentText = !paymentMethod
    ? "Pago sin especificar: el gasto queda pendiente y lo pagas después con «Registrar pago»."
    : account
      ? `Se paga ahora con ${isCard ? "la tarjeta" : "la cuenta"} ${account.name}${summary && summary.netPayable !== summary.total ? " (por lo que se le paga al proveedor)" : ""}.`
      : `${PAYMENT_METHOD_LABELS[paymentMethod as keyof typeof PAYMENT_METHOD_LABELS] ?? "Pago"}: queda pendiente de pago (cuenta «Aún no»).`;

  return (
    <form
      ref={formRef}
      noValidate
      onSubmit={onSubmit}
      onInput={refresh}
      onChange={refresh}
      className="grid w-full max-w-5xl grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_320px]"
    >
      {returnTo && <input type="hidden" name="return_to" value={returnTo} />}

      <div className="flex min-w-0 flex-col gap-4">
        <FormStep
          step={1}
          title="Qué es y a quién"
          description="Qué se compró, a quién y para qué evento."
          collapsible
          open={openStep === 1}
          onToggle={() => toggle(1)}
          line={line1}
          done={step1Done}
          warn={false}
          onContinue={() => go(2)}
        >
          <Input label="Descripción" name="description" required placeholder="Ej. Sonido para la boda Pérez" />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <SearchSelect
              label="Proveedor"
              name="supplier_id"
              defaultValue={defaultSupplierId}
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
              onChange={(v) => {
                refresh();
                const supplier = suppliers.find((s) => s.id === v);
                if (!categoryTouched && supplier?.category_id) {
                  setCategoryId(supplier.category_id);
                  setSuggestedFrom(supplier.name);
                } else if (!categoryTouched) {
                  setCategoryId("");
                  setSuggestedFrom(null);
                }
              }}
            />
            <SearchSelect
              label="Categoría"
              name="category_id"
              value={categoryId}
              onChange={(v) => {
                refresh();
                setCategoryId(v);
                setCategoryTouched(true);
                setSuggestedFrom(null);
              }}
              emptyLabel="Sin categoría"
              options={categories.map((c) => ({ value: c.id, label: c.name }))}
              hint={suggestedFrom ? `Sugerida por ${suggestedFrom}. Puedes cambiarla.` : undefined}
            />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Input
              label="Fecha"
              name="expense_date"
              type="date"
              required
              value={expenseDate}
              onChange={(e) => setExpenseDate(e.target.value)}
            />
            <Select label="Proyecto/Evento" name="project_id" defaultValue={defaultProjectId}>
              <option value="">Sin proyecto (gasto general de la empresa)</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.number} — {p.name}
                </option>
              ))}
            </Select>
          </div>
          <details className="rounded-[var(--radius-md)] border border-dashed border-brand-border px-3 py-2">
            <summary className="cursor-pointer text-sm text-brand-accent">Más datos (opcional): banco del proveedor</summary>
            <div className="mt-3">
              <Select
                label="Banco del proveedor"
                name="payee_bank_name"
                defaultValue=""
                info="A qué banco se le deposita a él. No es la cuenta desde la que tú pagas."
              >
                <option value="">Sin especificar</option>
                {bankCatalog.map((b) => (
                  <option key={b.id} value={b.name}>
                    {b.name}
                  </option>
                ))}
              </Select>
            </div>
          </details>
        </FormStep>

        <FormStep
          step={2}
          title="Monto"
          description="El valor de la factura sin impuesto y el % de impuesto."
          collapsible
          open={openStep === 2}
          onToggle={() => toggle(2)}
          line={line2}
          done={step2Done}
          warn={false}
          onContinue={() => go(3)}
        >
          <CurrencyExchangeFields
            markMissing={state.field === "rate"}
            baseCurrency={baseCurrency}
            currencies={currencies}
            rates={fxContext.rates}
          />
          <div className="grid grid-cols-2 gap-3">
            <MoneyInput label="Subtotal" name="subtotal" min={0} required defaultValue={0} />
            <Input
              label="Impuesto (%)"
              name="tax_percent"
              type="number"
              step="0.01"
              min="0"
              defaultValue="18"
              info="18 % ITBIS normal. 0 si la factura no trae impuesto. En construcción puede ser 1.8 (18 % sobre el 10 %)."
            />
          </div>
        </FormStep>

        <FormStep
          step={3}
          title="Impuestos y retención"
          description="Se calcula solo según el proveedor y el tipo de servicio."
          collapsible
          open={openStep === 3}
          onToggle={() => toggle(3)}
          line={line3}
          done={step3Done}
          warn={step3Warn}
          onContinue={() => go(4)}
        >
          <ExpenseFiscalFields
            serviceTypes={serviceTypes}
            categories={categories}
            suppliers={suppliers}
            defaults={{ supplierId: defaultSupplierId }}
            canSeeRules={canSeeRules}
            onPreview={setNet}
            onSummary={(next) => {
              setSummary(next);
              refresh();
            }}
          />
        </FormStep>

        <FormStep
          step={4}
          title="Pago"
          description="¿Ya lo pagaste? Si no, déjalo pendiente y lo pagas después."
          collapsible
          open={openStep === 4}
          onToggle={() => toggle(4)}
          line={line4}
          done={step4Done}
          info="Si le vas a pagar por partes o adelantarle dinero: registra aquí el total acordado y deja el pago pendiente («Aún no»). Después, en el gasto, usa «Registrar pago» por cada parte. Ejemplo: sonido por RD$100,000 + ITBIS y adelanto de RD$40,000 → gasto de RD$118,000 y un pago de RD$40,000 (queda «Pago parcial»)."
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Select
              label="Método de pago"
              name="payment_method"
              defaultValue=""
              onChange={(e) => {
                setPaymentMethod(e.target.value);
                setAccountId("");
              }}
              info="Tarjeta muestra tus tarjetas de crédito; los demás métodos, tus cuentas de banco."
            >
              <option value="">Sin especificar</option>
              {PAYMENT_METHODS.map((m) => (
                <option key={m} value={m}>
                  {PAYMENT_METHOD_LABELS[m]}
                </option>
              ))}
            </Select>
            {paymentMethod !== "" && (
              <AccountPicker
                accounts={accounts}
                kind={isCard ? "card" : "bank"}
                documentCurrency={docCurrency}
                value={accountId}
                onChange={setAccountId}
                label={isCard ? "Tarjeta (opcional)" : "Banco (opcional)"}
                emptyOptionLabel="Aún no — queda pendiente de pago"
                hint={
                  accountId
                    ? isCard
                      ? "Queda pagado de inmediato y sube la deuda de la tarjeta."
                      : "Queda pagado de inmediato."
                    : "«Aún no» si lo pagas después, total o en partes."
                }
              />
            )}
          </div>
          {paymentMethod !== "" && relevantAccounts.length === 0 && isCard && (
            <p className="text-sm text-brand-danger">
              Todavía no tienes ninguna tarjeta de crédito creada —{" "}
              <Link href="/banks/new" className="underline">
                crea una primero
              </Link>
              .
            </p>
          )}

          {accountId && <AccountFundsHint funds={funds[accountId]} />}

          {account && foreign && (
            <ForeignPaymentBlock
              key={account.id}
              documentCurrency={docCurrency}
              accountCurrency={account.currency}
              accountName={account.name}
              functionalCurrency={fxContext.functionalCurrency}
              applied={net?.netPayable ?? 0}
              date={expenseDate}
              rates={fxContext.rates}
              tolerance={fxContext.tolerance}
              markMissing={state.field === "fx"}
              missingKey={state}
            />
          )}
        </FormStep>
      </div>

      <ExpenseSummaryPanel
        summary={summary}
        payment={paymentText}
        error={state.error}
        current={openStep}
        onGo={go}
        steps={[
          { n: 1, title: "Qué es y a quién", done: step1Done, warn: false },
          { n: 2, title: "Monto", done: step2Done, warn: false },
          { n: 3, title: "Impuestos y retención", done: step3Done, warn: step3Warn },
          { n: 4, title: "Pago", done: step4Done, warn: false },
        ]}
      >
        <Button type="submit" loading={pending} className="flex-1">
          Crear gasto
        </Button>
        <Link href={returnTo ?? "/expenses"}>
          <Button type="button" variant="ghost">
            Cancelar
          </Button>
        </Link>
      </ExpenseSummaryPanel>

      {dialogs}
    </form>
  );
}
