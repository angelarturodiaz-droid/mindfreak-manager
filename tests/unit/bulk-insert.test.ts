import { describe, expect, it } from "vitest";
import { bulkInsertWithChildren, type BulkItem } from "@/lib/utils/bulk-insert";

type P = { name: string };
type C = { full_name: string };

function make(n: number, withChild = true): BulkItem<P, C>[] {
  return Array.from({ length: n }, (_, i) => ({
    row: i + 2,
    name: `Cliente ${i + 1}`,
    parent: { name: `Cliente ${i + 1}` },
    children: withChild ? [{ full_name: `Contacto ${i + 1}` }] : [],
  }));
}

describe("bulkInsertWithChildren", () => {
  it("guarda 47 filas con solo 2 llamadas (límite de 50 de Cloudflare)", async () => {
    let calls = 0;
    const parents: unknown[] = [];
    const children: { parentId: string; child: C }[] = [];
    let n = 0;
    const r = await bulkInsertWithChildren(make(47), {
      newId: () => `id-${++n}`,
      insertParents: async (rows) => (calls++, parents.push(...rows), { error: null }),
      insertChildren: async (rows) => (calls++, children.push(...rows), { error: null }),
    });
    expect(r).toEqual({ imported: 47, failed: [], childFailed: [] });
    expect(calls).toBe(2);
    expect(parents).toHaveLength(47);
    expect(children[0]).toEqual({ parentId: "id-1", child: { full_name: "Contacto 1" } });
    expect(children[46].parentId).toBe("id-47");
  });

  it("parte en bloques", async () => {
    let calls = 0;
    const r = await bulkInsertWithChildren(make(5, false), {
      chunkSize: 2,
      insertParents: async () => (calls++, { error: null }),
      insertChildren: async () => (calls++, { error: null }),
    });
    expect(r.imported).toBe(5);
    expect(calls).toBe(3);
  });

  it("si el bloque falla, reintenta fila por fila y guarda las buenas", async () => {
    const saved: string[] = [];
    const r = await bulkInsertWithChildren(make(3), {
      insertParents: async (rows) => {
        if (rows.some((x) => x.name === "Cliente 2")) return { error: { message: "duplicado" } };
        saved.push(...rows.map((x) => x.name));
        return { error: null };
      },
      insertChildren: async () => ({ error: null }),
    });
    expect(r.imported).toBe(2);
    expect(saved).toEqual(["Cliente 1", "Cliente 3"]);
    expect(r.failed).toEqual([{ row: 3, name: "Cliente 2", error: "duplicado" }]);
  });

  it("informa los contactos que no se pudieron guardar", async () => {
    const r = await bulkInsertWithChildren(make(2), {
      insertParents: async () => ({ error: null }),
      insertChildren: async (rows) =>
        rows.some((x) => x.child.full_name === "Contacto 2") ? { error: { message: "correo inválido" } } : { error: null },
    });
    expect(r.imported).toBe(2);
    expect(r.childFailed).toEqual([{ row: 3, name: "Cliente 2", error: "correo inválido" }]);
  });
});
