import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/utils/app-url", () => ({ getAppUrl: async () => "https://business.mindfreakevents.com" }));
import { shareSlugLabel, tokenFromSlug, SHARE_LINK_DAYS } from "@/features/share-links/core";

const TOKEN = "0123456789abcdef0123456789abcdef";

describe("enlaces para compartir (migración 110)", () => {
  it("la etiqueta queda legible y sin caracteres raros", () => {
    expect(shareSlugLabel("COT-0135")).toBe("COT-0135");
    expect(shareSlugLabel("Factura Nº 12 / ñandú")).toBe("Factura-N-12-nandu");
    expect(shareSlugLabel("   ")).toBe("doc");
  });
  it("saca el código del final del enlace", () => {
    expect(tokenFromSlug(`COT-0135-${TOKEN}`)).toBe(TOKEN);
    expect(tokenFromSlug(`E310000000123-${TOKEN}`)).toBe(TOKEN);
  });
  it("rechaza enlaces sin código válido", () => {
    expect(tokenFromSlug("COT-0135")).toBeNull();
    expect(tokenFromSlug(`COT-0135-${TOKEN.toUpperCase()}`)).toBeNull();
    expect(tokenFromSlug(`COT-0135-${TOKEN}x`)).toBeNull();
  });
  it("vence en 30 días", () => {
    expect(SHARE_LINK_DAYS).toBe(30);
  });
});
