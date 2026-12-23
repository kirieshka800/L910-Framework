import assert from "node:assert/strict";
import { test } from "node:test";
import { setup } from "./suite";
import type { Item } from "../src/types";

const sample = { name: "  Контроль  ", date: "2026-03-01", value: 3, active: true, tags: [] };
const json = (method: string, value: unknown): RequestInit => ({
  method, headers: { "Content-Type": "application/json; charset=utf-8" }, body: JSON.stringify(value),
});

test("PUT сохраняет необязательную картинку; пустая строка её очищает", async (t) => {
  const { url } = await setup(t);
  const base = url + "/dota/memes";
  const image = "data:image/png;base64,QQ==";
  const created = await fetch(base, json("POST", { ...sample, image }));
  assert.equal(created.status, 201);
  const row: Item = await created.json();
  assert.equal(row.name, "Контроль");
  const path = base + "/" + row.id;
  const kept = await fetch(path, json("PUT", { ...sample, id: -1 }));
  assert.equal(kept.status, 200);
  assert.deepEqual(await kept.json(), row);
  const cleared = await fetch(path, json("PUT", { ...sample, image: "" }));
  assert.equal((await cleared.json() as Item).image, "");
});

test("Правила PATCH, приоритет ошибок и восстановление очереди после отказа", async (t) => {
  const { url } = await setup(t);
  const base = url + "/army/requests";
  const created: Item = await (await fetch(base, json("POST", { ...sample, issued: 2 }))).json();
  const path = base + "/" + created.id;
  const both = await fetch(path, json("PATCH", { toggle: true, delta: 1 }));
  assert.deepEqual(await both.json(), { ...created, active: false });
  assert.equal((await fetch(path, json("PUT", { ...sample, value: 1 }))).status, 422);
  const next = await fetch(path, json("PATCH", { delta: 1 }));
  assert.deepEqual(await next.json(), { ...created, active: false, issued: 3 });
  assert.equal((await fetch(base + "/999999", json("PATCH", {}))).status, 422);
  assert.equal((await fetch(url + "/pub/drinks/1", json("PATCH", { delta: 1 }))).status, 422);
  assert.equal((await fetch(base + "/00", { method: "PUT" })).status, 400);
});

test("Предел тела 64 КиБ измеряется в байтах; сортировка и фильтры проверяются", async (t) => {
  const { url } = await setup(t);
  const base = url + "/pub/drinks";
  const content = JSON.stringify(sample);
  const atLimit = content + " ".repeat(65536 - Buffer.byteLength(content));
  const options = { method: "POST", headers: { "Content-Type": "application/json" } };
  assert.equal((await fetch(base, { ...options, body: atLimit })).status, 201);
  assert.equal((await fetch(base, { ...options, body: atLimit + " " })).status, 413);
  assert.equal((await fetch(base, { method: "POST", body: content })).status, 415);
  for (const query of ["sort=bogus", "active=1", "order=down", "page=0", "limit=101"]) {
    assert.equal((await fetch(base + "?" + query)).status, 400, query);
  }
});
