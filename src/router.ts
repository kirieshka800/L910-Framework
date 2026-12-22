import type { Handler } from "./types";
export interface Route {
  method: string;
  path: string;
  handlers: Handler[];
}
export function match(pattern: string, path: string) {
  const parts = pattern.split("/"),
    actual = path.split("/");
  if (parts.length !== actual.length) return;
  const params: Record<string, string> = Object.create(null);
  for (const [i, key] of parts.entries()) {
    if (key.startsWith(":") && actual[i]) params[key.slice(1)] = actual[i];
    else if (key !== actual[i]) return;
  }
  return params;
}
