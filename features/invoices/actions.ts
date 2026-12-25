"use server";

import { createShareLink, type ShareLinkResult } from "@/features/share-links/core";

import { UNITS } from "@/lib/dgii/catalogs";

import { DOC_PREFIX, nextDocNumber } from "@/lib/utils/doc-number";
import { dbErrorMessage } from "@/lib/utils/db-error";
import { validationErrorState, type MoneyActionState } from "@/lib/utils/bank-errors";

import { currencyError } from "@/features/currencies/queries";
import { todayISO } from "@/lib/utils/dates";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient as createSupabaseClient } from "@/lib/supabase/server";
import { requirePermission, getCurrentUserCompanyIds, getCurrentUser } from "@/lib/auth/permissions";
import { logAudit } from "@/lib/audit/log";
import { safeReturnTo, withReturnTo } from "@/lib/utils/return-to";
import {
  invoiceHeaderSchema,
  invoiceItemSchema,
  calculateInvoiceItemSubtotal,
  calculateInvoiceTotals,
  eNcfProblem,
} from "./schema";
import { buildBankDetails } from "@/features/banks/bank-details-server";
import { parseBankDetails } from "@/features/banks/bank-details";
import type { InvoicePdfData } from "@/lib/pdf/invoice-document";
import type { InvoiceElectronicPdfData } from "@/lib/pdf/invoice-electronic-document";
import { formatClientLocation, type ClientPlace } from "@/lib/geo/countries";

type PdfClientRow = ClientPlace & {
  name: string;
  tax_id: string | null;
  email: string | null;
  phone: string | null;
  address: string | null;
  foreign_id: string | null;
};

export type ActionState = MoneyActionState;

async function getPrimaryCompanyId(): Promise<string> {
  const companyIds = await getCurrentUserCompanyIds();
  if (companyIds.length === 0) {
    throw new Error("Tu usuario no está asignado a ninguna compañía.");
  }
  return companyIds[0];
}

/**
 * Antes usaba count(*)+1 — se rompía apenas había un hueco en la
 * numeración (ej. una factura borrada). Ahora toma el máximo real de los
 * números existentes (parseado en JS, no depende del orden lexicográfico
 * del texto).
 */
async function generateInvoiceNumber(companyId: string): Promise<string> {
  const supabase = await createSupabaseClient();
  const { data } = await supabase.from("invoices").select("number").eq("company_id", companyId);
  return nextDocNumber(DOC_PREFIX.invoice, (data ?? []).map((r) => r.number));
}

async function recalculateInvoiceTotals(invoiceId: string) {
  const supabase = await createSupabaseClient();
  const [{ data: items, error }, { data: invoice }] = await Promise.all([
    supabase
      .from("invoice_items")
      .select("quantity, unit_price, discount, tax")
      .eq("invoice_id", invoiceId),
    supabase
      .from("invoices")
      .select("paid_amount, commission_percent, commission_tax_treatment, commission_tax_rate_percent")
      .eq("id", invoiceId)
      .single(),
  ]);
  if (error) throw new Error(dbErrorMessage(error.message));

  const totals = calculateInvoiceTotals(
    items ?? [],
    invoice?.commission_percent ?? 0,
    (invoice?.commission_tax_treatment as "GRAVADO" | "EXENTO" | "NO_SUJETO" | undefined) ?? "GRAVADO",
    invoice?.commission_tax_rate_percent ?? 0,
  );
  const paidAmount = invoice?.paid_amount ?? 0;

  const { error: updateError } = await supabase
    .from("invoices")
    .update({ ...totals, balance: Math.max(0, totals.total - paidAmount) })
    .eq("id", invoiceId);
  if (updateError) throw new Error(dbErrorMessage(updateError.message));
}

