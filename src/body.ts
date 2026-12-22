import { Failure } from "./error";
import type { Handler } from "./types";
export const body: Handler = async (req, res, next) => {
  if (["POST", "PUT", "PATCH"].includes(req.method ?? "")) {
    if (req.headers["content-type"]?.split(";")[0] !== "application/json")
      throw new Failure(415, "Нужен application/json");
    const chunks: Buffer[] = [];
    let size = 0;
    for await (const chunk of req.iterator({ destroyOnReturn: false })) {
      size += chunk.length;
      if (size > 65536) {
        req.resume();
        throw new Failure(413, "Тело больше 64 КБ");
      }
      chunks.push(chunk);
    }
    try {
      req.body = JSON.parse(Buffer.concat(chunks).toString());
    } catch {
      throw new Failure(400, "Некорректный JSON");
    }
  }
  await next();
};
