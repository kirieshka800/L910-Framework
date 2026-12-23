import type { Item as Row, Resource, Section, ListPage } from "../shared/contracts";
import { element as el, input, button } from "./shared/dom.js";
import { api } from "./shared/http.js";
import { tileIndex } from "./pub/profiles.js";
import { soberUp } from "./admin/dota.js";
import { shrink, thumbnail } from "./admin/images.js";
import "./admin/radio.js";
import { renderBaroCards } from "./admin/crew-cards.js";

let groups: Section[] = [],
  group = 0,
  tab = 0,
  page = 1,
  version = 0;
const current = () => groups[group].resources[tab];
interface View {
  readonly resource: Resource;
  readonly base: string;
}
// Identity changes even when navigating away and back to the same URL.
let selected: View;
let formSession = 0;
function error(e: unknown) {
  el("#error").textContent = String(e);
}
const pubIcons = {
  drinks:
    '<path d="M4 8v11a2 2 0 0 0 2 2h9a2 2 0 0 0 2-2V8m0 2h2a3 3 0 0 1 3 3v2a3 3 0 0 1-3 3h-2M8 11v6m5-6v6"/><path d="M4 8a3 3 0 0 1 1-6 4 4 0 0 1 6 1 3 3 0 0 1 5 0 2.6 2.6 0 0 1 1 5Z"/>',
  visitors:
    '<circle cx="9" cy="8" r="4"/><path d="M2 21v-2a6 6 0 0 1 6-5h2a6 6 0 0 1 6 5v2m0-17a4 4 0 0 1 0 8m2 3a5 5 0 0 1 4 5v1"/>',
  edit: '<path d="m15 5 4 4m-2-6 4 4L8 20l-5 1 1-5z"/>',
  toggle: '<path d="M12 2v10M6.5 5.5a9 9 0 1 0 11 0"/>',
  delete: '<path d="M3 6h18M9 6V3h6v3m-10 0 1 15h12l1-15M10 10v7m4-7v7"/>',
  flask:
    '<path d="M9 3h6M10 3v6l-5 7q-2 5 3 5h8q5 0 3-5l-5-7V3"/><path d="M7 14q3-2 5 0t5 0l2 4q0 3-4 3H8q-5 0-1-7" fill="currentColor" opacity=".8"/><path d="M10 16v1m4-6v.4"/>',
  wheat:
    '<path d="M12 22V8m0 1Q7 6 12 2q5 4 0 7Zm0 5Q5 14 5 7q7 1 7 7Zm0 5q-7 0-7-6 6 0 7 6Zm0-5q7 0 7-7-7 1-7 7Zm0 5q7 0 7-6-6 0-7 6Z"/>',
  anchor:
    '<circle cx="12" cy="5" r="3"/><path d="M12 8v13M7 11h10M3 14q9 14 18 0m-18 4v-4h4m10 0h4v4"/>',
};
function pubIcon(key: keyof typeof pubIcons) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  svg.innerHTML = pubIcons[key];
  return svg;
}

const isPub = () => document.body.classList.contains("pub-admin");
const menuButton = el<HTMLButtonElement>("#departments");
function showDepartments(open: boolean) {
  menuButton.setAttribute("aria-expanded", String(open));
  el("#sections").classList.toggle("expanded", open);
}
menuButton.onclick = () =>
  showDepartments(menuButton.getAttribute("aria-expanded") !== "true");
document.addEventListener("click", (event) => {
  if (isPub() && !(event.target as Element).closest("#departments, #sections"))
    showDepartments(false);
});
document.addEventListener("keydown", (event) => {
  if (
    event.key === "Escape" &&
    menuButton.getAttribute("aria-expanded") === "true"
  ) {
    showDepartments(false);
    menuButton.focus();
  }
});
function setupPub() {
  const pub = current().path.startsWith("pub/");
  showDepartments(false);
  document.body.classList.toggle("pub-admin", pub);
  if (pub) {
    document.title = groups[group].title + " · Управление пабом";
    el("#add").textContent = tab
      ? "＋ Добавить посетителя"
      : "＋ Добавить напиток";
  }
  el("th:nth-child(2)").textContent =
    pub && tab ? "Имя и теги" : "Название и теги";
  input("search").placeholder = pub
    ? tab
      ? "Имя или тег"
      : "Название или тег"
    : "Поиск по названию и тегам";
  el("#name-label").textContent = pub && tab ? "Имя" : "Название";
  el("#pub-help").hidden = !pub || !!tab;
  if (!pub) return;
  const home = document.createElement("a");
  home.href = "/";
  home.textContent = "Выбор отдела";
  el("#sections").prepend(home);
  el("#tabs")
    .querySelectorAll("button")
    .forEach((b, i) => {
      b.prepend(pubIcon(i ? "visitors" : "drinks"));
      b.setAttribute("aria-pressed", String(i === tab));
    });
}

