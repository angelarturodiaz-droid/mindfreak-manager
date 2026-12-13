import { describe, expect, it } from "vitest";
import {
  applyForeignRetention,
  computeForeignRetention,
  isForeignReview,
  parseForeignRetention,
} from "@/features/fiscal/foreign-retention";
import { expenseNet } from "@/features/profitability/net-of-tax";

const form = (v: Record<string, string>) => (k: string) => v[k] ?? "";

describe("Pago al exterior: tasa elegida e impuesto asumido (migración 108)", () => {
  it("sin tasa elegida no cambia nada (queda por revisar)", () => {
    expect(parseForeignRetention(form({}))).toEqual({ choice: null, error: null });
  });

  it("lee tasa, modo, ITBIS y otra tasa; valida la otra tasa", () => {
    expect(parseForeignRetention(form({ ext_rate: "15", ext_mode: "ASSUMED" })).choice).toMatchObject({ rate: 15, mode: "ASSUMED", itbis: false });
    expect(parseForeignRetention(form({ ext_rate: "OTHER", ext_rate_other: "10", ext_itbis: "on" })).choice).toMatchObject({ rate: 10, mode: "WITHHELD", itbis: true });
    expect(parseForeignRetention(form({ ext_rate: "OTHER", ext_rate_other: "" })).error).toMatch(/otra tasa/);
    expect(parseForeignRetention(form({ ext_rate: "OTHER", ext_rate_other: "120" })).error).toMatch(/otra tasa/);
  });

  it("asumido: el proveedor recibe el total; el ISR es costo extra", () => {
    const a = computeForeignRetention({ rate: 15, mode: "ASSUMED", itbis: false }, { subtotal: 100, total: 100 });
    expect(a).toMatchObject({ isr: 15, isrWithheld: 0, totalWithheld: 0, netPayable: 100, extraCost: 15, itbisAssumed: 0 });
  });

  it("descontado: neto = total − ISR; ITBIS del exterior opcional", () => {
    const a = computeForeignRetention({ rate: 27, mode: "WITHHELD", itbis: true }, { subtotal: 1000, total: 1000 });
    expect(a).toMatchObject({ isr: 270, isrWithheld: 270, netPayable: 730, itbisAssumed: 180 });
  });

  it("aplica a las columnas: estado ajustado, snapshot con la elección", () => {
    const cols = applyForeignRetention(
      { fiscal_status: "REVIEW", isr_rate: 0, isr_base_pct: 100, itbis_retention_pct: 0, isr_withheld: 0, itbis_withheld: 0, total_withheld: 0, net_payable: 500, fiscal_snapshot: { status: "REVIEW" } },
      { rate: 15, mode: "ASSUMED", itbis: false, note: "Google Ads" },
      { subtotal: 500, total: 500 },
    );
    expect(cols.fiscal_status).toBe("OVERRIDDEN");
    expect(cols.net_payable).toBe(500);
    expect(cols.total_withheld).toBe(0);
    expect((cols.fiscal_snapshot as unknown as { foreign_retention: { isr: number; mode: string; reason: string } }).foreign_retention).toMatchObject({ isr: 75, mode: "ASSUMED" });
    expect((cols.fiscal_snapshot as unknown as { foreign_retention: { reason: string } }).foreign_retention.reason).toMatch(/asumido por Mindfreak.*Google Ads/);
  });

  it("solo aparece en pagos al exterior en revisión", () => {
    expect(isForeignReview({ operationType: "PAGO_EXTERIOR", status: "REVIEW" })).toBe(true);
    expect(isForeignReview({ operationType: "COMPRA_LOCAL", status: "REVIEW" })).toBe(false);
    expect(isForeignReview({ operationType: "PAGO_EXTERIOR", status: "APPLIED" })).toBe(false);
  });

  it("la rentabilidad suma el ISR asumido como costo", () => {
    expect(expenseNet({ subtotal: 100, total: 100, exchange_rate: 60, isr_assumed: 15 })).toBe(6900);
  });
});
