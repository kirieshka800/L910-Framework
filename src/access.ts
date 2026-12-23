import { createHash, timingSafeEqual } from "node:crypto";
import { Failure } from "./error";
import type { Handler } from "./types";

export interface AdminAuth { username: string; password: string; origin: string; }
export const health = { live: "/health/live", ready: "/health/ready" } as const;

const digest = (text: string) => createHash("sha256").update(text).digest();

export function privatePanel(auth: AdminAuth): Handler {
  const expected = digest(Buffer.from(auth.username + ":" + auth.password, "utf8").toString("base64"));
  return async (req, res, next) => {
    if (req.method === "GET" && (req.pathname === health.live || req.pathname === health.ready))
      return next();

    const credential = /^Basic (\S+)$/i.exec(req.headers.authorization ?? "")?.[1];
    if (!credential || !timingSafeEqual(digest(credential), expected)) {
      res.setHeader("WWW-Authenticate", 'Basic realm="L910", charset="UTF-8"');
      throw new Failure(401, "Требуется вход");
    }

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
