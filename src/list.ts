import type { Item, ListPage } from "../shared/contracts";
import { parse } from "./query";
export function list(rows: Item[], query: URLSearchParams): ListPage<Item> {
  const { active, sort, order, page, limit, search } = parse(query);
  const filtered = rows.filter(
    (x) =>
      (active === null || String(x.active) === active) &&
      [x.name, ...x.tags].join(" ").toLowerCase().includes(search),
  );
  filtered.sort((a, b) => {
    const x = a[sort],
      y = b[sort];
    return (
      (order === "asc" ? 1 : -1) *
      (typeof x === "number" && typeof y === "number"
        ? x - y
        : String(x).localeCompare(String(y), "ru"))
    );
  });
  return {
    items: filtered.slice((page - 1) * limit, page * limit),
    total: filtered.length,
    page,
    limit,
  };
}
