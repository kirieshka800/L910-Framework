import { read, save } from "./files";
import { Item } from "./types";
export class Store {
  private tail = Promise.resolve();
  constructor(private file: string) {}
  list() {
    return read(this.file);
  }
  update<T>(fn: (rows: Item[]) => T) {
    const operation = this.tail.then(async () => {
      const rows = await this.list();
      const result = fn(rows);
      await save(this.file, rows);
      return result;
    });
    this.tail = operation.then(
      () => {},
      () => {},
    );
    return operation;
  }
}
