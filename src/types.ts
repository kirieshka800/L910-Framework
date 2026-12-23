import type { IncomingMessage, ServerResponse } from "node:http";
export type { Item, Resource } from "../shared/contracts";
export type Request = IncomingMessage & {
  pathname: string;
  body: unknown;
  params: Record<string, string>;
  query: URLSearchParams;
};
export type Reply = ServerResponse & {
  status(code: number): Reply;
  send(data: string): void;
  json(data: unknown): void;
};
export type Handler = (
  req: Request,
  res: Reply,
  next: () => Promise<void>,
) => void | Promise<void>;
