// Guardados optimistas de una fila, en orden. Los cambios de una misma fila van de uno en
// uno: con dos clics rápidos y red lenta, si llegaran desordenados la base de datos se
// quedaría con el penúltimo. Y si uno falla, dice a qué valores hay que volver: los últimos
// que el servidor confirmó, no los que hubiera en pantalla (que pueden no haberse guardado).

interface SaveResult { error: { code?: string; message: string } | null }

export function createRowWriter<T extends { id: string }>() {
  const tails = new Map<string, Promise<unknown>>();
  // Por fila y campo con algún guardado en curso: último valor confirmado y último cambio pedido
  const fields = new Map<string, Map<keyof T, { confirmed: unknown; latest: number }>>();
  let seq = 0;
  let pending = 0;

  return {
    // row: la fila antes del cambio. revert: campos que hay que restaurar si ha fallado
    // (vacío si un cambio posterior ya manda sobre ellos).
    async write<R extends SaveResult>(row: T, updates: Partial<T>, save: () => PromiseLike<R>) {
      const id = row.id;
      const mine = ++seq;
      const keys = Object.keys(updates) as (keyof T)[];
      const state = fields.get(id) ?? new Map<keyof T, { confirmed: unknown; latest: number }>();
      fields.set(id, state);
      for (const key of keys) {
        const field = state.get(key);
        if (field) field.latest = mine;
        else state.set(key, { confirmed: row[key], latest: mine });
      }

      pending++;
      const run = async () => save();
      const request = (tails.get(id) ?? Promise.resolve()).then(run, run);
      tails.set(id, request);
      try {
        const result = await request;
        const revert: Partial<T> = {};
        for (const key of keys) {
          const field = state.get(key)!;
          if (!result.error) field.confirmed = updates[key];
          else if (field.latest === mine) revert[key] = field.confirmed as T[keyof T];
        }
        return { ...result, revert };
      } finally {
        pending--;
        for (const key of keys) if (state.get(key)?.latest === mine) state.delete(key);
        if (state.size === 0 && fields.get(id) === state) fields.delete(id);
        if (tails.get(id) === request) tails.delete(id);
      }
    },
    // Con algo a medio guardar no conviene releer la lista: pisaría el cambio
    busy: () => pending > 0,
  };
}
