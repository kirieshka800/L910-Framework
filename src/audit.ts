import { catalog } from "./catalog";
import type { Handler } from "./types";

const resources = new Set(catalog.flatMap((department) => department.resources.map((r) => r.path)));
const changes = new Set(["POST", "PUT", "PATCH", "DELETE"]);

export function recordChange(method: string | undefined, pathname: string, status: number) {
  if (!method || !changes.has(method) || status < 200 || status >= 300) return;
  const match = /^\/api\/([^/]+\/[^/]+)(?:\/[1-9]\d*)?$/.exec(pathname);
  if (!match || !resources.has(match[1])) return;
  return { event: "record_change", method, resource: match[1], status };
}

/** Operational log only: no user/IP, id, query, record, Authorization or request body. */
export const auditWrites: Handler = async (req, res, next) => {
  if (changes.has(req.method ?? "")) res.once("finish", () => {
    const event = recordChange(req.method, req.pathname, res.statusCode);
    if (event) console.info(JSON.stringify({ at: new Date().toISOString(), ...event }));
  });
  await next();
};
