import { createHash, timingSafeEqual } from "node:crypto";
import { isIP } from "node:net";
import { LoginWindow } from "./login-window";
import { Failure } from "./error";
import type { Handler } from "./types";

export interface AdminAuth { username: string; password: string; origin: string; trustProxyClientIp?: boolean; }
export const health = { live: "/health/live", ready: "/health/ready" } as const;

const digest = (text: string) => createHash("sha256").update(text).digest();

export function loginPeer(peer: string | undefined, header: string | string[] | undefined, trust = false): string {
  return trust && typeof header === "string" && isIP(header) ? header : (peer || "unknown");
}

export function privatePanel(auth: AdminAuth, limits = new LoginWindow()): Handler {
  const expected = digest(Buffer.from(auth.username + ":" + auth.password, "utf8").toString("base64"));
  return async (req, res, next) => {
    if (req.method === "GET" && (req.pathname === health.live || req.pathname === health.ready))
      return next();

    const client = loginPeer(req.socket.remoteAddress, req.headers["x-l910-client-ip"], auth.trustProxyClientIp);
    const retry = limits.retrySeconds(client);
    if (retry) {
      res.setHeader("Retry-After", String(retry));
      throw new Failure(429, "Слишком много попыток входа. Повторите позже.");
    }

    const credential = /^Basic (\S+)$/i.exec(req.headers.authorization ?? "")?.[1];
    if (!credential || !timingSafeEqual(digest(credential), expected)) {
      // An ordinary browser challenge is not a rejected credential.
      if (req.headers.authorization !== undefined) limits.failure(client);
      res.setHeader("WWW-Authenticate", 'Basic realm="L910", charset="UTF-8"');
      throw new Failure(401, "Требуется вход");
    }

    limits.success(client);

    // Browsers send credentials automatically; do not allow cross-origin writes.
    // Origin-less clients (e.g. curl) still need the same admin credentials.
    if (!["GET", "HEAD", "OPTIONS"].includes(req.method ?? "")) {
      const origin = req.headers.origin;
      if (req.headers["sec-fetch-site"] === "cross-site" ||
          (origin !== undefined && origin !== auth.origin))
        throw new Failure(403, "Недопустимый источник запроса");
    }
    await next();
  };
}
