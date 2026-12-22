import type { Resource } from "../types";
export const pub = {
  title: "После пары",
  resources: [
    { path: "pub/drinks", title: "Напитки", metric: "Объём, мл" },
    { path: "pub/visitors", title: "Посетители", metric: "Визиты" },
  ] satisfies Resource[],
};