export async function createInvoiceAction(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requirePermission("invoices.create");

  const parsed = invoiceHeaderSchema.safeParse({
    client_id: String(formData.get("client_id") ?? ""),
    project_id: String(formData.get("project_id") ?? ""),
    issue_date: String(formData.get("issue_date") ?? ""),
    due_date: String(formData.get("due_date") ?? ""),
    payment_terms_id: String(formData.get("payment_terms_id") ?? ""),
    commission_percent: String(formData.get("commission_percent") ?? "0"),
    commission_tax_rate_id: String(formData.get("commission_tax_rate_id") ?? ""),
    currency: String(formData.get("currency") ?? "DOP"),
    exchange_rate: String(formData.get("exchange_rate") ?? "1"),
    billing_type: String(formData.get("billing_type") ?? "REGULAR"),
    ncf: String(formData.get("ncf") ?? ""),
    ncf_type: String(formData.get("ncf_type") ?? ""),
    e_ncf: String(formData.get("e_ncf") ?? ""),
    e_ncf_valid_until: String(formData.get("e_ncf_valid_until") ?? ""),
    payment_type_code: String(formData.get("payment_type_code") ?? ""),
    income_type: String(formData.get("income_type") ?? "01") || "01",
    ecf_comments: String(formData.get("ecf_comments") ?? ""),
  });
  if (!parsed.success) {
    return validationErrorState(parsed.error.issues);
  }  const currencyProblem = await currencyError(parsed.data.currency, null);
  if (currencyProblem) return { error: currencyProblem };


  const supabase = await createSupabaseClient();
  let clientId = parsed.data.client_id || null;
  let quotationId: string | null = null;
  // "Cuando una cotización sea aceptada, la condición de pago debe pasar
  // automáticamente al proceso de facturación": si la factura viene de un
  // proyecto que a su vez viene de una cotización con condición de pago,
  // se hereda de ahí por defecto (a menos que se elija otra explícitamente
  // en el formulario).
  let inheritedPaymentTermsId: string | null = null;

  if (parsed.data.project_id) {
    const { data: project, error: projError } = await supabase
      .from("projects")
      .select("client_id, quotation_id, quotations!projects_quotation_id_fkey(payment_terms_id)")
      .eq("id", parsed.data.project_id)
      .single();
    if (projError || !project) return { error: "Proyecto no encontrado." };
    clientId = project.client_id;
    quotationId = project.quotation_id;
    const quotationData = project.quotations as
      | { payment_terms_id: string | null }
      | { payment_terms_id: string | null }[]
      | null;
    const quotation = Array.isArray(quotationData) ? quotationData[0] : quotationData;
    inheritedPaymentTermsId = quotation?.payment_terms_id ?? null;
  }

  if (!clientId) {
    return { error: "Selecciona un cliente o un proyecto." };
  }

  const companyId = await getPrimaryCompanyId();
  const number = await generateInvoiceNumber(companyId);
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // Se "congela" credit_days en la factura (el trigger de la base de datos
  // calcula due_date = issue_date + credit_days automáticamente). Si no
  // hay condición de pago (ni elegida ni heredada), due_date se guarda tal
  // cual se escribió a mano.
  const effectivePaymentTermsId = parsed.data.payment_terms_id || inheritedPaymentTermsId;
  let creditDays: number | null = null;
  if (effectivePaymentTermsId) {
    const { data: term, error: termError } = await supabase
      .from("payment_terms")
      .select("credit_days")
      .eq("id", effectivePaymentTermsId)
      .single();
    if (termError || !term) return { error: "La condición de pago seleccionada no es válida." };
    creditDays = term.credit_days;
  }

  // Tratamiento fiscal de la comisión: propio, resuelto contra el catálogo
  // igual que una línea — NUNCA hereda la exención del servicio principal.
  // Solo se exige si hay comisión (> 0).
  let commissionTaxTreatment: "GRAVADO" | "EXENTO" | "NO_SUJETO" = "GRAVADO";
  let commissionTaxRatePercent = 0;
  if (parsed.data.commission_percent > 0) {
    if (!parsed.data.commission_tax_rate_id) {
      return { error: "Selecciona el tratamiento fiscal de la comisión." };
    }
    const { data: commissionTaxRate } = await supabase
      .from("tax_rates")
      .select("rate, treatment")
      .eq("id", parsed.data.commission_tax_rate_id)
      .eq("company_id", companyId)
      .eq("is_active", true)
      .maybeSingle();
    if (!commissionTaxRate) {
      return { error: "El tratamiento fiscal de la comisión no es válido o ya no está activo." };
    }
    commissionTaxTreatment = commissionTaxRate.treatment as "GRAVADO" | "EXENTO" | "NO_SUJETO";
    commissionTaxRatePercent = Number(commissionTaxRate.rate);
  }

  // Datos bancarios para el pago: se sugieren solas las cuentas marcadas
  // "Mostrar en facturas" en la moneda de la factura (se cambian en el detalle).
  const { details: bankDetails } = await buildBankDetails(supabase, companyId, null, parsed.data.currency);

  const { data, error } = await supabase
    .from("invoices")
    .insert({
      company_id: companyId,
      client_id: clientId,
      project_id: parsed.data.project_id || null,
      quotation_id: quotationId,
      number,
      issue_date: parsed.data.issue_date,
      due_date: parsed.data.due_date || null,
      payment_terms_id: effectivePaymentTermsId || null,
      credit_days: creditDays,
      commission_percent: parsed.data.commission_percent,
      commission_tax_rate_id: parsed.data.commission_tax_rate_id || null,
      commission_tax_treatment: commissionTaxTreatment,
      commission_tax_rate_percent: commissionTaxRatePercent,
      currency: parsed.data.currency,
      exchange_rate: parsed.data.exchange_rate,
      billing_type: parsed.data.billing_type,
      ncf: parsed.data.ncf || null,
      ncf_type: parsed.data.ncf_type || null,
      e_ncf: parsed.data.e_ncf || null,
      e_ncf_valid_until: parsed.data.e_ncf_valid_until || null,
      payment_type_code: parsed.data.payment_type_code || null,
      income_type: parsed.data.billing_type === "ELECTRONIC" ? parsed.data.income_type : "01",
      ecf_comments: parsed.data.billing_type === "ELECTRONIC" ? parsed.data.ecf_comments || null : null,
      bank_details: bankDetails,
      status: "DRAFT",
      created_by: user?.id,
    })
    .select("id")
    .single();

  if (error) return { error: dbErrorMessage(error.message) };

  await logAudit({
    companyId,
    action: "CREATE",
    entityType: "invoice",
    entityId: data.id,
    newValues: parsed.data,
  });

  revalidatePath("/invoices");
  // Creada desde un proyecto: la factura abre con "Volver al proyecto".
  const returnTo = safeReturnTo(String(formData.get("return_to") ?? ""));
  if (returnTo) revalidatePath(returnTo.split("?")[0]);
  redirect(withReturnTo(`/invoices/${data.id}`, returnTo));
}

export async function updateInvoiceHeaderAction(
  invoiceId: string,
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requirePermission("invoices.create"); // no hay invoices.update dedicado (ver F4)

  const dueDate = String(formData.get("due_date") ?? "");
  const paymentTermsId = String(formData.get("payment_terms_id") ?? "");
  const billingType = String(formData.get("billing_type") ?? "REGULAR");
  const ncf = String(formData.get("ncf") ?? "");
  const ncfType = String(formData.get("ncf_type") ?? "");
  const eNcf = String(formData.get("e_ncf") ?? "");
  const eNcfValidUntil = String(formData.get("e_ncf_valid_until") ?? "");
  const paymentTypeCode = String(formData.get("payment_type_code") ?? "");
  const incomeType = String(formData.get("income_type") ?? "01") || "01";
  const ecfComments = String(formData.get("ecf_comments") ?? "").trim();
  const securityCode = String(formData.get("security_code") ?? "").trim();
  const signatureAt = String(formData.get("digital_signature_at") ?? "").trim();
  const electronic = billingType === "ELECTRONIC";
  if (electronic) {
    const problem = eNcfProblem(eNcf, ncfType);
    if (problem) return { error: problem };
    if (!["01", "02", "03", "04", "05", "06"].includes(incomeType)) return { error: "Elige el tipo de ingreso." };
    if (paymentTypeCode && !["1", "2", "3"].includes(paymentTypeCode)) return { error: "Tipo de pago no válido." };
    if (ecfComments.length > 250) return { error: "Los comentarios no pueden pasar de 250 letras." };
  }

  const supabase = await createSupabaseClient();

  // «Usar otra fecha»: se mantiene la condición de pago pero el vencimiento
  // se escribe a mano (credit_days queda vacío y el trigger no lo recalcula).
  const manualDue = formData.get("manual_due") === "on";
  if (manualDue && !dueDate) return { error: "Escribe la fecha de vencimiento." };

  let creditDays: number | null = null;
  if (paymentTermsId && !manualDue) {
    const { data: term, error: termError } = await supabase
      .from("payment_terms")
      .select("credit_days")
      .eq("id", paymentTermsId)
      .single();
    if (termError || !term) return { error: "La condición de pago seleccionada no es válida." };
    creditDays = term.credit_days;
  }

  const { error } = await supabase
    .from("invoices")
    .update({
      // Si hay condición de pago, due_date la recalcula el trigger de la
      // base de datos — el valor que se manda aquí solo aplica si no hay
      // condición seleccionada.
      due_date: dueDate || null,
      payment_terms_id: paymentTermsId || null,
      credit_days: creditDays,
      billing_type: billingType,
      ncf: ncf || null,
      ncf_type: ncfType || null,
      e_ncf: electronic ? eNcf.trim().toUpperCase() || null : eNcf || null,
      e_ncf_valid_until: eNcfValidUntil || null,
      payment_type_code: paymentTypeCode || null,
      ...(electronic
        ? {
            income_type: incomeType,
            ecf_comments: ecfComments || null,
            security_code: securityCode || null,
            digital_signature_at: signatureAt ? new Date(`${signatureAt}:00-04:00`).toISOString() : null,
          }
        : {}),
    })
    .eq("id", invoiceId);

  if (error) return { error: dbErrorMessage(error.message) };

  revalidatePath(`/invoices/${invoiceId}`);
  return { error: null };
}

