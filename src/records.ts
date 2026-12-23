import type { Item } from "./types";
import { Store } from "./store";
import { Failure } from "./error";
import { validate } from "./validate";

function find(rows: Item[], id: number): Item {
  const match = rows.find((row) => row.id === id);
  if (!match) throw new Failure(404, "Запись не найдена");
  return match;
}

type Patch = { kind: "toggle" } | { kind: "issue"; delta: 1 | -1 };

function parsePatch(input: unknown, tracksIssued: boolean): Patch {
  if (input !== null && typeof input === "object") {
    if ("toggle" in input && input.toggle === true) return { kind: "toggle" };
    if (tracksIssued && "delta" in input && (input.delta === 1 || input.delta === -1))
      return { kind: "issue", delta: input.delta };
  }
  throw new Failure(422, "Нужно toggle: true или delta: 1 / -1");
}

/** Operations on a collection. All read-modify-write steps run in the store's queue. */
export class Records {
  constructor(private readonly store: Store, private readonly tracksIssued: boolean) {}

  list() { return this.store.list(); }

  async get(id: number) { return find(await this.list(), id); }

  private checkQuantity(row: Item): Item {
    if (this.tracksIssued && (!Number.isSafeInteger(row.value) || row.value < 0 ||
        (row.issued ?? 0) > row.value))
      throw new Failure(422, "Проверьте запрошенное и выданное количество");
    return row;
  }

  add(input: unknown) {
    return this.store.update((rows) => {
      const id = rows.reduce((max, row) => Math.max(max, row.id), 0) + 1;
      if (!Number.isSafeInteger(id)) throw new Failure(409, "Нет свободного идентификатора");
      const row = this.checkQuantity(validate(input, id));
      rows.push(row);
      return row;
    });
  }

  replace(id: number, input: unknown) {
    return this.store.update((rows) => {
      const row = find(rows, id);
      // The form omits image/issued to keep the previous value.
      return this.checkQuantity(Object.assign(row, validate(input, id)));
    });
  }

  patch(id: number, input: unknown) {
    const patch = parsePatch(input, this.tracksIssued);
    return this.store.update((rows) => {
      const row = find(rows, id);
      if (patch.kind === "toggle") row.active = !row.active;
      else {
        const issued = (row.issued ?? 0) + patch.delta;
        if (issued < 0 || issued > row.value)
          throw new Failure(422, "Выдано должно быть от 0 до запрошенного");
        row.issued = issued;
      }
      return row;
    });
  }

  remove(id: number) {
    return this.store.update((rows) => {
      rows.splice(rows.indexOf(find(rows, id)), 1);
    });
  }
}
