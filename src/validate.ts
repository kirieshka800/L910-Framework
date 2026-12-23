import type { Item } from "./types";
import { Failure } from "./error";

function isCalendarDate(value: unknown): value is string {
  return typeof value === "string" && /^\d{4}-\d\d-\d\d$/.test(value) &&
    Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value;
}

function isImage(value: unknown): value is string | undefined {
  return value === undefined || (typeof value === "string" &&
    /^(|data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+=*)$/.test(value));
}

function isQuantity(value: unknown, requested: number): value is number | undefined {
  return value === undefined || (typeof value === "number" &&
    Number.isInteger(value) && value >= 0 && value <= requested);
}

function isTags(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((tag) => typeof tag === "string");
}

export function validate(data: unknown, id: number): Item {
  const invalid = () => new Failure(422, "Проверьте поля записи");
  if (data === null || typeof data !== "object") throw invalid();
  const { name, value, active, date, tags, image, issued } = data as Record<string, unknown>;
  if (typeof name !== "string" || !name.trim() ||
      typeof value !== "number" || !Number.isFinite(value) ||
      typeof active !== "boolean" || !isCalendarDate(date) || !isTags(tags) ||
      !isImage(image) || !isQuantity(issued, value)) throw invalid();
  return {
    id, name: name.trim(), value, active, date, tags,
    ...(image === undefined ? {} : { image }),
    ...(issued === undefined ? {} : { issued }),
  };
}
