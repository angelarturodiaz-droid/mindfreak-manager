"use client";

import { useState } from "react";
import { Download, Link2, Ban } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { toast } from "@/components/ui/toaster";
import { revokeShareLinkAction } from "@/features/share-links/actions";
import type { ShareLinkResult } from "@/features/share-links/core";

/**
 * Enlace para compartir con el cliente (25-dic-2026, migración 110): por el dominio propio, con su fecha de
 * vencimiento y el botón para desactivarlo si se mandó por error.
 */
export function ShareLinkBox({ link, onRevoked }: { link: ShareLinkResult; onRevoked?: () => void }) {
  const [revoked, setRevoked] = useState(false);
  if (!link.url) return null;
  const url = link.url;
  const expires = link.expiresAt
    ? new Intl.DateTimeFormat("es-DO", { day: "numeric", month: "short", year: "numeric" }).format(new Date(link.expiresAt))
    : null;

  if (revoked) {
    return <p className="text-xs text-brand-muted">Enlace desactivado: quien lo abra verá «enlace no disponible». Genera uno nuevo si hace falta.</p>;
  }

  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <a href={link.downloadUrl ?? url} target="_blank" rel="noreferrer">
        <Button type="button" variant="secondary" size="sm" icon={<Download size={14} />}>
          Descargar PDF
        </Button>
      </a>
      <input
        readOnly
        value={url}
        onFocus={(e) => e.currentTarget.select()}
        aria-label="Enlace para compartir"
        className="w-80 max-w-full rounded-[var(--radius-md)] border border-brand-border bg-brand-surface px-2 py-1 text-xs text-brand-muted"
      />
      <Button
        type="button"
        variant="ghost"
        size="sm"
        icon={<Link2 size={14} />}
        onClick={() => {
          navigator.clipboard.writeText(url);
          toast.success("Enlace copiado");
        }}
      >
        Copiar
      </Button>
      {expires && <span className="text-xs text-brand-muted">Vence el {expires}</span>}
      {link.linkId && (
        <ConfirmButton
          label="Desactivar"
          variant="secondary"
          icon={<Ban size={14} />}
          hint="Si mandaste el enlace por error, desactívalo: quien lo abra verá «enlace no disponible»."
          confirmTitle="¿Desactivar este enlace?"
          confirmMessage="Quien lo abra verá «enlace no disponible». El PDF no se borra y puedes generar un enlace nuevo cuando quieras."
          confirmLabel="Desactivar enlace"
          onConfirm={async () => {
            const res = await revokeShareLinkAction(link.linkId!);
            if (res.error) throw new Error(res.error);
            setRevoked(true);
            onRevoked?.();
          }}
          successMessage="Enlace desactivado"
        />
      )}
    </div>
  );
}
