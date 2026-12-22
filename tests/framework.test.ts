import { test } from "node:test";
import assert from "node:assert/strict";
import { setup } from "./suite";
import { Item } from "../src/types";
test("Каталог, интерфейс, ошибки и очередь", async (t) => {
  const { url } = await setup(t);
  assert.equal(((await (await fetch(url)).json()) as unknown[]).length, 5);
  for (const path of [
    "/",
    "/admin?dept=2",
    "/home.js",
    "/home.css",
    "/departments.jpg",
    "/hall.jpg",
    "/gorynych.jpg",
    "/dota.png",
    "/admin?dept=0",
    "/client.js",
    "/style.css",
  ])
    assert.equal((await fetch(new URL(path, url))).status, 200);
  const base = url + "/pub/drinks";
  assert.equal((await fetch(base, { method: "PUT" })).status, 405);
  assert.equal((await fetch(url + "/missing")).status, 404);
  const post = (body: string) =>
    fetch(base, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body,
    });
  assert.equal((await post("{")).status, 400);
  assert.equal((await post("x".repeat(70000))).status, 413);
  const rows = await Promise.all(
    Array.from(
      { length: 6 },
      async () =>
        (await (
          await post(
            JSON.stringify({
              name: "Квас",
              value: 10,
              active: true,
              date: "2026-01-01",
              tags: [],
            }),
          )
        ).json()) as Item,
    ),
  );
  assert.equal(new Set(rows.map((x) => x.id)).size, 6);
  assert.equal(
    ((await (await fetch(base + "?q=Квас")).json()) as { total: number }).total,
    7,
  );
});
