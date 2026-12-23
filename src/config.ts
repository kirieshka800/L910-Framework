import { isAbsolute, resolve } from "node:path";
import type { AdminAuth } from "./access";

// Installed files are located relative to the compiled module, not process.cwd().
export const appRoot = resolve(__dirname, "../..");

export interface RuntimeConfig {
  host: string;
  port: number;
  dir: string;
  auth?: AdminAuth;
}

export function config(env: NodeJS.ProcessEnv, development = false): RuntimeConfig {
  const portText = env.PORT ?? "3000";
  const port = Number(portText);
  if (!/^\d+$/.test(portText) || !Number.isSafeInteger(port) || port > 65535)
    throw new Error("PORT must be an integer from 0 to 65535");

  const host = env.HOST?.trim() || (development ? "127.0.0.1" : "0.0.0.0");
  if (development) {
    if (env.NODE_ENV === "production") throw new Error("--dev is not allowed in production");
    if (host !== "127.0.0.1" && host !== "::1") throw new Error("Development HOST must be loopback");
    return { host, port, dir: resolve(env.DATA_DIR || resolve(appRoot, "data")) };
  }

  const dir = env.DATA_DIR;
  const username = env.ADMIN_USER ?? "";
  const password = env.ADMIN_PASSWORD ?? "";
  if (!dir || !isAbsolute(dir)) throw new Error("DATA_DIR must be an absolute persistent directory");
  if (!/^[A-Za-z0-9._-]{1,64}$/.test(username)) throw new Error("Set ADMIN_USER (1–64 letters, digits, dot, underscore or hyphen)");
  if (password.length < 16 || /[\r\n]/.test(password)) throw new Error("Set ADMIN_PASSWORD to a unique random secret of at least 16 characters");
  let origin: URL;
  try {
    origin = new URL(env.PUBLIC_ORIGIN ?? "");
  } catch {
    throw new Error("Set PUBLIC_ORIGIN to the external HTTPS origin");
  }
  if (origin.protocol !== "https:" || origin.origin !== env.PUBLIC_ORIGIN)
    throw new Error("PUBLIC_ORIGIN must be an HTTPS origin without a path or trailing slash");
  if (env.TRUST_PROXY_CLIENT_IP !== undefined && !["0", "1"].includes(env.TRUST_PROXY_CLIENT_IP))
    throw new Error("TRUST_PROXY_CLIENT_IP must be 0 or 1");
  return { host, port, dir, auth: {
    username, password, origin: origin.origin, trustProxyClientIp: env.TRUST_PROXY_CLIENT_IP === "1",
  } };
}
