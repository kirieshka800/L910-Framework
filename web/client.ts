type Row = import("../src/types").Item;
type Section = (typeof import("../src/catalog").catalog)[number];
const el = <T extends HTMLElement = HTMLElement>(selector: string) =>
  document.querySelector<T>(selector)!;
const input = (id: string) => el<HTMLInputElement>("#" + id);
let groups: Section[] = [],
  group = 0,
  tab = 0,
  page = 1,
  version = 0;
const current = () => groups[group].resources[tab];
const path = () => "/api/" + current().path;
function error(e: unknown) {
  el("#error").textContent = String(e);
}
async function api<T>(url: string, method = "GET", body?: unknown): Promise<T> {
  const res = await fetch(url, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(((await res.json()) as { error: string }).error);
  return (res.status === 204 ? undefined : await res.json()) as T;
}
function button(label: string, action: () => void, selected = false) {
  const b = document.createElement("button");
  b.textContent = label;
  b.onclick = action;
  b.classList.toggle("selected", selected);
  return b;
}
function navigate(g: number, t: number) {
  group = g;
  tab = t;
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
  const isBarotrauma = current().path.startsWith("barotrauma/");
  document.body.classList.toggle("barotrauma", isBarotrauma);
  el<HTMLElement>("#baro-brief").hidden = !isBarotrauma;
  el<HTMLElement>("#baro-fun").hidden = !isBarotrauma;
  el<HTMLElement>("#table-view").hidden = isBarotrauma;
  el("#metric").textContent = current().metric;
  el("#baro-list-title").textContent = current().title === "Экипаж" ? "ЛИЧНЫЙ СОСТАВ" : "ОТЧЁТЫ ОБ ИНЦИДЕНТАХ";
  void refresh();
}
async function refresh() {
  const v = ++version;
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
    const { items, total } = await api<{ items: Row[]; total: number }>(
      path() + "?" + q,
    );
    if (v !== version) return;
    if (page > 1 && !items.length) {
      page--;
      void refresh();
      return;
    }
    el("#count").textContent = "Записей: " + total + " · Страница " + page;
    if (document.body.classList.contains("barotrauma")) renderBaroCards(items);
    input("prev").disabled = page === 1;
    input("next").disabled = page * 8 >= total;
    if (!items.length) {
      const empty = tbody.insertRow().insertCell();
      empty.colSpan = 6;
      empty.textContent = "Записей не найдено";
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
        button("Изменить", () => edit(x)),
        button(x.active ? "Отключить" : "Включить", () => change(x, "PATCH")),
        button("Удалить", () => change(x, "DELETE")),
      );
    }
  } catch (e) {
    if (v === version) error(e);
  }
}

