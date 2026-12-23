import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { match, type Route } from "./router";
import type { Handler } from "./types";
import { reply } from "./reply";
import { run } from "./queue";
import { Failure, fail } from "./error";

const httpLimits = { headersTimeout: 15_000, requestTimeout: 30_000, keepAliveTimeout: 5_000 };

export class App {
  private routes: Route[] = [];
  private middleware: Handler[] = [];

  use(...handlers: Handler[]) { this.middleware.push(...handlers); }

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

  private resolve(method: string | undefined, pathname: string) {
    let known = false;
    for (const route of this.routes) {
      const params = match(route.path, pathname);
      if (!params) continue;
      known = true;
      if (route.method === method) return { route, params };
    }
    throw known ? new Failure(405, "Метод недоступен") : new Failure(404, "Маршрут не найден");
  }

  private async dispatch(raw: IncomingMessage, out: ServerResponse) {
    const res = reply(out);
    try {
      if (!raw.url?.startsWith("/")) throw new Failure(400, "Неверный адрес запроса");
      // A fixed parsing base is not a deployment address; only path and query are used.
      const url = new URL("http://request.invalid" + raw.url);
      const { route, params } = this.resolve(raw.method, url.pathname);
      const req = Object.assign(raw, { params, pathname: url.pathname, query: url.searchParams, body: undefined });
      await run([...this.middleware, ...route.handlers], req, res);
      if (!res.writableEnded) res.status(204).send("");
    } catch (e) {
      fail(res, e);
    }
  }

  listen(port: number, hostOrReady: string | (() => void) = "127.0.0.1", ready?: () => void) {
    // Programmatic callers and tests stay on loopback unless they opt into a host.
    const host = typeof hostOrReady === "string" ? hostOrReady : "127.0.0.1";
    const handler = typeof hostOrReady === "function" ? hostOrReady : ready;
    return createServer(httpLimits, (req, res) => void this.dispatch(req, res)).listen(port, host, handler);
  }
}
