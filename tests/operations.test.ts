import assert from "node:assert/strict";
import { test } from "node:test";
import { LoginWindow } from "../src/login-window";
import { once } from "node:events";
import { randomUUID } from "node:crypto";
import { App } from "../src/app";
import { loginPeer, privatePanel } from "../src/access";
import { recordChange } from "../src/audit";

test("A login window bounds failures, expires, and does not penalize another client", () => {
  const limits = new LoginWindow(2, 60_000);
  limits.failure("client-a", 100);
  assert.equal(limits.retrySeconds("client-a", 200), 0);
  limits.failure("client-a", 300);
  assert.equal(limits.retrySeconds("client-a", 1100), 59);
  assert.equal(limits.retrySeconds("client-b", 1100), 0);
  assert.equal(limits.retrySeconds("client-a", 60100), 0);
  limits.failure("client-b", 60200);
  limits.success("client-b");
  assert.equal(limits.retrySeconds("client-b", 60300), 0);
});

test("Audit entries contain only an allowlisted collection, method and outcome", () => {
  assert.deepEqual(recordChange("PUT", "/api/pub/drinks/123", 200), {
    event: "record_change", method: "PUT", resource: "pub/drinks", status: 200,
  });
  assert.equal(recordChange("GET", "/api/pub/drinks", 200), undefined);
  assert.equal(recordChange("PUT", "/arbitrary/client/value", 200), undefined);
  assert.equal(recordChange("DELETE", "/api/pub/drinks/123", 404), undefined);
});

test("Production login applies the current cooldown and emits Retry-After", async (t) => {
  assert.equal(loginPeer("127.0.0.1", "192.0.2.1"), "127.0.0.1");
  assert.equal(loginPeer("127.0.0.1", "192.0.2.1", true), "192.0.2.1");
  assert.equal(loginPeer("127.0.0.1", "not-an-address", true), "127.0.0.1");
  const limits = new LoginWindow(1, 60_000);
  limits.failure("127.0.0.1"); // simulate an existing cooldown without generating login traffic
  const app = new App();
  const password = randomUUID();
  app.use(privatePanel({ username: "test", password, origin: "https://panel.example.test" }, limits));
  app.get("/private", (_, res) => res.json({ ok: true }));
  const server = app.listen(0);
  await once(server, "listening");
  t.after(() => new Promise<void>((done) => server.close(() => done())));
  const address = server.address();
  assert.ok(address && typeof address === "object");
  const response = await fetch("http://127.0.0.1:" + address.port + "/private", {
    headers: { Authorization: "Basic " + Buffer.from("test:" + password).toString("base64") },
  });
  assert.equal(response.status, 429);
  assert.ok(Number(response.headers.get("retry-after")) > 0);
});
