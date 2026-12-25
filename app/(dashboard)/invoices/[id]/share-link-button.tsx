"use client";

import { useState, useTransition } from "react";
import { FileDown } from "lucide-react";
import { getInvoicePdfDataAction, uploadInvoicePdfAction } from "@/features/invoices/actions";
import { getEcfShareLinkAction } from "@/features/invoices/ecf-files";
import { Button } from "@/components/ui/button";
import { ShareLinkBox } from "@/components/share/share-link-box";
import type { ShareLinkResult } from "@/features/share-links/core";
import { toast } from "@/components/ui/toaster";

// Cloudflare Workers no soporta la compilación dinámica de WASM que usa
// yoga-layout para el layout del PDF, así que el render (`pdf()`) se hace
// acá, en el navegador. El servidor solo entrega los datos y sube el
// resultado a Storage. Ver features/invoices/actions.ts.
async function blobToBase64(blob: Blob): Promise<string> {
  const buffer = await blob.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

export function InvoiceShareLinkButton({
  invoiceId,
  electronic = false,
  ecfPdfAttached = false,
}: {
  invoiceId: string;
  /** Factura electrónica: al cliente se le comparte el PDF del e-CF de la DGII; el del ERP es copia interna. */
  electronic?: boolean;
  ecfPdfAttached?: boolean;
}) {
  const [isPending, startTransition] = useTransition();
  const [link, setLink] = useState<ShareLinkResult | null>(null);
  const url = link?.url ?? null;
  const [which, setWhich] = useState<"dgii" | "interna" | null>(null);

  function handleDgii() {
    startTransition(async () => {
      const res = await getEcfShareLinkAction(invoiceId);
      if (res.error || !res.url) {
        toast.error(res.error ?? "No se pudo generar el enlace.");
        return;
      }
      setWhich("dgii");
      setLink(res);
    });
  }

  function handleGenerate() {
    startTransition(async () => {
      const { payload, error } = await getInvoicePdfDataAction(invoiceId);
      if (error || !payload) {
        toast.error(error ?? "No se pudo obtener los datos de la factura.");
        return;
      }

      // Import dinámico: @react-pdf/renderer solo debe cargarse y
      // ejecutarse en el navegador. Un import estático top-level se
      // ejecutaría también en el server-side render de Cloudflare Workers
      // (aunque el componente sea "use client"), y Workers no soporta la
      // compilación WASM dinámica que usa yoga-layout para el layout.
      const [{ pdf }, { InvoicePdfDocument }, { InvoiceElectronicPdfDocument }] = await Promise.all([
        import("@react-pdf/renderer"),
        import("@/lib/pdf/invoice-document"),
        import("@/lib/pdf/invoice-electronic-document"),
      ]);

      const doc =
        payload.billingType === "ELECTRONIC"
          ? InvoiceElectronicPdfDocument(payload.data)
          : InvoicePdfDocument(payload.data);

      const blob = await pdf(doc).toBlob();
      const pdfBase64 = await blobToBase64(blob);

      const result = await uploadInvoicePdfAction(invoiceId, pdfBase64);
      if (result.error || !result.url) {
        toast.error(result.error ?? "No se pudo subir el PDF.");
        return;
      }
      setWhich(electronic ? "interna" : null);
      setLink(result);
    });
  }

  return (
    <div className="flex flex-col gap-2">
      {electronic ? (
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            loading={isPending}
            onClick={handleDgii}
            disabled={!ecfPdfAttached}
            icon={<FileDown size={14} />}
            hint={
              ecfPdfAttached
                ? "Enlace al PDF del e-CF que generó la DGII: es el comprobante válido para el cliente."
                : "Adjunta primero el e-CF de la DGII en la tarjeta «Factura electrónica (e-CF)»."
            }
          >
            Compartir e-CF de la DGII
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            loading={isPending}
            onClick={handleGenerate}
            hint="PDF del sistema marcado «Copia interna»: no es comprobante fiscal. Para el cliente usa el e-CF de la DGII."
          >
            Copia interna (PDF del sistema)
          </Button>
          {!ecfPdfAttached && (
            <span className="text-xs text-brand-warning">Para el cliente: adjunta primero el e-CF de la DGII.</span>
          )}
        </div>
      ) : (
        <Button
          type="button"
          variant="outline"
          size="sm"
          loading={isPending}
          onClick={handleGenerate}
          icon={<FileDown size={14} />}
        >
          Generar PDF / Link para compartir
        </Button>
      )}
      {url && which && (
        <span className="text-xs text-brand-muted">
          {which === "dgii" ? "Enlace al e-CF de la DGII (el comprobante válido)." : "Copia interna: no la envíes al cliente como factura."}
        </span>
      )}
      {link?.url && <ShareLinkBox key={link.linkId ?? link.url} link={link} />}
    </div>
  );
}
