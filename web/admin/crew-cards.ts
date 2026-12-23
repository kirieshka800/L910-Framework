import type { Item as Row, Resource } from "../../shared/contracts";
import { element as el, button } from "../shared/dom.js";

export function renderBaroCards(items: Row[], resource: Resource, edit: (row: Row) => void,
    change: (row: Row, method: "PATCH" | "DELETE") => void) {
  const host = el<HTMLDivElement>("#baro-cards");
  host.replaceChildren();
  const icons = ["⚓", "🔧", "🩺", "🤡", "🔫", "🫧", "🥔", "🚨"];
  for (const x of items) {
    const card = document.createElement("article");
    card.className = "crew-card";
    const top = document.createElement("div");
    top.className = "crew-card-top";
    const icon = document.createElement("span");
    icon.className = "crew-icon";
    icon.textContent = icons[(x.id - 1) % icons.length];
    const id = document.createElement("small");
    id.textContent = "ДОСЬЕ №" + String(x.id).padStart(3, "0");
    const state = document.createElement("span");
    state.className = x.active ? "crew-state active" : "crew-state";
    state.textContent = x.active ? "НА СЛУЖБЕ" : "ВНЕ СМЕНЫ";
    top.append(icon, id, state);
    const title = document.createElement("h3");
    title.textContent = x.name;
    const tags = document.createElement("div");
    tags.className = "crew-tags";
    for (const tag of x.tags) {
      const chip = document.createElement("span");
      chip.textContent = tag;
      tags.append(chip);
    }
    const meta = document.createElement("div");
    meta.className = "crew-meta";
    meta.textContent =
      (resource.title === "Экипаж" ? "Налёт: " : "Ущерб: ") +
      x.value +
      " · " +
      x.date;
    const actions = document.createElement("div");
    actions.className = "crew-actions";
    actions.append(
      button("Изменить досье", () => edit(x)),
      button(x.active ? "Снять со смены" : "Вернуть в строй", () =>
        change(x, "PATCH"),
      ),
      button("Списать", () => change(x, "DELETE")),
    );
    card.append(top, title, tags, meta, actions);
    host.append(card);
  }
  if (!items.length) {
    const empty = document.createElement("p");
    empty.className = "baro-empty";
    empty.textContent = "Ничего не найдено. Даже сонар молчит.";
    host.append(empty);
  }
}
