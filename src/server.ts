import { catalog } from "./catalog";
import { App } from "./app";
import { headers, checkId } from "./guards";
import { body } from "./body";
import { mount } from "./routes";
import { mountAssets } from "./assets";

export function create(dir = "data") {
  const app = new App();
  app.use(headers, checkId, body);
  app.get("/api", (_, res) => res.json(catalog));
  for (const section of catalog)
    for (const resource of section.resources) mount(app, dir, resource);
  mountAssets(app);
  return app;
}

if (require.main === module) {
  const port = Number(process.env.PORT ?? 3000);
  create().listen(port, () => console.log("http://127.0.0.1:" + port));
}
