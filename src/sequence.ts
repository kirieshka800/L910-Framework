import { readFile } from "node:fs/promises";
import { writeAtomic } from "./files";

// A sidecar preserves the public JSON array format used by existing installations.
export const sequenceFile = (file: string) => file + ".seq";

export async function readSequence(file: string): Promise<number | undefined> {
  let text: string;
  try {
    text = (await readFile(sequenceFile(file), "utf8")).trim();
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return undefined; // pre-upgrade collection
    throw error;
  }
  const id = Number(text);
  if (!/^(0|[1-9]\d*)$/.test(text) || !Number.isSafeInteger(id))
    throw new Error("Invalid sequence: " + sequenceFile(file));
  return id;
}

export async function reserveThrough(file: string, id: number) {
  await writeAtomic(sequenceFile(file), String(id) + "\n");
}
