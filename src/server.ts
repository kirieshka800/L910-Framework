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
  for (const section of catalog)
    for (const resource of section.resources) mount(app, dir, resource);
  for (const [path, file, type] of [
    ["/", "web/index.html", "text/html"],
    ["/style.css", "web/style.css", "text/css"],
    ["/client.js", "dist/web/client.js", "text/javascript"],
  ]) {
    app.get(path, async (_, res) => {
      res.setHeader("Content-Type", type + "; charset=utf-8");
      res.send(await readFile(file, "utf8"));
    });
  }
  return app;
}
if (require.main === module) {
  const port = Number(process.env.PORT ?? 3000);
  create().listen(port, () => console.log("http://127.0.0.1:" + port));
}
