import assert from "node:assert/strict";
import { mkdtemp, mkdir, writeFile, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { prepareData } from "../src/data";

test("Startup rejects damaged data without replacing the existing collection", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "l910-invalid-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  await mkdir(join(dir, "pub"));
  const file = join(dir, "pub", "drinks.json");
  const row = { id: 1, name: "test", active: true, date: "2026-01-02", value: 5, tags: [] };
  for (const text of ["{", "{}", JSON.stringify([row, row]), JSON.stringify([{ ...row, id: -1 }])]) {
    await writeFile(file, text);
    await assert.rejects(prepareData(dir), /Invalid collection/);
    assert.equal(await readFile(file, "utf8"), text);
  }
});
