import { describe, expect, it } from "vitest";
import { nextQuotationNumber, formatQuotationNumber } from "@/features/quotations/numbering";

describe("nextQuotationNumber (migración 109)", () => {
  it("sin cotizaciones y sin número inicial empieza en COT-0001", () => {
    expect(nextQuotationNumber([], null)).toBe("COT-0001");
  });
  it("sigue al número más alto aunque haya huecos", () => {
    expect(nextQuotationNumber(["COT-0001", "COT-0007", "COT-0003"], null)).toBe("COT-0008");
  });
  it("con número inicial y sin cotizaciones usa ese número", () => {
    expect(nextQuotationNumber([], 135)).toBe("COT-0135");
  });
  it("si ya hay cotizaciones por encima del inicial, sigue después de la mayor", () => {
    expect(nextQuotationNumber(["COT-0135", "COT-0136"], 135)).toBe("COT-0137");
  });
  it("si las existentes están por debajo del inicial, salta al inicial", () => {
    expect(nextQuotationNumber(["COT-0029"], 135)).toBe("COT-0135");
  });
  it("pasa de 9999 sin romperse", () => {
    expect(nextQuotationNumber(["COT-9999"], null)).toBe("COT-10000");
    expect(formatQuotationNumber(42)).toBe("COT-0042");
  });
});
