import { Failure } from "./error";
export function parse(q: URLSearchParams) {
  const active = q.get("active"),
    sort = q.get("sort") ?? "id",
    order = q.get("order") ?? "asc";
  const page = Number(q.get("page") ?? 1),
    limit = Number(q.get("limit") ?? 10);
  if (
    (active !== null && !["true", "false"].includes(active)) ||
    !["id", "name", "value", "date"].includes(sort) ||
    !["asc", "desc"].includes(order) ||
    ![page, limit].every((n) => Number.isSafeInteger(n) && n > 0) ||
    limit > 100
  )
    throw new Failure(400, "Проверьте параметры списка");
  return {
    active,
    sort: sort as "id" | "name" | "value" | "date",
    order,
    page,
    limit,
    search: q.get("q")?.trim().toLowerCase() ?? "",
  };
}
