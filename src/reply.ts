import type { ServerResponse } from "node:http";
import type { Reply } from "./types";
export function reply(raw: ServerResponse) {
  const res = raw as Reply;
  res.status = (code) => {
    res.statusCode = code;
    return res;
  };
  res.send = (data) => {
    if (!res.hasHeader("Content-Type"))
      res.setHeader("Content-Type", "text/plain; charset=utf-8");
    res.end(data);
  };
  res.json = (data) => {
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.send(JSON.stringify(data));
  };
  return res;
}
