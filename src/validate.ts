import { Item } from "./types";
import { Failure } from "./error";
export function validate(data: unknown, id: number): Item {
  const x = data as Partial<Item> | null;
  if (
    !x ||
    typeof x.name !== "string" ||
    !x.name.trim() ||
    typeof x.value !== "number" ||
    !Number.isFinite(x.value) ||
    typeof x.active !== "boolean" ||
    typeof x.date !== "string" ||
    !/^\d{4}-\d\d-\d\d$/.test(x.date) ||
    !Number.isFinite(Date.parse(x.date)) ||
    new Date(x.date).toISOString().slice(0, 10) !== x.date ||
    !Array.isArray(x.tags) ||
    !x.tags.every((t) => typeof t === "string") ||
    (x.image !== undefined &&
      (typeof x.image !== "string" ||
        !/^(|data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+=*)$/.test(
          x.image,
        ))) ||
    (x.issued !== undefined &&
      (!Number.isInteger(x.issued) || x.issued < 0 || x.issued > x.value))
  )
    throw new Failure(422, "Проверьте поля записи");
  return {
    id,
    name: x.name.trim(),
    value: x.value,
    active: x.active,
    date: x.date,
    tags: x.tags,
    ...(x.image === undefined ? {} : { image: x.image }),
    ...(x.issued !== undefined && { issued: x.issued }),
  };
}
