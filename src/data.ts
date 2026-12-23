import { constants } from "node:fs";
import { access, mkdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { catalog } from "./catalog";
import { read } from "./files";

function collections(dir: string): string[] {
  return catalog.flatMap((department) =>
    department.resources.map(({ path }) => join(dir, path + ".json")));
}

export async function storageReady(dir: string): Promise<boolean> {
  try {
    // Atomic saves also need write and traverse permissions on the parent directory.
    await Promise.all(collections(dir).map(async (file) => {
      await access(dirname(file), constants.W_OK | constants.X_OK);
      await access(file, constants.R_OK);
    }));
    return true;
  } catch {
    return false;
  }
}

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
  }
  if (!(await storageReady(dir))) throw new Error("DATA_DIR is not writable");
}
