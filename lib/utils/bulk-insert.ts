/**
 * Guardado en bloque para las importaciones desde Excel (29-dic-2026).
 *
 * En Cloudflare (plan gratis) cada acción puede hacer como máximo 50 llamadas a la base. Guardar fila por fila
 * (cliente + contactos = 2 llamadas) cortaba la importación cerca de la fila 23. Aquí se guardan todos los registros
 * principales en una llamada por bloque y todos los hijos (contactos) en otra. Los ids se generan aquí para poder
 * enlazar los hijos sin pedirlos de vuelta. Si un bloque falla, se reintenta fila por fila para saber cuál fue.
 */
export type BulkItem<P, C> = { row: number; name: string; parent: P; children: C[] };
type DbResult = { error: { message: string } | null };

export type BulkInsertResult = {
  imported: number;
  failed: { row: number; name: string; error: string }[];
  /** Filas guardadas cuyos hijos (contactos) no se pudieron guardar. */
  childFailed: { row: number; name: string; error: string }[];
};

export async function bulkInsertWithChildren<P extends object, C extends object>(
  items: BulkItem<P, C>[],
  opts: {
    insertParents: (rows: (P & { id: string })[]) => PromiseLike<DbResult>;
    insertChildren: (rows: { parentId: string; child: C }[]) => PromiseLike<DbResult>;
    chunkSize?: number;
    newId?: () => string;
  },
): Promise<BulkInsertResult> {
  const size = Math.max(1, opts.chunkSize ?? 200);
  const newId = opts.newId ?? (() => crypto.randomUUID());
  const failed: BulkInsertResult["failed"] = [];
  const childFailed: BulkInsertResult["childFailed"] = [];
  let imported = 0;

  for (let i = 0; i < items.length; i += size) {
    const chunk = items.slice(i, i + size).map((it) => ({ ...it, id: newId() }));
    let saved = chunk;
    const { error } = await opts.insertParents(chunk.map((it) => ({ ...it.parent, id: it.id })));
    if (error) {
      // Algo en el bloque falló (no se guardó nada del bloque): fila por fila, para guardar las buenas.
      saved = [];
      for (const it of chunk) {
        const one = await opts.insertParents([{ ...it.parent, id: it.id }]);
        if (one.error) failed.push({ row: it.row, name: it.name, error: one.error.message || "No se pudo guardar." });
        else saved.push(it);
      }
    }
    imported += saved.length;

    const withChildren = saved.filter((it) => it.children.length > 0);
    if (!withChildren.length) continue;
    const all = withChildren.flatMap((it) => it.children.map((child) => ({ parentId: it.id, child })));
    const res = await opts.insertChildren(all);
    if (res.error) {
      for (const it of withChildren) {
        const one = await opts.insertChildren(it.children.map((child) => ({ parentId: it.id, child })));
        if (one.error) childFailed.push({ row: it.row, name: it.name, error: one.error.message || "No se pudo guardar el contacto." });
      }
    }
  }
  return { imported, failed, childFailed };
}
