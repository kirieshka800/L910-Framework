import { join } from "node:path";
import type { App } from "./app";
import type { Resource } from "./types";
import { Store } from "./store";
import { Records } from "./records";
import { list } from "./list";

export function mount(app: App, dir: string, resource: Resource) {
  const path = "/api/" + resource.path;
  const one = path + "/:id";
  const store = new Store(join(dir, resource.path + ".json"));
  const records = new Records(store, resource.path === "army/requests");

  app.get(path, async (req, res) => res.json(list(await records.list(), req.query)));
  app.get(one, async (req, res) => res.json(await records.get(Number(req.params.id))));
  app.post(path, async (req, res) => res.status(201).json(await records.add(req.body)));
  app.put(one, async (req, res) => res.json(await records.replace(Number(req.params.id), req.body)));
  app.patch(one, async (req, res) => res.json(await records.patch(Number(req.params.id), req.body)));
  app.delete(one, async (req, res) => {
    await records.remove(Number(req.params.id));
    res.status(204).send("");
  });
}
