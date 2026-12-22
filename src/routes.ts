import { join } from "node:path";
import { App } from "./app";
import { Store } from "./store";
import { Failure } from "./error";
import { Item, Resource } from "./types";
import { validate } from "./validate";
import { list } from "./list";
export function mount(app: App, dir: string, r: Resource) {
  const path = "/api/" + r.path,
    one = path + "/:id";
  const store = new Store(join(dir, r.path + ".json"));
  function find(rows: Item[], id: string) {
    const row = rows.find((x) => x.id === Number(id));
    if (!row) throw new Failure(404, "Запись не найдена");
    return row;
  }
  app.get(path, async (req, res) =>
    res.json(list(await store.list(), req.query)),
  );
  app.get(one, async (req, res) =>
    res.json(find(await store.list(), req.params.id)),
  );
  app.post(path, async (req, res) => {
    const created = await store.update((rows) => {
      const row = validate(
        req.body,
        rows.reduce((max, x) => Math.max(max, x.id), 0) + 1,
      );
      rows.push(row);
      return row;
    });
    res.status(201).json(created);
  });
  app.put(one, async (req, res) =>
    res.json(
      await store.update((rows) => {
        const row = find(rows, req.params.id);
        return Object.assign(row, validate(req.body, row.id));
      }),
    ),
  );
  app.patch(one, async (req, res) => {
    if ((req.body as { toggle?: unknown } | null)?.toggle !== true)
      throw new Failure(422, "Нужно toggle: true");
    res.json(
      await store.update((rows) => {
        const row = find(rows, req.params.id);
        row.active = !row.active;
        return row;
      }),
    );
  });
  app.delete(one, async (req, res) => {
    await store.update((rows) => {
      rows.splice(rows.indexOf(find(rows, req.params.id)), 1);
    });
    res.status(204).send("");
  });
}
