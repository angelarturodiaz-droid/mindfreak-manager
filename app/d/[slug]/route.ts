import { createClient } from "@/lib/supabase/server";
import { tokenFromSlug } from "@/features/share-links/core";

/**
 * Enlace público para compartir un PDF desde el dominio propio (25-dic-2026, migración 110):
 *   /d/COT-0135-<código>            → abre el PDF en el navegador
 *   /d/COT-0135-<código>?descargar=1 → lo descarga
 * El cliente nunca ve la dirección de Supabase: la app busca el enlace vigente (función resolve_share_link, sin llave
 * de servicio) y entrega el archivo desde aquí. Si venció o se desactivó, muestra una página amable.
 */
export async function GET(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const token = tokenFromSlug(slug);
  if (!token) return unavailable();

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("resolve_share_link", { p_token: token });
  const row = Array.isArray(data) ? (data[0] as { signed_url: string; file_name: string } | undefined) : undefined;
  if (error || !row) return unavailable();

  const file = await fetch(row.signed_url);
  if (!file.ok || !file.body) return unavailable();

  const download = new URL(request.url).searchParams.has("descargar");
  const safeName = row.file_name.replace(/[^\w.\- ]+/g, "_");
  return new Response(file.body, {
    status: 200,
    headers: {
      "Content-Type": file.headers.get("content-type") ?? "application/pdf",
      "Content-Disposition": `${download ? "attachment" : "inline"}; filename="${safeName}"`,
      "Cache-Control": "private, no-store",
      "X-Robots-Tag": "noindex, nofollow",
      "Referrer-Policy": "no-referrer",
    },
  });
}

function unavailable(): Response {
  const html = `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Enlace no disponible</title>
<style>body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;background:#f6f8f9;color:#12181c}main{max-width:420px;padding:32px;text-align:center}h1{font-size:1.25rem;margin:0 0 8px}p{color:#5b6870;line-height:1.5;margin:0}</style></head>
<body><main><h1>Este enlace ya no está disponible</h1><p>Venció o fue desactivado. Pide a Mindfreak Events que te envíe uno nuevo.</p></main></body></html>`;
  return new Response(html, { status: 404, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "X-Robots-Tag": "noindex" } });
}
