import assert from "node:assert/strict";
import { once } from "node:events";
import { mkdtemp, rm, rename } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { config } from "../src/config";
import { prepareData } from "../src/data";
import { create } from "../src/server";

test("Production configuration fails closed; only development may omit the password", () => {
  const valid = { PUBLIC_ORIGIN: "https://panel.example.test", DATA_DIR: tmpdir(), ADMIN_USER: "tester", ADMIN_PASSWORD: randomUUID() };
  assert.throws(() => config({}), /DATA_DIR|ADMIN/);
  assert.throws(() => config({ ...valid, ADMIN_PASSWORD: "" }), /ADMIN_PASSWORD/);
  assert.throws(() => config({ ...valid, PORT: "70000" }), /PORT/);
  assert.throws(() => config({ ...valid, DATA_DIR: "relative" }), /DATA_DIR/);
  assert.throws(() => config({ HOST: "0.0.0.0" }, true), /HOST/);
  assert.throws(() => config({ ...valid, PUBLIC_ORIGIN: "http://panel.example.test" }), /PUBLIC_ORIGIN/);
  assert.throws(() => config({ ...valid, PUBLIC_ORIGIN: "https://panel.example.test/path" }), /PUBLIC_ORIGIN/);
  assert.equal(config(valid).host, "0.0.0.0");
  assert.equal(config({}, true).host, "127.0.0.1");
});

test("Production panel, API and assets require login; readiness tracks storage", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "l910-prod-"));
  const user = "operator";
  const password = randomUUID();
  const publicOrigin = "https://panel.example.test";
  const options = config({ PUBLIC_ORIGIN: publicOrigin, DATA_DIR: dir, ADMIN_USER: user, ADMIN_PASSWORD: password });
  await prepareData(dir);
  const server = create(dir, options.auth).listen(0);
  await once(server, "listening");
  t.after(async () => {
    await new Promise<void>((done) => server.close(() => done()));
    await rm(dir, { recursive: true, force: true });
  });
  const a = server.address();
  assert.ok(a && typeof a === "object");
  const base = "http://127.0.0.1:" + a.port;
  const credentials = { Authorization: "Basic " + Buffer.from(user + ":" + password).toString("base64") };
  for (const path of ["/", "/admin", "/api", "/api/pub/drinks", "/client.js"]) {
    const response = await fetch(base + path);
    assert.equal(response.status, 401, path);
    assert.match(response.headers.get("www-authenticate") ?? "", /^Basic /);
  }
  assert.equal((await fetch(base + "/api", { headers: { Authorization: "Basic abc" } })).status, 401);
  assert.equal((await fetch(base + "/health/live")).status, 200);
  assert.equal((await fetch(base + "/health/ready")).status, 200);
  const url = base + "/api/pub/drinks";
  const post = { method: "POST", headers: { ...credentials, "Content-Type": "application/json" },
    body: JSON.stringify({ name: "test", date: "2026-01-01", value: 1, active: true, tags: [] }) };
  assert.equal((await fetch(url, { ...post, headers: { "Content-Type": "application/json" } })).status, 401);
  assert.equal((await fetch(url, { ...post, headers: { ...post.headers, Origin: "https://other.invalid" } })).status, 403);
  const created = await fetch(url, { ...post, headers: { ...post.headers, Origin: publicOrigin } });
  assert.equal(created.status, 201);
  assert.equal((await created.json()).id, 1);
  // A second initialization must not reset existing data.
  await prepareData(dir);
  assert.equal((await (await fetch(url, { headers: credentials })).json()).total, 1);
  await rename(join(dir, "pub", "visitors.json"), join(dir, "pub", "unavailable.json"));
  assert.equal((await fetch(base + "/health/ready")).status, 503);
  assert.equal((await fetch(base + "/health/live")).status, 200);
});
