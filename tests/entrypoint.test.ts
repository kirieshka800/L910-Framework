import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtemp, rm } from "node:fs/promises";
import { createInterface } from "node:readline";
import { randomUUID } from "node:crypto";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { test } from "node:test";

test("Compiled entry point honors external binding, finds assets outside cwd, then stops", { timeout: 20_000 }, async (t) => {
  const temp = await mkdtemp(join(tmpdir(), "l910-service-"));
  const secret = randomUUID();
  const child = spawn(process.execPath, [resolve(__dirname, "../src/server.js")], {
    cwd: temp,
    env: { ...process.env, HOST: "0.0.0.0", PORT: "0", NODE_ENV: "production",
      DATA_DIR: join(temp, "volume"), PUBLIC_ORIGIN: "https://panel.example.test",
      ADMIN_USER: "tester", ADMIN_PASSWORD: secret },
    stdio: ["ignore", "pipe", "pipe"],
  });
  const exit = once(child, "exit");
  const lines = createInterface({ input: child.stdout });
  t.after(async () => {
    lines.close();
    if (child.exitCode === null && child.signalCode === null) child.kill();
    await exit;
    await rm(temp, { recursive: true, force: true });
  });
  const notice = await Promise.race([
    once(lines, "line").then(([line]) => JSON.parse(line) as { event: string; host: string; port: number }),
    exit.then(() => { throw new Error("Server exited before listening"); }),
  ]);
  assert.equal(notice.event, "listening");
  assert.equal(notice.host, "0.0.0.0");
  assert.ok(notice.port > 0);
  const base = "http://127.0.0.1:" + notice.port;
  assert.equal((await fetch(base + "/health/ready")).status, 200);
  assert.equal((await fetch(base + "/")).status, 401);
  const headers = { Authorization: "Basic " + Buffer.from("tester:" + secret).toString("base64") };
  const page = await fetch(base + "/", { headers });
  assert.equal(page.status, 200);
  assert.match(await page.text(), /home\.js/);
  const script = await fetch(base + "/home.js", { headers });
  assert.equal(script.status, 200);
  assert.match(script.headers.get("content-type") ?? "", /javascript/);
  child.kill("SIGTERM");
  const [code] = await exit;
  // Windows may terminate a child directly rather than deliver a POSIX signal.
  if (process.platform !== "win32") assert.equal(code, 0);
});