/**
 * Datos que devuelve el Facturador Gratuito DGII (e-NCF, código de seguridad, firma). En una factura ya
 * emitida se anotan UNA vez, si estaban vacíos (la base lo garantiza: migración 099). Lo demás no cambia.
 */
export async function recordEcfDataAction(
  invoiceId: string,
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requirePermission("invoices.create");
  const supabase = await createSupabaseClient();
  const { data: inv } = await supabase
    .from("invoices")
    .select("billing_type, ncf_type, e_ncf, security_code, digital_signature_at, e_ncf_valid_until, status")
    .eq("id", invoiceId)
    .maybeSingle();
  if (!inv) return { error: "La factura no existe." };
  if (inv.billing_type !== "ELECTRONIC") return { error: "Esta factura no es electrónica." };
  if (inv.status === "CANCELLED") return { error: "La factura está cancelada." };

  const eNcf = String(formData.get("e_ncf") ?? "").trim().toUpperCase();
  const securityCode = String(formData.get("security_code") ?? "").trim();
  const signatureAt = String(formData.get("digital_signature_at") ?? "").trim();
  const validUntil = String(formData.get("e_ncf_valid_until") ?? "").trim();
  const problem = eNcfProblem(eNcf, inv.ncf_type);
  if (problem) return { error: problem };

  // Solo se manda lo que estaba vacío (lo ya anotado no se toca).
  const patch: Record<string, string> = {};
  if (!inv.e_ncf && eNcf) patch.e_ncf = eNcf;
  if (!inv.security_code && securityCode) patch.security_code = securityCode;
  if (!inv.digital_signature_at && signatureAt) patch.digital_signature_at = new Date(`${signatureAt}:00-04:00`).toISOString();
  if (!inv.e_ncf_valid_until && validUntil) patch.e_ncf_valid_until = validUntil;
  if (!Object.keys(patch).length) return { error: "Escribe al menos el e-NCF." };

  const { error } = await supabase.from("invoices").update(patch).eq("id", invoiceId);
  if (error) {
    if (error.message.includes("ecf_data_locked")) return { error: "El e-NCF y sus datos ya están anotados y no se pueden cambiar." };
    return { error: dbErrorMessage(error.message) };
  }
  const cid = (await getCurrentUserCompanyIds())[0];
  if (cid) await logAudit({ companyId: cid, action: "UPDATE", entityType: "invoice", entityId: invoiceId, newValues: { ...patch, nota: "Datos del e-CF anotados" } });
  revalidatePath(`/invoices/${invoiceId}`);
  return { error: null, success: "Datos del e-CF anotados.", successId: Date.now() }
}

/**
 * Datos bancarios para el pago (migración 082): guarda qué cuentas salen en
 * el recuadro DATOS BANCARIOS del PDF. Es informativo (no toca montos ni
 * impuestos), por eso se puede cambiar mientras la factura no esté
 * cancelada ni pagada. Se guarda una copia de los datos de cada cuenta.
 */
export async function updateInvoiceBankDetailsAction(
  invoiceId: string,
  accountIds: string[],
): Promise<{ error: string | null }> {
  await requirePermission("invoices.create");
  const supabase = await createSupabaseClient();
  const companyId = await getPrimaryCompanyId();

  const { data: invoice, error: fetchError } = await supabase
    .from("invoices")
    .select("status, currency, bank_details")
    .eq("id", invoiceId)
    .single();
  if (fetchError || !invoice) return { error: "Factura no encontrada." };
  if (invoice.status === "CANCELLED" || invoice.status === "PAID") {
    return { error: "La factura está cancelada o pagada: ya no se cambian sus datos bancarios." };
  }

  const { details, error } = await buildBankDetails(supabase, companyId, accountIds, invoice.currency);
  if (error) return { error };

  const { error: updateError } = await supabase
    .from("invoices")
    .update({ bank_details: details })
    .eq("id", invoiceId);
  if (updateError) return { error: dbErrorMessage(updateError.message) };

  await logAudit({
    companyId,
    action: "UPDATE",
    entityType: "invoice",
    entityId: invoiceId,
    oldValues: { bank_details: invoice.bank_details },
    newValues: { bank_details: details },
  });

  revalidatePath(`/invoices/${invoiceId}`);
  return { error: null };
}

/** Unidad (Tabla IV) y Bien/Servicio de la línea; si no vienen o no son válidos, no se envían. */
function ecfLineFields(formData: FormData): { unit_code?: string; item_kind?: string } {
  const out: { unit_code?: string; item_kind?: string } = {};
  const unit = String(formData.get("unit_code") ?? "");
  const kind = String(formData.get("item_kind") ?? "");
  if (UNITS.some((u) => u.value === unit)) out.unit_code = unit;
  if (kind === "BIEN" || kind === "SERVICIO") out.item_kind = kind;
  return out;
}