function pubRow(row: HTMLTableRowElement, x: Row) {
  const art = document.createElement("span");
  art.className = "pub-art";
  art.setAttribute("aria-hidden", "true");
  const tile = tileIndex(x);
  if (tab) {
    art.classList.add("guest");
    art.textContent = x.name.slice(0, 1).toUpperCase();
  } else if (tile >= 0) {
    art.style.backgroundPosition =
      (tile % 3) * 50 + "% " + (tile < 3 ? 0 : 100) + "%";
  } else {
    const symbol = x.name.includes("Мана")
      ? "flask"
      : x.name.includes("Квас")
        ? "wheat"
        : x.name.includes("Балласт")
          ? "anchor"
          : "drinks";
    art.classList.add("symbol", symbol);
    art.append(pubIcon(symbol));
  }
  row.cells[1].prepend(art);
  row.cells[2].dataset.unit = tab ? "Визиты" : "мл";
  row.cells[3].textContent = x.date.split("-").reverse().join(".");
  const keys = ["edit", "toggle", "delete"] as const;
  row.cells[5].querySelectorAll("button").forEach((b, i) => {
    const label = b.textContent!;
    b.title = label;
    b.setAttribute("aria-label", label + " «" + x.name + "»");
    b.className = keys[i];
    b.replaceChildren(pubIcon(keys[i]));
    if (i === 0) b.append(label);
  });
}

function navigate(g: number, t: number) {
  group = g;
  tab = t;
  const resource = current();
  selected = { resource, base: "/api/" + resource.path };
  ++formSession;
  if (modal.open) modal.close();
  const decision = el<HTMLDialogElement>("#decision");
  if (decision.open) decision.close("");
  const night = current().path.startsWith("sexshop/");
  const dota = current().path.startsWith("dota/");
  document.body.classList.toggle("dota", dota);
  el("#tavern").hidden = !dota;
  if (!dota) soberUp();
  document.body.classList.toggle("night", night || dota);
  document.body.classList.toggle(
    "quiet",
    localStorage.getItem("effects") === "off",
  );
  document.title = groups[g].title + " · " + current().title;
  history.replaceState(null, "", "/admin?dept=" + g);
  el("#add").textContent = night
    ? t
      ? "＋ Новый заказ"
      : "＋ Новый товар"
    : "＋ Добавить";
  page = 1;
  for (const id of ["search", "state"]) input(id).value = "";
  el("#sections").replaceChildren(
    ...groups.map((x, i) => button(x.title, () => navigate(i, 0), i === g)),
  );
  el("#tabs").replaceChildren(
    ...groups[g].resources.map((x, i) =>
      button(x.title, () => navigate(g, i), i === t),
    ),
  );
  el("#code").textContent = night
    ? "I   ◆   Секс-шоп   ·   18+"
    : "ОТДЕЛ 0" + (g + 1) + " / 05";
  el("#heading").textContent = dota
    ? t
      ? "Герои Доты"
      : "Мемы про Доту"
    : groups[g].title;
  setupPub();
  const isBarotrauma = current().path.startsWith("barotrauma/");
  document.body.classList.toggle("barotrauma", isBarotrauma);
  el<HTMLElement>("#baro-brief").hidden = !isBarotrauma;
  el<HTMLElement>("#baro-fun").hidden = !isBarotrauma;
  el<HTMLElement>("#table-view").hidden = isBarotrauma;
  el("#metric").textContent = current().metric;
  el("#baro-list-title").textContent =
    current().title === "Экипаж" ? "ЛИЧНЫЙ СОСТАВ" : "ОТЧЁТЫ ОБ ИНЦИДЕНТАХ";
  void refresh();
}
async function refresh() {
  const v = ++version;
  const owner = selected;
  el("#baro-cards").replaceChildren();
  el("#count").textContent = "Загружаем…";
  input("prev").disabled = input("next").disabled = true;
  el("#error").textContent = "";
  const tbody = el<HTMLTableSectionElement>("tbody");
  tbody.replaceChildren();
  const q = new URLSearchParams({
    q: input("search").value,
    page: String(page),
    limit: "8",
    sort: input("sort").value,
  });
  if (input("state").value) q.set("active", input("state").value);
  try {
    const { items, total } = await api<ListPage<Row>>(
      owner.base + "?" + q,
    );
    if (v !== version || selected !== owner) return;
    if (page > 1 && !items.length) {
      page--;
      void refresh();
      return;
    }
    el("#count").textContent = "Записей: " + total + " · Страница " + page;
    const editRow = (row: Row) => edit(owner, row);
    const changeRow = (row: Row, method: "PATCH" | "DELETE") => change(owner, row, method);
    if (owner.resource.path.startsWith("barotrauma/"))
      renderBaroCards(items, owner.resource, editRow, changeRow);
    input("prev").disabled = page === 1;
    input("next").disabled = page * 8 >= total;
    if (!items.length) {
      const empty = tbody.insertRow().insertCell();
      empty.colSpan = 6;
      if (isPub()) empty.className = "pub-empty";
      empty.textContent = "Нет записей. Измените фильтры или добавьте запись.";
    }
    for (const x of items) {
      const row = tbody.insertRow();
      row.insertCell().textContent = String(x.id);
      const name = row.insertCell();
      name.textContent = x.name;
      const tags = document.createElement("small");
      tags.textContent = x.tags.join(" · ");
      name.append(tags);
      if (x.image) name.prepend(thumbnail(x.image, x.name));
      row.insertCell().textContent =
        group === 0 ? x.value.toLocaleString("ru-RU") : String(x.value);
      row.insertCell().textContent = x.date;
      const status = row.insertCell();
      status.textContent = x.active ? "Активно" : "Отключено";
      if (x.active) status.className = "live";
      const actions = row.insertCell();
      actions.append(
        button("Изменить", () => editRow(x)),
        button(x.active ? "Отключить" : "Включить", () => changeRow(x, "PATCH")),
        button("Удалить", () => changeRow(x, "DELETE")),
      );
      if (isPub()) pubRow(row, x);
    }
  } catch (e) {
    if (v === version) error(e);
  }
}

