import { read, save } from "./files";
import type { Item } from "./types";
import { readSequence, reserveThrough } from "./sequence";

const maxId = (rows: Item[]) => rows.reduce((max, row) => Math.max(max, row.id), 0);

export class Store {
  private tail = Promise.resolve();
  constructor(private file: string) {}

  list() { return read(this.file); }

  update<T>(fn: (rows: Item[], nextId: number) => T) {
    const operation = this.tail.then(async () => {
      const [rows, savedHigh] = await Promise.all([this.list(), readSequence(this.file)]);
      // On the first legacy mutation capture the maximum *before* e.g. deleting it.
      const previousHigh = Math.max(savedHigh ?? 0, maxId(rows));
      const result = fn(rows, previousHigh + 1);
      const high = Math.max(previousHigh, maxId(rows));
      // Reserve before publishing rows: interruption may skip an id but cannot recycle it.
      if (savedHigh !== high) await reserveThrough(this.file, high);
      await save(this.file, rows);
      return result;
    });
    this.tail = operation.then(() => {}, () => {});
    return operation;
  }
}
