import { readFile, writeFile, rename } from "node:fs/promises";
import { Item } from "./types";
import { validate } from "./validate";
export async function read(file: string): Promise<Item[]> {
  const rows: Item[] = JSON.parse(await readFile(file, "utf8"));
  return rows.map((row) => validate(row, row.id));
}
export async function save(file: string, rows: Item[]) {
  await writeFile(file + ".tmp", JSON.stringify(rows, null, 2) + "\n");
  await rename(file + ".tmp", file);
}
