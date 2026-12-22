import { readFile } from "node:fs/promises";
import { catalog } from "./catalog";
import { App } from "./app";
import { headers, checkId } from "./guards";
import { body } from "./body";
import { mount } from "./routes";
export function create(dir = "data") {
  const app = new App();
  app.use(headers, checkId, body);
  app.get("/api", (_, res) => res.json(catalog));
  app.get("/dota.png", async (_, res) => {
    const art = await readFile("web/dota.png");
    res.setHeader("Content-Type", "image/png");
    res.end(art);
  });
  for (const section of catalog)
    for (const resource of section.resources) mount(app, dir, resource);
  for (const [path, file, type] of [
    ["/", "web/home.html", "text/html"],
    ["/home.js", "dist/web/home.js", "text/javascript"],
    ["/home.css", "web/home.css", "text/css"],
    ["/pub", "web/pub.html", "text/html"],
    ["/pub.css", "web/pub.css", "text/css"],
    ["/pub.js", "dist/web/pub.js", "text/javascript"],
    ["/admin", "web/index.html", "text/html"],
    ["/style.css", "web/style.css", "text/css"],
    ["/client.js", "dist/web/client.js", "text/javascript"],
  ]) {
    app.get(path, async (_, res) => {
      res.setHeader("Content-Type", type + "; charset=utf-8");
      res.send(await readFile(file, "utf8"));
    });
  }
  for (const [path, file, type] of [
    ["/army", "web/army.html", "text/html"],
    ["/army.css", "web/army.css", "text/css"],
    ["/army.js", "dist/web/army.js", "text/javascript"],
  ]) {
    app.get(path, async (_, res) => {
      res.setHeader("Content-Type", type + "; charset=utf-8");
      res.send(await readFile(file, "utf8"));
    });
  }
  for (const name of "emblem flag hero c1 c2 c3 mayo python boxes i1 i2 i3 i4".split(
    " ",
  )) {
    app.get("/army/" + name + ".jpg", async (_, res) => {
      const bytes = await readFile("web/army/" + name + ".jpg");
      res.setHeader("Content-Type", "image/jpeg");
      res.end(bytes);
    });
  }
  app.get("/barotrauma-bg.png", async (_, res) => {
    res.setHeader("Content-Type", "image/png");
    res.end(await readFile("web/barotrauma-bg.png"));
  });
  for (const image of ["hall", "departments", "gorynych"]) {
    app.get("/" + image + ".jpg", async (_, res) => {
      const bytes = await readFile("web/" + image + ".jpg");
      res.setHeader("Content-Type", "image/jpeg");
      res.end(bytes);
    });
  }
  for (const asset of ["tavern", "labels", "tap"]) {
    const path = "/pub/" + asset + ".webp";
    app.get(path, async (_, res) => {
      res.setHeader("Content-Type", "image/webp");
      res.end(await readFile("web" + path));
    });
  }
  return app;
}
if (require.main === module) {
  const port = Number(process.env.PORT ?? 3000);
  create().listen(port, () => console.log("http://127.0.0.1:" + port));
}