export async function addInvoiceItemAction(
  invoiceId: string,
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requirePermission("invoices.create");

  const parsed = invoiceItemSchema.safeParse({
    service_id: String(formData.get("service_id") ?? ""),
    description: String(formData.get("description") ?? ""),
    quantity: String(formData.get("quantity") ?? "1"),
    unit_price: String(formData.get("unit_price") ?? "0"),
    discount_percent: String(formData.get("discount_percent") ?? "0"),
    tax_rate_id: String(formData.get("tax_rate_id") ?? ""),
  });
  if (!parsed.success) {
    return validationErrorState(parsed.error.issues);
  }

  const supabase = await createSupabaseClient();
  const companyId = await getPrimaryCompanyId();

  // El tratamiento fiscal y la tasa SIEMPRE se resuelven contra el catálogo
  // de Configuración → Impuestos en el servidor — nunca se confía en un %
  // enviado desde el formulario (evita que alguien manipule el request y
  // meta una tasa que no está en Settings).
  const { data: taxRate } = await supabase
    .from("tax_rates")
    .select("rate, treatment")
    .eq("id", parsed.data.tax_rate_id)
    .eq("company_id", companyId)
    .eq("is_active", true)
    .maybeSingle();
  if (!taxRate) {
    return { error: "El tratamiento fiscal seleccionado no es válido o ya no está activo." };
  }

  const lineAmount = parsed.data.quantity * parsed.data.unit_price;
  // discount_percent es solo la forma de entrada del usuario — la columna
  // `discount` en la base de datos sigue siendo un monto en dólares, como
  // siempre (ver comentario en invoiceItemSchema).
  const discount = Math.round(lineAmount * (parsed.data.discount_percent / 100) * 100) / 100;
  const base = lineAmount - discount;
  // Exento/No sujeto: ITBIS siempre 0, sin importar la tasa configurada en
  // esa fila del catálogo (defensa extra ante un catálogo mal cargado).
  const tax =
    taxRate.treatment === "GRAVADO"
      ? Math.round(Math.max(0, base) * (Number(taxRate.rate) / 100) * 100) / 100
      : 0;

  const subtotal = calculateInvoiceItemSubtotal({ ...parsed.data, discount, tax });
  const { error } = await supabase.from("invoice_items").insert({
    invoice_id: invoiceId,
    service_id: parsed.data.service_id || null,
    description: parsed.data.description,
    quantity: parsed.data.quantity,
    unit_price: parsed.data.unit_price,
    discount,
    tax,
    subtotal,
    tax_rate_id: parsed.data.tax_rate_id,
    // Snapshot histórico: si luego se edita/desactiva esta tasa en
    // Settings, esta línea conserva el tratamiento y % que se usaron.
    tax_treatment: taxRate.treatment,
    tax_rate_percent: taxRate.rate,
    // 5b — factura electrónica: unidad y bien/servicio elegidos (vacío = la base los toma del catálogo).
    ...ecfLineFields(formData),
  });

  if (error) return { error: dbErrorMessage(error.message) };

  await recalculateInvoiceTotals(invoiceId);
  revalidatePath(`/invoices/${invoiceId}`);
  return { error: null };
}

export async function deleteInvoiceItemAction(
  itemId: string,
  invoiceId: string,
): Promise<void> {
  await requirePermission("invoices.create");
  const supabase = await createSupabaseClient();
  const { error } = await supabase.from("invoice_items").delete().eq("id", itemId);
  if (error) throw new Error(dbErrorMessage(error.message));

  await recalculateInvoiceTotals(invoiceId);
  revalidatePath(`/invoices/${invoiceId}`);
}

export async function issueInvoiceAction(invoiceId: string): Promise<void> {
  await requirePermission("invoices.create");
  const supabase = await createSupabaseClient();

  const { data: invoice } = await supabase
    .from("invoices")
    .select("subtotal, total")
    .eq("id", invoiceId)
    .single();
  if (!invoice || invoice.total <= 0) {
    throw new Error("La factura necesita al menos una línea antes de emitirse.");
  }

  const { error } = await supabase
    .from("invoices")
    .update({ status: "ISSUED" })
    .eq("id", invoiceId);
  if (error) throw new Error(dbErrorMessage(error.message));

  const companyId = await getPrimaryCompanyId();
  await logAudit({
    companyId,
    action: "STATUS_ISSUED",
    entityType: "invoice",
    entityId: invoiceId,
    newValues: { status: "ISSUED" },
  });

  revalidatePath(`/invoices/${invoiceId}`);
  revalidatePath("/invoices");
}

/**
 * Marca informativa "Enviada al cliente": guarda cuándo y quién la marcó.
 * NO cambia el estado de la factura (Emitida / Pago parcial / Pagada /
 * Vencida siguen igual). Solo para facturas ya emitidas: un borrador
 * todavía puede cambiar y una cancelada ya no se envía.
 */
export async function markInvoiceSentAction(invoiceId: string): Promise<void> {
  await requirePermission("invoices.create");
  const supabase = await createSupabaseClient();

  const { data: invoice } = await supabase
    .from("invoices")
    .select("status")
    .eq("id", invoiceId)
    .single();
  if (!invoice) throw new Error("Factura no encontrada.");
  if (invoice.status === "DRAFT") {
    throw new Error("Primero emite la factura; un borrador todavía puede cambiar.");
  }
  if (invoice.status === "CANCELLED") {
    throw new Error("Una factura cancelada no se puede marcar como enviada.");
  }

  const user = await getCurrentUser();
  const sentAt = new Date().toISOString();
  const { error } = await supabase
    .from("invoices")
    .update({ sent_to_client_at: sentAt, sent_to_client_by: user?.id ?? null })
    .eq("id", invoiceId);
  if (error) throw new Error(dbErrorMessage(error.message));

  await logAudit({
    companyId: await getPrimaryCompanyId(),
    action: "MARK_SENT",
    entityType: "invoice",
    entityId: invoiceId,
    newValues: { sent_to_client_at: sentAt },
  });

  revalidatePath(`/invoices/${invoiceId}`);
  revalidatePath("/invoices");
}

/** Quita la marca "Enviada al cliente" (por si se marcó por error). */
export async function unmarkInvoiceSentAction(invoiceId: string): Promise<void> {
  await requirePermission("invoices.create");
  const supabase = await createSupabaseClient();

  const { data: invoice } = await supabase
    .from("invoices")
    .select("sent_to_client_at")
    .eq("id", invoiceId)
    .single();
  if (!invoice) throw new Error("Factura no encontrada.");

  const { error } = await supabase
    .from("invoices")
    .update({ sent_to_client_at: null, sent_to_client_by: null })
    .eq("id", invoiceId);
  if (error) throw new Error(dbErrorMessage(error.message));

  await logAudit({
    companyId: await getPrimaryCompanyId(),
    action: "UNMARK_SENT",
    entityType: "invoice",
    entityId: invoiceId,
    oldValues: { sent_to_client_at: invoice.sent_to_client_at },
  });

  revalidatePath(`/invoices/${invoiceId}`);
  revalidatePath("/invoices");
}

export async function cancelInvoiceAction(invoiceId: string): Promise<void> {
  await requirePermission("invoices.create");
  const supabase = await createSupabaseClient();
  const { error } = await supabase
    .from("invoices")
    .update({ status: "CANCELLED" })
    .eq("id", invoiceId);
  if (error) throw new Error(dbErrorMessage(error.message));

  const companyId = await getPrimaryCompanyId();
  await logAudit({
    companyId,
    action: "STATUS_CANCELLED",
    entityType: "invoice",
    entityId: invoiceId,
    newValues: { status: "CANCELLED" },
  });

  revalidatePath(`/invoices/${invoiceId}`);
  revalidatePath("/invoices");
}

