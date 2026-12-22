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
  el("#code").textContent = "ОТДЕЛ 0" + (g + 1) + " / 05";
  el("#heading").textContent = groups[g].title;
  el("#metric").textContent = current().metric;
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
    input("prev").disabled = page === 1;
    input("next").disabled = page * 8 >= total;
    for (const x of items) {
      const row = tbody.insertRow();
      row.insertCell().textContent = String(x.id);
      const name = row.insertCell();
      name.textContent = x.name;
      const tags = document.createElement("small");
      tags.textContent = x.tags.join(" · ");
      name.append(tags);
      row.insertCell().textContent = String(x.value);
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
  if (
    !confirm(
      (method === "DELETE" ? "Удалить" : x.active ? "Отключить" : "Включить") +
        " «" +
        x.name +
        "»?",
    )
  )
    return;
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
const modal = el<HTMLDialogElement>("dialog");
function edit(x?: Row) {
  el("#warning").textContent = "";
  el("h2").textContent = x ? "Изменить запись" : "Новая запись";
  el("#unit").textContent = current().metric;
  input("name").value = x?.name ?? "";
  input("date").value = x?.date ?? new Date().toISOString().slice(0, 10);
  input("tags").value = x?.tags.join(", ") ?? "";
  input("value").value = String(x?.value ?? 0);
  input("active").checked = x?.active ?? true;
  el("form").onsubmit = async (event) => {
    event.preventDefault();
    input("save").disabled = true;
    try {
      await api(path() + (x ? "/" + x.id : ""), x ? "PUT" : "POST", {
        name: input("name").value,
        date: input("date").value,
        value: input("value").valueAsNumber,
        active: input("active").checked,
        tags: input("tags")
          .value.split(",")
          .map((t) => t.trim())
          .filter(Boolean),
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
input("add").onclick = () => edit();
api<Section[]>("/api")
  .then((data) => {
    groups = data;
    const dept = Number(new URLSearchParams(location.search).get("dept"));
    navigate(groups[dept] ? dept : 0, 0);
  })
  .catch(error);
