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