/**
 * Obtiene los datos necesarios para renderizar el PDF de la factura. El
 * render en sí (`pdf()` de @react-pdf/renderer) se hace en el navegador —
 * Cloudflare Workers no soporta la compilación WASM dinámica que usa
 * yoga-layout para el layout del PDF. Ver conversación con el usuario:
 * se decidió mover la generación de PDF fuera de Cloudflare (cliente).
 */
export type InvoicePdfPayload =
  | { billingType: "ELECTRONIC"; data: InvoiceElectronicPdfData }
  | { billingType: "STANDARD"; data: InvoicePdfData };

export async function getInvoicePdfDataAction(
  invoiceId: string,
): Promise<{ payload: InvoicePdfPayload | null; error: string | null }> {
  await requirePermission("invoices.view");

  const supabase = await createSupabaseClient();
  const companyId = await getPrimaryCompanyId();

  const [{ data: invoice, error: iError }, { data: items, error: itError }, { data: company }] =
    await Promise.all([
      supabase
        .from("invoices")
        .select("*, clients(name, tax_id, email, phone, address, foreign_id, country_code, region, city, province_code, municipality_code), payment_terms(name), projects(number, name)")
        .eq("id", invoiceId)
        .single(),
      supabase
        .from("invoice_items")
        .select("description, quantity, unit_price, discount, subtotal")
        .eq("invoice_id", invoiceId)
        .order("sort_order"),
      supabase
        .from("companies")
        .select("name, legal_name, tax_id, address, phone, logo_url, brand_primary, brand_accent")
        .eq("id", companyId)
        .single(),
    ]);

  if (iError || !invoice) return { payload: null, error: iError?.message ?? "Factura no encontrada." };
  if (itError) return { payload: null, error: itError.message };

  const clientData = invoice.clients as
    | PdfClientRow
    | PdfClientRow[]
    | null;
  const clientRecord = Array.isArray(clientData) ? clientData[0] : clientData;

  const paymentTermsData = invoice.payment_terms as { name: string } | { name: string }[] | null;
  const paymentTermsName = Array.isArray(paymentTermsData) ? paymentTermsData[0]?.name : paymentTermsData?.name;

  const projectData = invoice.projects as
    | { number: string; name: string }
    | { number: string; name: string }[]
    | null;
  const projectRecord = Array.isArray(projectData) ? projectData[0] : projectData;

  const commonCompany = company ?? {
    name: "Mindfreak Manager",
    legal_name: null,
    tax_id: null,
    address: null,
    phone: null,
    logo_url: null,
    brand_primary: "#0b0e14",
    brand_accent: "#17a6b8",
  };
  const commonClient = {
    name: clientRecord?.name ?? "Cliente",
    tax_id: clientRecord?.tax_id ?? null,
    email: clientRecord?.email ?? null,
    phone: clientRecord?.phone ?? null,
    address: clientRecord?.address ?? null,
    location: clientRecord ? formatClientLocation(clientRecord) || null : null,
    foreign_id: clientRecord?.foreign_id ?? null,
  };

  if (invoice.billing_type === "ELECTRONIC") {
    return {
      payload: {
        billingType: "ELECTRONIC",
        data: {
          company: commonCompany,
          invoice,
          client: commonClient,
          project: projectRecord ?? null,
          items: items ?? [],
        },
      },
      error: null,
    };
  }

  return {
    payload: {
      billingType: "STANDARD",
      data: {
        company: commonCompany,
        invoice: { ...invoice, payment_terms_name: paymentTermsName ?? null },
        client: commonClient,
        items: items ?? [],
      },
    },
    error: null,
  };
}

/**
 * Sube el PDF de la factura (ya renderizado en el navegador) a Storage,
 * registra/actualiza el documento en la tabla `documents` y devuelve una
 * URL firmada (7 días) para compartir.
 */
export async function uploadInvoicePdfAction(
  invoiceId: string,
  pdfBase64: string,
): Promise<ShareLinkResult> {
  await requirePermission("invoices.view");

  const supabase = await createSupabaseClient();
  const companyId = await getPrimaryCompanyId();

  const { data: invoice, error: iError } = await supabase
    .from("invoices")
    .select("number")
    .eq("id", invoiceId)
    .single();

  if (iError || !invoice) return { url: null, error: iError?.message ?? "Factura no encontrada." };

  const buffer = Buffer.from(pdfBase64, "base64");

  const path = `${companyId}/invoices/${invoiceId}.pdf`;
  const { error: uploadError } = await supabase.storage
    .from("documents")
    .upload(path, buffer, { contentType: "application/pdf", upsert: true });

  if (uploadError) return { url: null, error: uploadError.message };

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: existingDoc } = await supabase
    .from("documents")
    .select("id")
    .eq("entity_type", "invoice")
    .eq("entity_id", invoiceId)
    .maybeSingle();

  const docRow = {
    company_id: companyId,
    entity_type: "invoice",
    entity_id: invoiceId,
    file_name: `${invoice.number}.pdf`,
    storage_path: path,
    mime_type: "application/pdf",
    size_bytes: buffer.length,
    uploaded_by: user?.id,
  };

  if (existingDoc) {
    await supabase.from("documents").update(docRow).eq("id", existingDoc.id);
  } else {
    await supabase.from("documents").insert(docRow);
  }

  // Enlace por el dominio propio (migración 110): /d/FAC-…-<código>, vence en 30 días y se puede desactivar.
  return createShareLink(supabase, {
    companyId,
    entityType: "invoice",
    entityId: invoiceId,
    label: invoice.number,
    fileName: `${invoice.number}.pdf`,
    storagePath: path,
  });
}

/**
 * Duplica una factura existente:/**
 * Duplica una factura existente: crea una nueva factura en BORRADOR con el
 * mismo cliente/proyecto y copia todas las líneas (servicio, cantidad,
 * precio, descuento, impuesto) de la original. La factura original nunca se
 * toca — permite corregir cantidades sin reescribir todo ni editar un
 * documento ya emitido. Confirmado con el usuario (ver conversación).
 */
