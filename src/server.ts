import { existsSync } from "node:fs";
import { resolve } from "node:path";
import type { Server } from "node:http";
import { catalog } from "./catalog";
import { App } from "./app";
import { headers, checkId } from "./guards";
import { body } from "./body";
import { mount } from "./routes";
import { mountAssets } from "./assets";
import { privatePanel, health, type AdminAuth } from "./access";
import { auditWrites } from "./audit";
import { appRoot, config } from "./config";
import { prepareData, createReadiness } from "./data";

export function create(dir = resolve(appRoot, "data"), auth?: AdminAuth) {
  const app = new App();
  const storageReady = createReadiness(dir);
  app.use(headers);
  if (auth) app.use(privatePanel(auth), auditWrites);
  app.use(checkId, body);
  app.get(health.live, (_, res) => res.json({ status: "ok" }));
  app.get(health.ready, async (_, res) => {
    const ready = await storageReady();
    res.status(ready ? 200 : 503).json({ status: ready ? "ready" : "unavailable" });
  });
  app.get("/api", (_, res) => res.json(catalog));
  for (const section of catalog)
    for (const resource of section.resources) mount(app, dir, resource);
  mountAssets(app);
  return app;
}

function handleSignals(server: Server) {
  let stopping = false;
  const stop = () => {
    if (stopping) return;
    stopping = true;
    console.log(JSON.stringify({ event: "stopping" }));
    const timeout = setTimeout(() => server.closeAllConnections(), 10_000);
    timeout.unref();
    server.close(() => clearTimeout(timeout));
  };
  process.once("SIGINT", stop);
  process.once("SIGTERM", stop);
}

async function start() {
  const development = process.argv.includes("--dev");
  if (!development && existsSync(".env")) process.loadEnvFile(".env");
  const runtime = config(process.env, development);
  await prepareData(runtime.dir);
  const server = create(runtime.dir, runtime.auth).listen(runtime.port, runtime.host, () => {
    const addr = server.address();
    console.log(JSON.stringify({ event: "listening", mode: development ? "development" : "production",
      host: runtime.host, port: typeof addr === "object" && addr ? addr.port : runtime.port }));
  });
  server.once("error", (e) => {
    console.error("HTTP server:", e.message);
    process.exitCode = 1;
  });
  handleSignals(server);
}

if (require.main === module) start().catch((e: unknown) => {
  console.error("Startup failed:", e instanceof Error ? e.message : "unknown error");
  process.exitCode = 1;
});
