"""Optional Chromium regression: run 'npm run build' before this script.
Requires Python Playwright and its Chromium (or set L910_CHROMIUM).
Uses a temporary empty data directory; it never touches demo/user records.
"""
import asyncio
import json
import os
from pathlib import Path
import tempfile
from playwright.async_api import async_playwright

ROOT = Path(__file__).resolve().parents[1]
ROW = dict(name="QA Crew", value=5, active=True, date="2026-01-02", tags=[])


async def verify(base):
    async with async_playwright() as pw:
        browser = await pw.chromium.launch(executable_path=os.getenv("L910_CHROMIUM"),
                                           args=["--disable-gpu"])
        try:
            page = await browser.new_page()
            page.set_default_timeout(10000)
            for path, name in [("crew", "QA Crew"), ("incidents", "QA Incident")]:
                res = await page.request.post(f"{base}/api/barotrauma/{path}", data={**ROW, "name": name})
                assert res.status == 201
            await page.goto(base + "/admin?dept=3")
            cards = page.locator("#baro-cards")
            await cards.get_by_text("QA Crew").wait_for()
            arrived, release, completed = asyncio.Event(), asyncio.Event(), asyncio.Event()

            async def delay(route):
                arrived.set()
                await release.wait()
                await route.fulfill(status=200, content_type='application/json', body=json.dumps({'items': [{**ROW, 'name': 'QA Incident', 'id': 1}], 'total': 1, 'page': 1, 'limit': 8}))
                completed.set()

            pattern = "**/api/barotrauma/incidents?*"
            await page.route(pattern, delay)
            await page.get_by_role("button", name="Инциденты", exact=True).press("Enter")
            await asyncio.wait_for(arrived.wait(), 5)
            try:
                assert not await cards.get_by_text("QA Crew").count(), "old resource cards still actionable"
                await page.get_by_role("button", name="Экипаж", exact=True).press("Enter")
                await cards.get_by_text("QA Crew").wait_for()
            finally:
                release.set()
            await asyncio.wait_for(completed.wait(), 5)
            await page.unroute(pattern, delay)
            assert not await cards.get_by_text("QA Incident").count()
            # First validate a real action on the selected row when both collections have id=1.
            await page.get_by_role("button", name="Инциденты", exact=True).press("Enter")
            await cards.get_by_text("QA Incident").wait_for()
            page.once("dialog", lambda dialog: dialog.accept())
            await cards.get_by_role("button", name="Снять со смены").press("Enter")
            await cards.get_by_role("button", name="Вернуть в строй").wait_for()
            for resource, active in [("crew", True), ("incidents", False)]:
                row = await (await page.request.get(f"{base}/api/barotrauma/{resource}/1")).json()
                assert row["active"] is active
            await page.get_by_role("button", name="Экипаж", exact=True).press("Enter")
            await cards.get_by_text("QA Crew").wait_for()
            await page.route(pattern, lambda route: route.fulfill(status=502, content_type="text/html", body="<p>Proxy unavailable</p>"))
            await page.get_by_role("button", name="Инциденты", exact=True).press("Enter")
            await page.get_by_text("Не удалось выполнить запрос (HTTP 502).", exact=False).wait_for()
            assert "Proxy unavailable" not in await page.locator("#error").inner_text()
            print("PASS delayed resource switch and non-JSON upstream error")
        finally:
            await browser.close()


async def main():
    with tempfile.TemporaryDirectory(prefix="l910-browser-review-") as data:
        env = {**os.environ, "DATA_DIR": data, "PORT": "0", "HOST": "127.0.0.1", "NODE_ENV": "test"}
        proc = await asyncio.create_subprocess_exec("node", str(ROOT / "dist/src/server.js"), "--dev",
                                                   env=env, stdout=asyncio.subprocess.PIPE)
        try:
            notice = json.loads(await asyncio.wait_for(proc.stdout.readline(), 10))
            await verify("http://127.0.0.1:" + str(notice["port"]))
        finally:
            if proc.returncode is None:
                proc.terminate()
            await proc.wait()


if __name__ == "__main__":
    asyncio.run(main())