export async function duplicateInvoiceAction(invoiceId: string): Promise<void> {
  await requirePermission("invoices.create");
  const supabase = await createSupabaseClient();
  const companyId = await getPrimaryCompanyId();

  const { data: original, error: origError } = await supabase
    .from("invoices")
    .select(
      "client_id, project_id, quotation_id, currency, exchange_rate, ncf_type, billing_type, payment_terms_id, credit_days, commission_percent, commission_tax_rate_id, commission_tax_treatment, commission_tax_rate_percent, bank_details",
    )
    .eq("id", invoiceId)
    .single();
  if (origError || !original) throw new Error(origError?.message ?? "Factura no encontrada.");

  const { data: items, error: itemsError } = await supabase
    .from("invoice_items")
    .select("service_id, description, quantity, unit_price, discount, tax, tax_rate_id, tax_treatment, tax_rate_percent, subtotal")
    .eq("invoice_id", invoiceId)
    .order("sort_order");
  if (itemsError) throw new Error(dbErrorMessage(itemsError.message));

  // Mismas cuentas para el pago que el original, con sus datos al día.
  const { details: dupBankDetails } = await buildBankDetails(
    supabase,
    companyId,
    parseBankDetails(original.bank_details).map((d) => d.bank_account_id),
    original.currency,
    true,
  );

  const number = await generateInvoiceNumber(companyId);
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: newInvoice, error: createError } = await supabase
    .from("invoices")
    .insert({
      company_id: companyId,
      client_id: original.client_id,
      project_id: original.project_id,
      // Una cotización sin proyecto = una factura: la copia queda como factura
      // directa (sin cotización). Las de proyecto conservan su enlace.
      quotation_id: original.project_id ? original.quotation_id : null,
      number,
      issue_date: todayISO(),
      currency: original.currency,
      exchange_rate: original.exchange_rate,
      ncf_type: original.ncf_type,
      billing_type: original.billing_type,
      payment_terms_id: original.payment_terms_id,
      credit_days: original.credit_days,
      // Comisión: se copia el snapshot tal cual (monto % + tratamiento
      // fiscal ya resuelto) — igual criterio que las líneas, el duplicado
      // arranca con la misma comisión que tenía el original en vez de
      // perderla silenciosamente.
      commission_percent: original.commission_percent,
      commission_tax_rate_id: original.commission_tax_rate_id,
      commission_tax_treatment: original.commission_tax_treatment,
      commission_tax_rate_percent: original.commission_tax_rate_percent,
      // Marca visual: de dónde salió esta copia (ver duplicate-invoice-
      // button y el badge "Duplicada de ..." en la lista/detalle).
      duplicated_from_id: invoiceId,
      bank_details: dupBankDetails,
      status: "DRAFT",
      created_by: user?.id,
    })
    .select("id")
    .single();
  if (createError || !newInvoice) throw new Error(createError?.message ?? "No se pudo duplicar.");

  if (items && items.length > 0) {
    const { error: insertItemsError } = await supabase.from("invoice_items").insert(
      items.map((item) => ({
        invoice_id: newInvoice.id,
        service_id: item.service_id,
        description: item.description,
        quantity: item.quantity,
        unit_price: item.unit_price,
        discount: item.discount,
        tax: item.tax,
        tax_rate_id: item.tax_rate_id,
        // Se copia el snapshot tal cual — el duplicado arranca con el mismo
        // tratamiento fiscal que tenía el original.
        tax_treatment: item.tax_treatment,
        tax_rate_percent: item.tax_rate_percent,
        subtotal: item.subtotal,
      })),
    );
    if (insertItemsError) throw new Error(dbErrorMessage(insertItemsError.message));
    await recalculateInvoiceTotals(newInvoice.id);
  }

  await logAudit({
    companyId,
    action: "CREATE",
    entityType: "invoice",
    entityId: newInvoice.id,
    newValues: { duplicated_from: invoiceId },
  });

  revalidatePath("/invoices");
  redirect(`/invoices/${newInvoice.id}`);
}

/**
 * Descarta por completo una factura en BORRADOR (elimina el registro). Solo
 * permitido mientras status='DRAFT' — igual que `discardQuotationAction`.
 * Una factura DRAFT nunca tiene cobros (customer_payments solo se registran
 * sobre facturas emitidas), así que no hay riesgo de romper esa relación.
 */
export async function discardInvoiceAction(invoiceId: string): Promise<void> {
  await requirePermission("invoices.create");
  const supabase = await createSupabaseClient();

  const { data: invoice, error: fetchError } = await supabase
    .from("invoices")
    .select("status")
    .eq("id", invoiceId)
    .single();
  if (fetchError || !invoice) throw new Error("Factura no encontrada.");
  if (invoice.status !== "DRAFT") {
    throw new Error("Solo se puede descartar una factura en borrador.");
  }

  const { data: deleted, error } = await supabase
    .from("invoices")
    .delete()
    .eq("id", invoiceId)
    .eq("status", "DRAFT")
    .select("id");
  if (error) throw new Error(dbErrorMessage(error.message));
  if (!deleted || deleted.length === 0) {
    throw new Error(
      "No se pudo descartar la factura (no se encontró o ya no está en borrador).",
    );
  }

  const companyId = await getPrimaryCompanyId();
  await logAudit({
    companyId,
    action: "DELETE",
    entityType: "invoice",
    entityId: invoiceId,
    oldValues: { status: "DRAFT" },
  });

  revalidatePath("/invoices");
  redirect("/invoices");
}

export async function setInvoiceResponsibleAction(invoiceId: string, userId: string | null): Promise<void> {
  await requirePermission("invoices.create");
  const supabase = await createSupabaseClient();
  const { error } = await supabase
    .from("invoices")
    .update({ responsible_user_id: userId })
    .eq("id", invoiceId);
  if (error) throw new Error(dbErrorMessage(error.message));
  revalidatePath(`/invoices/${invoiceId}`);
}

const COLLECTION_ACTIONS = ["CALL", "EMAIL", "WHATSAPP", "VISIT", "NOTE", "OTHER"] as const;

export async function addCollectionHistoryAction(
  invoiceId: string,
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requirePermission("invoices.view");

  const action = String(formData.get("action") ?? "");
  if (!COLLECTION_ACTIONS.includes(action as (typeof COLLECTION_ACTIONS)[number])) {
    return { error: "Selecciona un tipo de gestión válido." };
  }
  const comment = String(formData.get("comment") ?? "").trim();
  const result = String(formData.get("result") ?? "").trim();
  const nextActionDate = String(formData.get("next_action_date") ?? "").trim();

  const supabase = await createSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Sesión no encontrada." };

  const companyId = await getPrimaryCompanyId();
  const { error } = await supabase.from("invoice_collection_history").insert({
    company_id: companyId,
    invoice_id: invoiceId,
    user_id: user.id,
    action,
    comment: comment || null,
    result: result || null,
    next_action_date: nextActionDate || null,
  });
  if (error) return { error: dbErrorMessage(error.message) };

  revalidatePath(`/invoices/${invoiceId}`);
  return { error: null };
}

/**
 * Cambiar el cliente de una factura en Borrador (prueba BI). Como en
 * cualquier ERP: solo mientras no se haya emitido. No se permite si la
 * factura viene de un proyecto o de una cotización (pertenecen al cliente
 * original). Las líneas y los montos no cambian. Queda en Auditoría.
 */
