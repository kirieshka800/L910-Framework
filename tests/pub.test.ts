import assert from "node:assert/strict";
import { test } from "node:test";
import { setup, suite } from "./suite";
import { pub } from "../src/api/pub";
import type { Item } from "../src/types";

suite(pub.resources);

test("Пивнуха открывается из каталога и учитывает отключение сорта", async (t) => {
  const { url } = await setup(t);
  const get = (path: string) => fetch(new URL(path, url));
  assert.match(await (await get("/")).text(), /href="\/pub"/);
  for (const [path, type] of [
    ["/pub", "text/html"],
    ["/pub.css", "text/css"],
    ["/pub.js", "text/javascript"],
    ["/pub/labels.webp", "image/webp"],
    ["/pub/tavern.webp", "image/webp"],
    ["/pub/tap.webp", "image/webp"],
  ]) {
    const res = await get(path);
    assert.equal(res.status, 200);
    assert.equal(res.headers.get("content-type")?.split(";")[0], type);
    assert((await res.arrayBuffer()).byteLength > 0);
  }
  const drinks = url + "/pub/drinks";
  const list = async () => {
    const res = await fetch(drinks + "?active=true&q=Пиво&limit=100");
    const { items }: { items: Item[] } = await res.json();
    return items.filter((row) => row.tags.includes("Пиво"));
  };
  const initial = await list();
  assert(initial.length > 0);
  const id = initial[0].id;
  const toggled = await fetch(drinks + "/" + id, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ toggle: true }),
  });
  assert.equal(toggled.status, 200);
  assert(!(await list()).some((row) => row.id === id));
});