for (const id of ["search", "state", "sort"])
  input(id).oninput = () => {
    page = 1;
    void refresh();
  };
input("prev").onclick = () => {
  page = Math.max(1, page - 1);
  void refresh();
};
input("next").onclick = () => {
  page++;
  void refresh();
};
async function change(owner: View, x: Row, method: "PATCH" | "DELETE") {
  if (selected !== owner) return;
  const verb =
    method === "DELETE" ? "Удалить" : x.active ? "Отключить" : "Включить";
  if (group === 0) {
    const decision = el<HTMLDialogElement>("#decision");
    el("#question").textContent = verb + (tab ? " заказ?" : " товар?");
    el("#subject").textContent = x.name;
    el("#accept").textContent = verb;
    decision.returnValue = "";
    decision.showModal();
    await new Promise<void>((resolve) =>
      decision.addEventListener("close", () => resolve(), { once: true }),
    );
    if (decision.returnValue !== "yes") return;
  } else if (!confirm(verb + " «" + x.name + "»?")) return;
  if (selected !== owner) return;
  try {
    await api(
      owner.base + "/" + x.id,
      method,
      method === "PATCH" ? { toggle: true } : undefined,
    );
    if (selected === owner) await refresh();
  } catch (e) {
    if (selected === owner) error(e);
  }
}
const modal = el<HTMLDialogElement>("body > dialog");
function edit(owner: View, x?: Row) {
  if (selected !== owner) return;
  const session = ++formSession;
  const live = () => selected === owner && session === formSession && modal.open;
  input("save").disabled = false;
  el("#warning").textContent = "";
  el("body > dialog h2").textContent =
    group === 0
      ? x
        ? "Изменить " + (tab ? "заказ" : "товар")
        : tab
          ? "Новый заказ"
          : "Новый товар"
      : x
        ? "Изменить запись"
        : "Новая запись";
  if (isPub())
    el("body > dialog h2").textContent = tab
      ? x
        ? "Изменить посетителя"
        : "Новый посетитель"
      : x
        ? "Изменить напиток"
        : "Новый напиток";
  el("#unit").textContent = owner.resource.metric;
  input("name").value = x?.name ?? "";
  input("date").value = x?.date ?? new Date().toISOString().slice(0, 10);
  input("tags").value = x?.tags.join(", ") ?? "";
  input("value").value = String(x?.value ?? 0);
  input("active").checked = x?.active ?? true;
  el("#picture").hidden = owner.resource.path !== "dota/memes";
  input("image").value = "";
  input("noimage").checked = false;
  el("#noimage-row").hidden = !x?.image;
  el("body > dialog form").onsubmit = async (event) => {
    event.preventDefault();
    if (!live()) return;
    input("save").disabled = true;
    try {
      const file = el("#picture").hidden
        ? undefined
        : input("image").files?.[0];
      const fields = readFields();
      const image = file
        ? await shrink(file)
        : input("noimage").checked
          ? ""
          : undefined;
      if (!live()) return;
      await api(owner.base + (x ? "/" + x.id : ""), x ? "PUT" : "POST", { ...fields, image });
      if (live()) modal.close();
      if (selected === owner) await refresh();
    } catch (e) {
      if (live()) el("#warning").textContent = String(e);
    } finally {
      if (session === formSession) input("save").disabled = false;
    }
  };
  modal.showModal();
}
function readFields() {
  return {
    name: input("name").value,
    date: input("date").value,
    value: input("value").valueAsNumber,
    active: input("active").checked,
    tags: input("tags")
      .value.split(",")
      .map((t) => t.trim())
      .filter(Boolean),
  };
}
input("cancel").onclick = () => modal.close();
modal.addEventListener("focusin", soberUp);
input("add").onclick = () => { if (selected) edit(selected); };
api<Section[]>("/api")
  .then((data) => {
    groups = data;
    const dept = Number(new URLSearchParams(location.search).get("dept"));
    navigate(groups[dept] ? dept : 0, 0);
  })
  .catch(error);
