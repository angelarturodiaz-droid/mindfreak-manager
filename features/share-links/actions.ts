"use server";

import { createClient as createSupabaseClient } from "@/lib/supabase/server";
import { requirePermission } from "@/lib/auth/permissions";
import { logAudit } from "@/lib/audit/log";

/** Desactiva un enlace para compartir: desde ese momento el cliente ve «enlace no disponible». */
export async function revokeShareLinkAction(linkId: string): Promise<{ error: string | null }> {
  const supabase = await createSupabaseClient();
  const { data: link } = await supabase.from("share_links").select("id, company_id, entity_type, entity_id, label, revoked_at").eq("id", linkId).maybeSingle();
  if (!link) return { error: "No se encontró el enlace." };
  await requirePermission(link.entity_type === "invoice" ? "invoices.view" : "quotations.view");
  if (link.revoked_at) return { error: null };
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const { error } = await supabase
    .from("share_links")
    .update({ revoked_at: new Date().toISOString(), revoked_by: user?.id })
    .eq("id", linkId);
  if (error) return { error: "No se pudo desactivar el enlace. Inténtalo otra vez." };
  await logAudit({
    companyId: link.company_id as string,
    action: "UPDATE",
    entityType: "share_link",
    entityId: linkId,
    newValues: { desactivado: true, documento: link.label },
  });
  return { error: null };
}