export async function changeInvoiceClientAction(
  invoiceId: string,
  newClientId: string,
): Promise<{ error: string | null; success: string | null }> {
  await requirePermission("invoices.create");
  if (!newClientId) return { error: "Elige el cliente nuevo.", success: null };
  const supabase = await createSupabaseClient();

  const { data: invoice } = await supabase
    .from("invoices")
    .select("status, client_id, project_id, quotation_id, number, clients(name)")
    .eq("id", invoiceId)
    .maybeSingle();
  if (!invoice) return { error: "Factura no encontrada.", success: null };
  if (invoice.status !== "DRAFT") {
    return { error: "Solo se puede cambiar el cliente mientras la factura está en Borrador.", success: null };
  }
  if (invoice.project_id || invoice.quotation_id) {
    return {
      error:
        "Esta factura viene de un proyecto o de una cotización del cliente actual, así que no se le puede cambiar el cliente. Descarta este borrador y crea la factura desde cero para el otro cliente.",
      success: null,
    };
  }
  if (invoice.client_id === newClientId) return { error: "Ese ya es el cliente de la factura.", success: null };

  const { data: client } = await supabase
    .from("clients")
    .select("id, name, is_active")
    .eq("id", newClientId)
    .maybeSingle();
  if (!client || !client.is_active) return { error: "El cliente elegido no existe o está inactivo.", success: null };

  const { error } = await supabase.from("invoices").update({ client_id: newClientId }).eq("id", invoiceId);
  if (error) return { error: dbErrorMessage(error.message), success: null };

  const companyId = await getPrimaryCompanyId();
  const oldName = relationNameOf(invoice.clients);
  await logAudit({
    companyId,
    action: "UPDATE",
    entityType: "invoice",
    entityId: invoiceId,
    oldValues: { client_id: invoice.client_id, cliente: oldName },
    newValues: { client_id: newClientId, cliente: client.name, cambio: "cliente" },
  });

  revalidatePath(`/invoices/${invoiceId}`);
  revalidatePath("/invoices");
  return {
    error: null,
    success: `Ahora la factura ${invoice.number} es de ${client.name}. Revisa el tipo de NCF: depende de si el cliente tiene RNC (crédito fiscal) o no (consumidor final).`,
  };
}

function relationNameOf(rel: unknown): string | null {
  const r = Array.isArray(rel) ? rel[0] : rel;
  return r && typeof r === "object" && "name" in r ? String((r as { name: unknown }).name) : null;
}

/**
 * Venta sin evento: factura en Borrador a partir de una cotización APROBADA
 * que no tiene proyecto. Copia cliente, moneda y tasa, condición de pago,
 * comisión (con su tratamiento fiscal ya resuelto), datos bancarios y las
 * líneas con su impuesto tal cual se aprobaron. Se puede revisar todo antes
 * de emitir. Regla (20-oct): UNA cotización sin proyecto = UNA factura. Si ya
 * tiene un borrador, se abre ese; si ya tiene una factura activa (no
 * cancelada), no se crea otra: para algo nuevo se duplica la cotización.
 */
export async function createInvoiceFromQuotationAction(quotationId: string): Promise<{ error: string | null }> {
  await requirePermission("invoices.create");
  const supabase = await createSupabaseClient();
  const companyId = await getPrimaryCompanyId();

  const { data: q } = await supabase
    .from("quotations")
    .select(
      "id, number, status, project_id, client_id, currency, exchange_rate, payment_terms_id, credit_days, commission_percent, commission_tax_rate_id, commission_tax_treatment, commission_tax_rate_percent, bank_details",
    )
    .eq("id", quotationId)
    .single();
  if (!q) return { error: "No se encontró la cotización." };
  if (q.status !== "APPROVED") return { error: "Solo se puede facturar una cotización aprobada." };
  if (q.project_id) {
    return { error: "Esta cotización ya es parte de un proyecto: factura desde el proyecto (pestaña Ventas y cobros)." };
  }

  // Una cotización = una factura (las canceladas no cuentan).
  const { data: existing } = await supabase
    .from("invoices")
    .select("id, number, status")
    .eq("quotation_id", quotationId)
    .is("project_id", null)
    .neq("status", "CANCELLED")
    .order("created_at")
    .limit(1);
  const current = existing?.[0];
  if (current?.status === "DRAFT") redirect(`/invoices/${current.id}`);
  if (current) {
    return {
      error: `Esta cotización ya tiene su factura (${current.number}). Si el cliente pide algo nuevo, usa «Duplicar cotización» y factura la nueva.`,
    };
  }

  const { data: items, error: itemsError } = await supabase
    .from("quotation_items")
    .select("service_id, description, quantity, unit_price, discount, tax, tax_rate_id, tax_treatment, tax_rate_percent, subtotal")
    .eq("quotation_id", quotationId)
    .order("sort_order");
  if (itemsError) return { error: dbErrorMessage(itemsError.message) };
  if (!items?.length) return { error: "La cotización no tiene líneas." };

  const accountIds = parseBankDetails(q.bank_details).map((d) => d.bank_account_id);
  const { details } = await buildBankDetails(supabase, companyId, accountIds.length ? accountIds : null, q.currency, accountIds.length > 0);

  const number = await generateInvoiceNumber(companyId);
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const { data: inv, error } = await supabase
    .from("invoices")
    .insert({
      company_id: companyId,
      client_id: q.client_id,
      quotation_id: q.id,
      number,
      issue_date: todayISO(),
      currency: q.currency,
      exchange_rate: q.exchange_rate,
      payment_terms_id: q.payment_terms_id,
      credit_days: q.credit_days,
      commission_percent: q.commission_percent,
      commission_tax_rate_id: q.commission_tax_rate_id,
      commission_tax_treatment: q.commission_tax_treatment,
      commission_tax_rate_percent: q.commission_tax_rate_percent,
      bank_details: details,
      status: "DRAFT",
      created_by: user?.id,
    })
    .select("id")
    .single();
  if (error || !inv) return { error: dbErrorMessage(error?.message ?? "No se pudo crear la factura.") };

  const { error: insertError } = await supabase.from("invoice_items").insert(
    items.map((item, index) => ({
      invoice_id: inv.id,
      service_id: item.service_id,
      description: item.description,
      quantity: item.quantity,
      unit_price: item.unit_price,
      discount: item.discount,
      tax: item.tax,
      tax_rate_id: item.tax_rate_id,
      // Mismo tratamiento fiscal que se le aprobó al cliente (snapshot).
      tax_treatment: item.tax_treatment,
      tax_rate_percent: item.tax_rate_percent,
      subtotal: item.subtotal,
      sort_order: index,
    })),
  );
  if (insertError) return { error: dbErrorMessage(insertError.message) };
  await recalculateInvoiceTotals(inv.id);

  await logAudit({
    companyId,
    action: "CREATE",
    entityType: "invoice",
    entityId: inv.id,
    newValues: { desde_cotizacion: q.number, lineas: items.length },
  });
  revalidatePath("/invoices");
  revalidatePath(`/quotations/${quotationId}`);
  redirect(`/invoices/${inv.id}`);
}