function renderBaroCards(items: Row[]) {
  const host = el<HTMLDivElement>("#baro-cards");
  host.replaceChildren();
  const icons = ["⚓", "🔧", "🩺", "🤡", "🔫", "🫧", "🥔", "🚨"];
  for (const x of items) {
    const card = document.createElement("article");
    card.className = "crew-card";
    const top = document.createElement("div"); top.className = "crew-card-top";
    const icon = document.createElement("span"); icon.className = "crew-icon"; icon.textContent = icons[(x.id - 1) % icons.length];
    const id = document.createElement("small"); id.textContent = "ДОСЬЕ №" + String(x.id).padStart(3, "0");
    const state = document.createElement("span"); state.className = x.active ? "crew-state active" : "crew-state"; state.textContent = x.active ? "НА СЛУЖБЕ" : "ВНЕ СМЕНЫ";
    top.append(icon, id, state);
    const title = document.createElement("h3"); title.textContent = x.name;
    const tags = document.createElement("div"); tags.className = "crew-tags";
    for (const tag of x.tags) { const chip = document.createElement("span"); chip.textContent = tag; tags.append(chip); }
    const meta = document.createElement("div"); meta.className = "crew-meta"; meta.textContent = (current().title === "Экипаж" ? "Налёт: " : "Ущерб: ") + x.value + " · " + x.date;
    const actions = document.createElement("div"); actions.className = "crew-actions";
    actions.append(button("Изменить досье", () => edit(x)), button(x.active ? "Снять со смены" : "Вернуть в строй", () => change(x, "PATCH")), button("Списать", () => change(x, "DELETE")));
    card.append(top, title, tags, meta, actions); host.append(card);
  }
  if (!items.length) { const empty = document.createElement("p"); empty.className = "baro-empty"; empty.textContent = "Ничего не найдено. Даже сонар молчит."; host.append(empty); }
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
async function change(x: Row, method: "PATCH" | "DELETE") {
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
  try {
    await api(
      path() + "/" + x.id,
      method,
      method === "PATCH" ? { toggle: true } : undefined,
    );
    await refresh();
  } catch (e) {
    error(e);
  }
}
const modal = el<HTMLDialogElement>("body > dialog");
function thumbnail(src: string, title: string) {
  const open = document.createElement("button");
  open.type = "button";
  open.className = "thumb";
  open.title = "Открыть картинку";
  const img = document.createElement("img");
  img.src = src;
  img.alt = title;
  open.append(img);
  open.onclick = () => {
    const viewer = el<HTMLDialogElement>("#viewer");
    el<HTMLImageElement>("#viewer img").src = src;
    viewer.showModal();
  };
  return open;
}
// Уменьшаем картинку, чтобы запрос уложился в лимит сервера 64 КБ.
async function shrink(file: File) {
  const bitmap = await createImageBitmap(file).catch(() => {
    throw new Error("Не получилось открыть картинку");
  });
  const canvas = document.createElement("canvas");
  for (let side = 640; side >= 160; side -= 80) {
    const scale = Math.min(1, side / Math.max(bitmap.width, bitmap.height));
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const data = canvas.toDataURL("image/jpeg", 0.8);
    if (data.length < 50000) return data;
  }
  throw new Error("Картинка слишком большая");
}
function edit(x?: Row) {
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
  el("#unit").textContent = current().metric;
  input("name").value = x?.name ?? "";
  input("date").value = x?.date ?? new Date().toISOString().slice(0, 10);
  input("tags").value = x?.tags.join(", ") ?? "";
  input("value").value = String(x?.value ?? 0);
  input("active").checked = x?.active ?? true;
  el("#picture").hidden = current().path !== "dota/memes";
  input("image").value = "";
  input("noimage").checked = false;
  el("#noimage-row").hidden = !x?.image;
  el("body > dialog form").onsubmit = async (event) => {
    event.preventDefault();
    input("save").disabled = true;
    try {
      const file = el("#picture").hidden ? undefined : input("image").files?.[0];
      const image = file
        ? await shrink(file)
        : input("noimage").checked
          ? ""
          : undefined;
      await api(path() + (x ? "/" + x.id : ""), x ? "PUT" : "POST", {
        name: input("name").value,
        date: input("date").value,
        value: input("value").valueAsNumber,
        active: input("active").checked,
        tags: input("tags")
          .value.split(",")
          .map((t) => t.trim())
          .filter(Boolean),
        image,
      });
      modal.close();
      await refresh();
    } catch (e) {
      el("#warning").textContent = String(e);
    } finally {
      input("save").disabled = false;
    }
  };
  modal.showModal();
}
input("cancel").onclick = () => modal.close();
const drink = el<HTMLButtonElement>("#drink");
const sober = el<HTMLButtonElement>("#sober");
const pointer = el("#drift");
const arrow = el("#drift svg");
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
let level = 0,
  target = 0,
  previous = 0,
  fadeAt = 0,
  frame = 0;
let mouse: { x: number; y: number } | undefined;

function soberUp() {
  cancelAnimationFrame(frame);
  frame = level = target = 0;
  document.body.classList.remove("floating");
  document.body.style.removeProperty("--blur");
  updateGauge(0);
}
function updateGauge(percent: number) {
  el("#buzz").textContent = percent + "%";
  el(".gauge i").style.width = percent + "%";
  sober.disabled = percent === 0;
}
function sway(now: number) {
  const dt = Math.max(0, now - previous);
  previous = now;
  if (now > fadeAt) target = Math.max(0, target - dt / 9000);
  level += (target - level) * (1 - Math.exp(-dt / 460));
  if (!target && level < 0.005) return soberUp();
  const t = now / 1000;
  const strength = level * (reduced.matches ? 1.3 : 5);
  document.body.style.setProperty("--blur", strength.toFixed(2) + "px");
  updateGauge(Math.max(1, Math.round(100 * level)));
  const floating = !!mouse && !reduced.matches && level > 0.01;
  document.body.classList.toggle("floating", floating);
  if (mouse && floating) {
    const { x, y } = mouse;
    pointer.style.transform = "translate3d(" + x + "px," + y + "px,0)";
    const dx = (Math.sin(t * 2.7) * 23 + Math.cos(t * 1.3) * 9) * level;
    const dy = Math.cos(t * 3.4) * 17 * level;
    arrow.style.transform =
      "translate(" +
      dx +
      "px," +
      dy +
      "px) rotate(" +
      Math.sin(t * 2) * level * 13 +
      "deg)";
  }
  frame = requestAnimationFrame(sway);
}
drink.onclick = () => {
  const now = performance.now();
  target = Math.min(1, Math.max(target, level) + 0.25);
  fadeAt = now + 4500;
  if (!frame) {
    previous = now;
    frame = requestAnimationFrame(sway);
  }
};
sober.onclick = soberUp;
document.addEventListener("pointermove", (e) => {
  mouse =
    e.pointerType === "mouse" ? { x: e.clientX, y: e.clientY } : undefined;
});
document.documentElement.addEventListener("pointerleave", () => {
  mouse = undefined;
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") soberUp();
});
window.addEventListener("pagehide", soberUp);
modal.addEventListener("focusin", soberUp);
input("add").onclick = () => edit();
const chatLines = [
  ["КАПИТАН", "Кто-нибудь видел мой ключ от внешнего люка?", "#8ad6d2"],
  ["МЕХАНИК", "Реактор работает. Не уточняйте, на чём.", "#e9b86d"],
  ["МЕДИК", "У пациента три укуса и четыре мнения о лечении.", "#9dd49b"],
  ["КЛОУН", "HONK HONK. Я назначен ответственным за безопасность.", "#e6a1e8"],
  ["СОНАР", "Обнаружен крупный объект. Он тоже смотрит на нас.", "#79b9f4"],
];
function addRadioLine(line: string[]) {
  const feed = el<HTMLDivElement>("#baro-feed");
  const item = document.createElement("div"); item.className = "radio-line";
  const who = document.createElement("b"); who.textContent = line[0]; who.style.color = line[2];
  const msg = document.createElement("span"); msg.textContent = line[1];
  item.append(who, msg); feed.prepend(item);
  while (feed.children.length > 4) feed.lastElementChild?.remove();
}
chatLines.slice(0, 3).forEach(addRadioLine);
input("sonar-btn").onclick = () => {
  document.body.classList.remove("sonar-ping"); void document.body.offsetWidth; document.body.classList.add("sonar-ping");
  const line = chatLines[Math.floor(Math.random() * chatLines.length)];
  el("#sonar-readout").textContent = ["Контакт на 2 часах", "Что-то большое. Очень.", "Пинг… пинг… HONK?", "Обнаружена картошка"][Math.floor(Math.random() * 4)];
  addRadioLine(line); window.setTimeout(() => document.body.classList.remove("sonar-ping"), 1500);
};
input("shift-btn").onclick = () => {
  const lines = [["КАПИТАН", "Новая смена назначена. Старую не нашли."], ["МЕХАНИК", "Я ухожу спать. Если реактор заговорит — не отвечайте."], ["КЛОУН", "Я теперь старший помощник. HONK."], ["МЕДИК", "Все здоровы. По документам."]];
  const next = lines[Math.floor(Math.random() * lines.length)]; addRadioLine([next[0], next[1], "#b5d8d8"]);
};
input("panic-btn").onclick = () => {
  document.body.classList.add("panic-flash");
  addRadioLine(["СИСТЕМА", "ТРЕВОГА! Кто-то нажал кнопку. Кто именно — уже неважно.", "#ff796f"]);
  input("panic-btn").textContent = "🚨 ТРЕВОГА УЖЕ ИДЁТ";
  window.setTimeout(() => { document.body.classList.remove("panic-flash"); input("panic-btn").textContent = "⚠ НЕ НАЖИМАТЬ"; }, 2300);
};

api<Section[]>("/api")
  .then((data) => {
    groups = data;
    const dept = Number(new URLSearchParams(location.search).get("dept"));
    navigate(groups[dept] ? dept : 0, 0);
  })
  .catch(error);
