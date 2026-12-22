import { createServer } from "node:http";
import { match, Route } from "./router";
import { Handler, Request } from "./types";
import { reply } from "./reply";
import { run } from "./queue";
import { Failure, fail } from "./error";
export class App {
  private routes: Route[] = [];
  private middleware: Handler[] = [];
  use(...handlers: Handler[]) {
    this.middleware.push(...handlers);
  }
  private register(method: string) {
    return (path: string, ...handlers: Handler[]) => {
      this.routes.push({ method, path, handlers });
    };
  }
  get = this.register("GET");
  post = this.register("POST");
  put = this.register("PUT");
  patch = this.register("PATCH");
  delete = this.register("DELETE");
  listen(port: number, handler?: () => void) {
    return createServer(async (raw, out) => {
      const res = reply(out);
      try {
        const url = new URL("http://localhost" + raw.url);
        let known = false;
        for (const route of this.routes) {
          const params = match(route.path, url.pathname);
          if (!params) continue;
          known = true;
          if (route.method !== raw.method) continue;
          const req = Object.assign(raw, {
            params,
            query: url.searchParams,
            body: undefined,
          });
          await run([...this.middleware, ...route.handlers], req, res);
          if (!res.writableEnded) res.status(204).send("");
          return;
        }
        throw new Failure(
          known ? 405 : 404,
          known ? "Метод недоступен" : "Маршрут не найден",
        );
      } catch (e) {
        fail(res, e);
      }
    }).listen(port, "127.0.0.1", handler);
  }
}
