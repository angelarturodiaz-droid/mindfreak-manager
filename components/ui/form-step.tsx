"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Check, ChevronDown, ChevronUp } from "lucide-react";
import { InfoHint } from "./info-hint";

/**
 * Paso numerado de un formulario largo (13-dic: gasto por pasos ①②③④).
 *
 * Con `collapsible`, el paso se pliega: cerrado muestra en una línea lo que se llenó (`line`) y un ✓ cuando
 * está completo (`done`); abierto muestra los campos y, si se da `onContinue`, el botón «Continuar →».
 * Los campos de un paso cerrado siguen en el formulario (solo se ocultan), así se envían y no se pierden.
 */
export function FormStep({
  step,
  title,
  description,
  info,
  aside,
  children,
  collapsible = false,
  open = true,
  onToggle,
  line,
  done = false,
  warn = false,
  onContinue,
  continueLabel = "Continuar",
}: {
  step: number;
  title: string;
  /** Una línea corta debajo del título (con el paso abierto). Lo largo va en la ⓘ. */
  description?: ReactNode;
  info?: string;
  /** Algo a la derecha del título (ej. una etiqueta de estado). */
  aside?: ReactNode;
  children: ReactNode;
  collapsible?: boolean;
  open?: boolean;
  onToggle?: () => void;
  /** Resumen de una línea con el paso cerrado. */
  line?: ReactNode;
  done?: boolean;
  /** Falta algo para poder guardar. */
  warn?: boolean;
  onContinue?: () => void;
  continueLabel?: string;
}) {
  const isOpen = !collapsible || open;
  const badge = (
    <span
      aria-hidden
      className={`mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${
        warn
          ? "bg-brand-warning-bg text-brand-warning"
          : done && !isOpen
            ? "bg-brand-success-bg text-brand-success"
            : "bg-brand-accent-light text-brand-accent"
      }`}
    >
      {warn ? "!" : done && !isOpen ? <Check size={14} strokeWidth={3} /> : step}
    </span>
  );
  const heading = (
    <div className="min-w-0">
      <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-text">
        <span className="sr-only">Paso {step}: </span>
        {title}
      </span>
      {isOpen
        ? description && <p className="mt-0.5 text-xs text-brand-muted">{description}</p>
        : line && <p className="mt-0.5 truncate text-xs text-brand-muted">{line}</p>}
    </div>
  );

  return (
    <section
      data-step={step}
      id={`paso-${step}`}
      className={`scroll-mt-4 rounded-[var(--radius-lg)] border bg-brand-surface shadow-[var(--shadow-sm)] ${
        collapsible && isOpen ? "border-brand-accent/40" : "border-brand-border"
      }`}
    >
      <header className="flex items-start justify-between gap-3 p-4 sm:px-5">
        {collapsible ? (
          <button
            type="button"
            onClick={onToggle}
            aria-expanded={isOpen}
            aria-controls={`paso-${step}-campos`}
            className="flex min-w-0 flex-1 items-start gap-3 text-left"
          >
            {badge}
            {heading}
          </button>
        ) : (
          <div className="flex min-w-0 flex-1 items-start gap-3">
            {badge}
            {heading}
          </div>
        )}
        <div className="flex shrink-0 items-center gap-2">
          {info && isOpen && <InfoHint text={info} label={`Ayuda: ${title}`} />}
          {aside}
          {collapsible && (
            <button
              type="button"
              onClick={onToggle}
              tabIndex={-1}
              className="inline-flex items-center gap-1 text-xs text-brand-accent"
            >
              {isOpen ? <ChevronUp size={16} aria-hidden /> : <>Cambiar <ChevronDown size={16} aria-hidden /></>}
            </button>
          )}
        </div>
      </header>
      <div id={`paso-${step}-campos`} className={isOpen ? "flex flex-col gap-4 px-4 pb-4 sm:px-5 sm:pb-5" : "hidden"}>
        {children}
        {onContinue && (
          <div className="flex justify-end">
            <button
              type="button"
              onClick={onContinue}
              className="rounded-[var(--radius-md)] border border-brand-border px-3 py-1.5 text-sm font-medium text-brand-accent hover:bg-brand-surface-hover"
            >
              {continueLabel} →
            </button>
          </div>
        )}
      </div>
    </section>
  );
}

/** Qué paso está abierto (uno a la vez) y cuáles ya se vieron. */
export function useSteps(initial: number | null) {
  const [openStep, setOpenStep] = useState<number | null>(initial);
  const [visited, setVisited] = useState<ReadonlySet<number>>(() => new Set(initial ? [initial] : []));
  const go = useCallback((n: number) => {
    setOpenStep(n);
    setVisited((v) => (v.has(n) ? v : new Set(v).add(n)));
    window.setTimeout(() => {
      const el = document.getElementById(`paso-${n}`);
      if (el && el.getBoundingClientRect().top < 0) el.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 30);
  }, []);
  const toggle = useCallback((n: number) => {
    setOpenStep((cur) => (cur === n ? null : n));
    setVisited((v) => (v.has(n) ? v : new Set(v).add(n)));
  }, []);
  return { openStep, visited, go, toggle };
}

/**
 * Lo escrito en el formulario, para los resúmenes de una línea. Se refresca con cada cambio
 * (y con `refresh()` para los campos que se llenan por código, como los buscadores).
 */
export function useFormSnapshot() {
  const formRef = useRef<HTMLFormElement>(null);
  const [snap, setSnap] = useState<Record<string, string>>({});
  const refresh = useCallback(() => {
    window.setTimeout(() => {
      const form = formRef.current;
      if (!form) return;
      const next: Record<string, string> = {};
      new FormData(form).forEach((v, k) => {
        if (typeof v === "string" && !(k in next)) next[k] = v;
      });
      setSnap(next);
    }, 0);
  }, []);
  useEffect(() => {
    refresh();
  }, [refresh]);
  return { formRef, snap, refresh };
}

/**
 * Valida el formulario antes de enviarlo. Si falta un dato en un paso cerrado, abre ese paso y señala el
 * campo (el formulario debe llevar `noValidate`). Devuelve true si se puede enviar.
 */
export function validateSteps(e: FormEvent<HTMLFormElement>, go: (n: number) => void): boolean {
  const form = e.currentTarget;
  if (form.checkValidity()) return true;
  const field = form.querySelector<HTMLInputElement>("input:invalid, select:invalid, textarea:invalid");
  const n = Number(field?.closest("[data-step]")?.getAttribute("data-step"));
  if (n) go(n);
  window.setTimeout(() => {
    // Campo oculto de un buscador: se señala el buscador visible del mismo paso.
    if (field && field.type !== "hidden") field.reportValidity();
    else field?.closest("[data-step]")?.querySelector<HTMLElement>("input:not([type=hidden])")?.focus();
  }, 60);
  return false;
}
