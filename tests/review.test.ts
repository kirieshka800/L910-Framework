import assert from "node:assert/strict";
import { readFile, writeFile, unlink } from "node:fs/promises";
import { join } from "node:path";
import { test } from "node:test";
import { setup } from "./suite";
import { Store } from "../src/store";
import { Records } from "../src/records";

const item = { name: "test", active: true, date: "2026-01-02", value: 5, tags: [] };

test("Removing a legacy highest id must not recycle a record URL on restart", async (t) => {
  const { dir } = await setup(t);
  const file = join(dir, "pub", "visitors.json");
  await writeFile(file, JSON.stringify([{ ...item, id: 8 }]));
  const open = () => new Records(new Store(file), false);
  await open().remove(8);
  const records = open();
  const added = await Promise.all([records.add(item), records.add(item)]);
  assert.deepEqual(added.map(x => x.id), [9, 10]);
  await records.remove(10);
  assert.equal((await open().add(item)).id, 11);
  await assert.rejects(open().get(8));
  assert.ok(Array.isArray(JSON.parse(await readFile(file, "utf8"))));
});

test("Readiness notices damage after startup without exposing or changing the collection", async (t) => {
  const { dir, url } = await setup(t);
  const file = join(dir, "pub", "visitors.json");
  const original = await readFile(file, "utf8");
  const probe = () => fetch(new URL("/health/ready", url));
  assert.equal((await probe()).status, 200);
  await writeFile(file, "{broken");
  const response = await probe();
  assert.equal(response.status, 503);
  assert.deepEqual(await response.json(), { status: "unavailable" });
  assert.equal(await readFile(file, "utf8"), "{broken");
  assert.equal((await fetch(new URL("/health/live", url))).status, 200);
  await writeFile(file, original);
  assert.equal((await probe()).status, 200);

  await writeFile(file + ".seq", "broken counter");
  assert.equal((await probe()).status, 503);
  await assert.rejects(new Records(new Store(file), false).add(item), /Invalid sequence/);
  assert.equal(await readFile(file, "utf8"), original);
  await unlink(file + ".seq");
  assert.equal((await probe()).status, 200);
});
