import { constants } from "node:fs";
import { access, mkdir, stat, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { catalog } from "./catalog";
import { read } from "./files";
import { readSequence } from "./sequence";

function collections(dir: string): string[] {
  return catalog.flatMap((department) =>
    department.resources.map(({ path }) => join(dir, path + ".json")));
}

/** Cache only a validated file identity. Atomic replacement or in-place edits invalidate it. */
export function createReadiness(dir: string): () => Promise<boolean> {
  const validated = new Map<string, string>();
  let checking: Promise<boolean> | undefined;
  async function check() {
    try {
      await Promise.all(collections(dir).map(async (file) => {
        await access(dirname(file), constants.W_OK | constants.X_OK);
        await access(file, constants.R_OK);
        const info = await stat(file, { bigint: true });
        const signature = [info.dev, info.ino, info.size, info.mtimeNs, info.ctimeNs].join(":");
        if (validated.get(file) !== signature) {
          await read(file);
          validated.set(file, signature);
        }
        // A missing sidecar is normal on pre-upgrade volumes; an invalid one is not.
        await readSequence(file);
      }));
      return true;
    } catch { return false; }
  }
  return () => checking ??= check().finally(() => { checking = undefined; });
}

// One-off check for callers that don't retain a readiness probe.
export const storageReady = (dir: string) => createReadiness(dir)();

export async function prepareData(dir: string) {
  for (const file of collections(dir)) {
    await mkdir(dirname(file), { recursive: true, mode: 0o700 });
    try {
      // Exclusive creation never truncates an existing volume, including on restart.
      await writeFile(file, "[]\n", { flag: "wx", mode: 0o600 });
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
    }
    // Fail before accepting clients if an existing collection is malformed.
    await read(file);
    await readSequence(file);
    await access(dirname(file), constants.W_OK | constants.X_OK);
  }
}
