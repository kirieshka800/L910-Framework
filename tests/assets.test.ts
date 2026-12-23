import assert from "node:assert/strict";
import { test } from "node:test";
import { setup } from "./suite";

test("Все страницы загружают браузерные модули и их зависимости по HTTP", async (t) => {
  const { url } = await setup(t);
  const pending: string[] = [];
  for (const path of ["/", "/admin", "/pub", "/army"]) {
    const page = await fetch(new URL(path, url));
    assert.equal(page.status, 200);
    const html = await page.text();
    const script = /<script\b[^>]*\btype="module"[^>]*\bsrc="([^"]+)"/.exec(html);
    assert.ok(script, path + " must have an ES module entry point");
    pending.push(new URL(script[1], page.url).href);
  }

  const visited = new Set<string>();
  while (pending.length) {
    const moduleUrl = pending.pop()!;
    if (visited.has(moduleUrl)) continue;
    visited.add(moduleUrl);
    const response = await fetch(moduleUrl);
    assert.equal(response.status, 200, moduleUrl);
    assert.match(response.headers.get("content-type") ?? "", /^text\/javascript/);
    const source = await response.text();
    assert.doesNotMatch(source, /\brequire\(|\bexports\./, moduleUrl);
    for (const match of source.matchAll(/^import\s+(?:[^;]*?\s+from\s+)?["']([^"']+)["']/gm))
      pending.push(new URL(match[1], moduleUrl).href);
  }
  assert.ok(visited.has(new URL("/shared/http.js", url).href));

  for (const path of ["/README.md", "/shared/contracts.d.ts", "/pub/missing.js"]) {
    assert.equal((await fetch(new URL(path, url))).status, 404, path);
  }
});
