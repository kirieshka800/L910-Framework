import type { IncomingMessage, ServerResponse } from "node:http";
export interface Item {
  id: number;
  name: string;
  value: number;
  active: boolean;
  date: string;
  tags: string[];
  image?: string;
  issued?: number;
}
export interface Resource {
  path: string;
  title: string;
  metric: string;
}
export type Request = IncomingMessage & {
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
