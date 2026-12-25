import type { SupabaseClient } from "@supabase/supabase-js";
import { getAppUrl } from "@/lib/utils/app-url";

/** Días que dura un enlace para compartir (25-dic-2026, migración 110). */
export const SHARE_LINK_DAYS = 30;

export type ShareLinkResult = {
  /** Enlace para el cliente, por el dominio propio: https://…/d/COT-0135-<código>. */
  url: string | null;
  /** El mismo enlace, pero descarga el archivo en vez de abrirlo. */
  downloadUrl?: string | null;
  expiresAt?: string | null;
  linkId?: string | null;
  error: string | null;
};

/** Parte legible del enlace (ej. «COT-0135»): solo letras, números y guiones. */
export function shareSlugLabel(label: string): string {
  return label.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^A-Za-z0-9-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40) || "doc";
}

/** Saca el código del enlace: lo que va después del último guion (32 letras hexadecimales). */
export function tokenFromSlug(slug: string): string | null {
  const token = decodeURIComponent(slug).split("-").pop() ?? "";
  return /^[0-9a-f]{32}$/.test(token) ? token : null;
}

/**
 * Crea el enlace para compartir un PDF ya subido a Storage. Se firma con la sesión del usuario (no con la llave de
 * servicio) y se guarda en `share_links`; el cliente lo abre por /d/<etiqueta>-<código> en el dominio propio.
 */
export async function createShareLink(
  supabase: SupabaseClient,
  opts: { companyId: string; entityType: "quotation" | "invoice"; entityId: string; label: string; fileName: string; storagePath: string },
): Promise<ShareLinkResult> {
  const seconds = SHARE_LINK_DAYS * 24 * 60 * 60;
  const { data: signed, error: signError } = await supabase.storage.from("documents").createSignedUrl(opts.storagePath, seconds);
  if (signError || !signed) return { url: null, error: signError?.message ?? "No se pudo generar el enlace." };

  const expiresAt = new Date(Date.now() + (seconds - 60) * 1000).toISOString();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const { data: link, error } = await supabase
    .from("share_links")
    .insert({
      company_id: opts.companyId,
      entity_type: opts.entityType,
      entity_id: opts.entityId,
      label: opts.label,
      file_name: opts.fileName,
      storage_path: opts.storagePath,
      signed_url: signed.signedUrl,
      expires_at: expiresAt,
      created_by: user?.id,
    })
    .select("id, token")
    .single();
  if (error || !link) return { url: null, error: error?.message ?? "No se pudo guardar el enlace." };

  const url = `${await getAppUrl()}/d/${shareSlugLabel(opts.label)}-${link.token}`;
  return { url, downloadUrl: `${url}?descargar=1`, expiresAt, linkId: link.id as string, error: null };
}