/**
 * «Copiar las líneas pendientes del proyecto» (29-oct): en una factura en
 * Borrador de un proyecto, copia de una vez lo que falta por facturar.
 * - Fuente: las líneas de las cotizaciones APROBADAS del proyecto (con su
 *   impuesto, descuento y tratamiento fiscal, igual que «Facturar sin
 *   proyecto») y las líneas escritas a mano en el proyecto (con el impuesto
 *   predeterminado).
 * - «Pendiente» = la cantidad menos lo ya puesto en otras facturas del
 *   proyecto (no canceladas) y en esta misma (misma descripción y precio).
 *   Así no se duplica si se pulsa dos veces.
 */
export async function copyPendingProjectLinesAction(invoiceId: string): Promise<{ copied: number }> {
  await requirePermission("invoices.create");
  const supabase = await createSupabaseClient();
  const companyId = await getPrimaryCompanyId();

  const { data: inv } = await supabase
    .from("invoices")
    .select("id, status, project_id, currency")
    .eq("id", invoiceId)
    .single();
  if (!inv) throw new Error("No se encontró la factura.");
  if (inv.status !== "DRAFT") throw new Error("Solo se copian líneas mientras la factura está en Borrador.");
  if (!inv.project_id) throw new Error("Esta factura no es de un proyecto.");

  const [{ data: quotations }, { data: manual }, { data: invoices }, { data: defaultRate }] = await Promise.all([
    supabase
      .from("quotations")
      .select("id, currency, quotation_items(service_id, description, quantity, unit_price, discount, tax, tax_rate_id, tax_treatment, tax_rate_percent, subtotal, sort_order)")
      .eq("project_id", inv.project_id)
      .eq("status", "APPROVED")
      .order("created_at"),
    supabase
      .from("project_items")
      .select("service_id, description, quantity, unit_price, sort_order")
      .eq("project_id", inv.project_id)
      .is("source_quotation_id", null)
      .order("sort_order"),
    supabase
      .from("invoices")
      .select("id, invoice_items(description, quantity, unit_price)")
      .eq("project_id", inv.project_id)
      .neq("status", "CANCELLED"),
    supabase
      .from("tax_rates")
      .select("id, rate, treatment")
      .eq("company_id", companyId)
      .eq("is_default", true)
      .eq("is_active", true)
      .maybeSingle(),
  ]);

  // Lo ya facturado (en cualquier factura del proyecto, incluida esta).
  const key = (d: string, p: number) => `${d.trim().toLowerCase()}|${Number(p).toFixed(2)}`;
  const used = new Map<string, number>();
  for (const i of invoices ?? []) {
    for (const it of (i.invoice_items ?? []) as { description: string; quantity: number; unit_price: number }[]) {
      const k = key(it.description, it.unit_price);
      used.set(k, (used.get(k) ?? 0) + Number(it.quantity));
    }
  }
  const take = (description: string, unitPrice: number, quantity: number) => {
    const k = key(description, unitPrice);
    const already = used.get(k) ?? 0;
    const pending = Math.round((Number(quantity) - already) * 10000) / 10000;
    used.set(k, Math.max(0, already - Number(quantity)));
    return pending;
  };
  const r2 = (n: number) => Math.round(n * 100) / 100;

  type Row = {
    invoice_id: string;
    service_id: string | null;
    description: string;
    quantity: number;
    unit_price: number;
    discount: number;
    tax: number;
    tax_rate_id: string | null;
    tax_treatment: string | null;
    tax_rate_percent: number | null;
    subtotal: number;
    sort_order: number;
  };
  const rows: Row[] = [];
  for (const q of quotations ?? []) {
    if (q.currency !== inv.currency) continue;
    const items = ((q.quotation_items ?? []) as {
      service_id: string | null;
      description: string;
      quantity: number;
      unit_price: number;
      discount: number;
      tax: number;
      tax_rate_id: string | null;
      tax_treatment: string | null;
      tax_rate_percent: number | null;
      subtotal: number;
      sort_order: number;
    }[]).sort((a, b) => a.sort_order - b.sort_order);
    for (const it of items) {
      const qty = Number(it.quantity);
      const pending = take(it.description, Number(it.unit_price), qty);
      if (pending <= 0) continue;
      const f = qty > 0 ? pending / qty : 1;
      rows.push({
        invoice_id: invoiceId,
        service_id: it.service_id,
        description: it.description,
        quantity: pending,
        unit_price: Number(it.unit_price),
        discount: r2(Number(it.discount) * f),
        tax: r2(Number(it.tax) * f),
        tax_rate_id: it.tax_rate_id,
        tax_treatment: it.tax_treatment,
        tax_rate_percent: it.tax_rate_percent,
        subtotal: r2(Number(it.subtotal) * f),
        sort_order: rows.length,
      });
    }
  }
  for (const it of manual ?? []) {
    const pending = take(it.description, Number(it.unit_price), Number(it.quantity));
    if (pending <= 0) continue;
    const base = r2(pending * Number(it.unit_price));
    const gravado = defaultRate?.treatment === "GRAVADO";
    const tax = gravado ? r2(base * (Number(defaultRate?.rate ?? 0) / 100)) : 0;
    rows.push({
      invoice_id: invoiceId,
      service_id: it.service_id,
      description: it.description,
      quantity: pending,
      unit_price: Number(it.unit_price),
      discount: 0,
      tax,
      tax_rate_id: defaultRate?.id ?? null,
      tax_treatment: defaultRate?.treatment ?? null,
      tax_rate_percent: defaultRate ? Number(defaultRate.rate) : null,
      subtotal: r2(base + tax),
      sort_order: rows.length,
    });
  }

  if (rows.length === 0) {
    throw new Error("No hay líneas pendientes: todo lo del proyecto ya está en esta u otra factura.");
  }
  const { count: existing } = await supabase
    .from("invoice_items")
    .select("id", { count: "exact", head: true })
    .eq("invoice_id", invoiceId);
  const offset = existing ?? 0;
  const { error } = await supabase.from("invoice_items").insert(rows.map((r) => ({ ...r, sort_order: r.sort_order + offset })));
  if (error) throw new Error(dbErrorMessage(error.message));
  await recalculateInvoiceTotals(invoiceId);
  await logAudit({
    companyId,
    action: "UPDATE",
    entityType: "invoice",
    entityId: invoiceId,
    newValues: { copio_lineas_del_proyecto: rows.length },
  });
  revalidatePath(`/invoices/${invoiceId}`);
  return { copied: rows.length };
}
