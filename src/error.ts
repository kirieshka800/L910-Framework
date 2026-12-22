import type { Reply } from "./types";
export class Failure extends Error {
  constructor(
    public code: number,
    message: string,
  ) {
    super(message);
  }
}
export function fail(res: Reply, error: unknown) {
  if (res.headersSent) {
    res.end();
    return;
  }
  if (error instanceof Failure)
    res.status(error.code).json({ error: error.message });
  else {
    console.error(error);
    res.status(500).json({ error: "Ошибка сервера" });
  }
}
