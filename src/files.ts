import { readFile, writeFile, rename } from "node:fs/promises";
import type { Item } from "./types";
import { validate } from "./validate";

export async function read(file: string): Promise<Item[]> {
  const text = await readFile(file, "utf8");
  try {
    const rows: unknown = JSON.parse(text);
    if (!Array.isArray(rows)) throw new Error();
    const seen = new Set<number>();
    return rows.map((row: unknown) => {
      if (row === null || typeof row !== "object" || !("id" in row) || typeof row.id !== "number" ||
          !Number.isSafeInteger(row.id) || row.id < 1 || seen.has(row.id)) throw new Error();
      seen.add(row.id);
      return validate(row, row.id);
    });
  } catch {
    // Storage corruption is a server error, not a 422 from the client's input validator.
    throw new Error("Invalid collection: " + file);
  }
}

export async function writeAtomic(file: string, text: string) {
  await writeFile(file + ".tmp", text, { mode: 0o600, flush: true });
  await rename(file + ".tmp", file);
}

export async function save(file: string, rows: Item[]) {
  await writeAtomic(file, JSON.stringify(rows, null, 2) + "\n");
}
