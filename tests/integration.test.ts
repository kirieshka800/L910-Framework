import { test } from "node:test";
import assert from "node:assert/strict";
import { setup } from "./suite";
import type { Item } from "../src/types";
test("Выдача снаряжения и редактирование не нарушают границы", async (t) => {
  const { url } = await setup(t);
  const base = url + "/army/requests";
  const data = {
    name: "Рации",
    date: "2026-01-01",
    value: 2,
    active: true,
    tags: ["Связь"],
  };
  const send = (path: string, method: string, body: unknown) =>
    fetch(base + path, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  const row = (await (await send("", "POST", data)).json()) as Item;
  const path = "/" + row.id;
  for (const issued of [1, 2])
    assert.equal(
      ((await (await send(path, "PATCH", { delta: 1 })).json()) as Item).issued,
      issued,
    );
  assert.equal((await send(path, "PATCH", { delta: 1 })).status, 422);
  assert.equal((await send(path, "PUT", { ...data, value: 1 })).status, 422);
  assert.equal(
    ((await (await send(path, "PATCH", { delta: -1 })).json()) as Item).issued,
    1,
  );
});
test("Страницы отделов и их ресурсы доступны", async (t) => {
  const { url } = await setup(t);
  const html = await (await fetch(new URL("/", url))).text();
  for (const path of [
    "/army",
    "/pub",
    "/admin?dept=0",
    "/admin?dept=2",
    "/admin?dept=3",
  ]) {
    assert(html.includes('href="' + path + '"'));
    assert.equal((await fetch(new URL(path, url))).status, 200);
  }
  for (const path of [
    "/army.js",
    "/army.css",
    "/army/hero.jpg",
    "/barotrauma-bg.png",
    "/dota.png",
    "/gorynych.jpg",
  ])
    assert.equal((await fetch(new URL(path, url))).status, 200);
});
