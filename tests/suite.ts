import { test, TestContext } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, cp, rm, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { once } from "node:events";
import { create } from "../src/server";
import { Resource, Item } from "../src/types";
export async function setup(t: TestContext) {
  const dir = await mkdtemp(join(tmpdir(), "l910-"));
  await cp("data", dir, { recursive: true });
  const server = create(dir).listen(0);
  await once(server, "listening");
  t.after(async () => {
    server.close();
    await once(server, "close");
    await rm(dir, { recursive: true, force: true });
  });
  const addr = server.address();
  assert(addr && typeof addr === "object");
  return { dir, url: "http://127.0.0.1:" + addr.port + "/api" };
}
export function suite(resources: Resource[]) {
  for (const r of resources)
    test(r.path, async (t) => {
      const { dir, url } = await setup(t);
      const base = url + "/" + r.path;
      async function call<T>(
        method: string,
        path = "",
        body?: unknown,
        status = 200,
      ): Promise<T> {
        const res = await fetch(base + path, {
          method,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });
        assert.equal(res.status, status, method + path);
        return (status === 204 ? undefined : await res.json()) as T;
      }
      const original = await call<{ total: number }>("GET");
      assert(original.total > 0);
      const input = {
        name: "Контроль",
        active: true,
        date: "2026-01-01",
        value: 1,
        tags: ["unique"],
      };
      const x = await call<Item>("POST", "", input, 201),
        path = "/" + x.id;
      assert.deepEqual(await call("GET", path), { ...input, id: x.id });
      assert.deepEqual(
        (
          await call<{ items: Item[] }>(
            "GET",
            "?q=UNIQUE&active=true&sort=value&order=desc&limit=1&page=1",
          )
        ).items,
        [x],
      );
      assert.equal(
        (await call<Item>("PUT", path, { ...input, value: 2 })).value,
        2,
      );
      for (const expected of [false, true])
        assert.equal(
          (await call<Item>("PATCH", path, { toggle: true })).active,
          expected,
        );
      const saved: Item[] = JSON.parse(
        await readFile(join(dir, r.path + ".json"), "utf8"),
      );
      assert.equal(saved.find((row) => row.id === x.id)?.value, 2);
      await call("DELETE", path, undefined, 204);
      await call("GET", path, undefined, 404);
      await call("GET", "?limit=0", undefined, 400);
      await call("POST", "", {}, 422);
      await call("PUT", "/bad", {}, 400);
      await call("PATCH", "/1", {}, 422);
      await call("DELETE", path, undefined, 404);
    });
}
