import type { Handler } from "./types";
import { Failure } from "./error";
export const headers: Handler = async (req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Cache-Control", "no-store");
  await next();
};
export const checkId: Handler = async (req, res, next) => {
  const id = req.params.id;
  if (id && (!/^[1-9]\d*$/.test(id) || !Number.isSafeInteger(Number(id))))
    throw new Failure(400, "Неверный id");
  await next();
};
