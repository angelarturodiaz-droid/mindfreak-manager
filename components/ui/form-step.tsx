import type { ReactNode } from "react";
import { InfoHint } from "./info-hint";

/**
 * Paso numerado de un formulario largo (13-dic: gasto por pasos ①②③④).
 * Cada paso es un bloque con su número, título y, si hace falta, una ⓘ y una
 * línea corta de ayuda. Así el formulario se lee de arriba abajo sin perderse.
 */
export function FormStep({
  step,
  title,
  description,
  info,
  aside,
  children,
}: {
  step: number;
  title: string;
  /** Una línea corta debajo del título. Lo largo va en la ⓘ. */
  description?: ReactNode;
  info?: string;
  /** Algo a la derecha del título (ej. una etiqueta de estado). */
  aside?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="flex flex-col gap-4 rounded-[var(--radius-lg)] border border-brand-border bg-brand-surface p-4 shadow-[var(--shadow-sm)] sm:p-5">
      <header className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span
            aria-hidden
            className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-accent-light text-xs font-semibold text-brand-accent"
          >
            {step}
          </span>
          <div>
            <h2 className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-text">
              <span className="sr-only">Paso {step}: </span>
              {title}
              {info && <InfoHint text={info} label={`Ayuda: ${title}`} />}
            </h2>
            {description && <p className="mt-0.5 text-xs text-brand-muted">{description}</p>}
          </div>
        </div>
        {aside}
      </header>
      {children}
    </section>
  );
}
