(() => {
  type Row = import("../src/types").Item;
  const $ = <T extends HTMLElement = HTMLElement>(s: string) => document.querySelector<T>(s)!;
  const cats = ["ЛС", "Техника", "Транспорт", "Имущество"];
  const ranks = ["Рядовой", "Сержант", "Лейтенант"];
  const jobs = [
    ["Дегустатор майонеза", "Проверка вкусовых качеств продукции.", "mayo"],
    ["Python-разработчик", "Разработка программного обеспечения.", "python"],
    ["Военный интендант", "Учёт и распределение имущества.", "boxes"],
  ];
  let category = cats[0];
  let showAll = false;
  let staffVersion = 0;
  const today = () => new Date().toLocaleDateString("sv-SE");

  function h<K extends keyof HTMLElementTagNameMap>(tag: K, text = "", cls = "", ...children: Node[]) {
    const node = document.createElement(tag);
    node.textContent = text;
    node.className = cls;
    node.append(...children);
    return node;
  }
  function button(text: string, cls: string, action: () => unknown) {
    const b = h("button", text, cls);
    b.type = "button";
    b.onclick = () => void action();
    return b;
  }
  async function api<T>(path: string, method = "GET", body?: unknown): Promise<T> {
    const res = await fetch("/api/army/" + path, {
      method,
      headers: { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    if (res.status === 204) return undefined as T;
    const data = await res.json();
    if (!res.ok) throw new Error(data.error);
    return data as T;
  }
  async function guard(task: () => Promise<unknown>) {
    $("#error").textContent = "";
    try {
      await task();
    } catch (e) {
      $("#error").textContent = String(e);
    }
  }

  async function requests() {
    const { items } = await api<{ items: Row[] }>("requests?limit=100");
    $("#requests").replaceChildren(
      ...items.filter((x) => x.tags[0] === category).map((x) => {
        const change = (delta: number) =>
          guard(async () => {
            await api("requests/" + x.id, "PATCH", { delta });
            await requests();
          });
        const take = button("Забрать", "red", () => change(-1));
        const give = button("Добавить", "green", () => change(1));
        take.disabled = !x.issued;
        give.disabled = (x.issued ?? 0) >= x.value;
        return h("tr", "", "",
          h("td", "", "", button(x.name, "link", () => editRequest(x))),
          h("td", String(x.value)),
          h("td", String(x.issued ?? 0)),
          h("td", "", "", take, give),
        );
      }),
    );
    const titles = ["Личный состав", "Техника", "Транспорт", "Снаряжение"];
    $("#stats").replaceChildren(
      ...cats.map((c, i) => {
        const sum = items.filter((x) => x.tags[0] === c).reduce((n, x) => n + (x.issued ?? 0), 0);
        const icon = h("img");
        icon.src = `/army/i${i + 1}.jpg`;
        icon.alt = "";
        return h("div", "", "", icon, h("span", titles[i], "", h("b", sum.toLocaleString("ru"))));
      }),
      h("div", "● Система активна · обновлено " + new Date().toLocaleTimeString("ru", { timeStyle: "short" })),
    );
  }

  async function staff() {
    const version = ++staffVersion;
    const q = new URLSearchParams({ q: $<HTMLInputElement>("#search").value, limit: "100" });
    const { items, total } = await api<{ items: Row[]; total: number }>("recruits?" + q);
    if (version !== staffVersion) return;
    $("#staff").replaceChildren(
      ...(showAll ? items : items.slice(0, 3)).map((x) =>
        h("div", "", "row",
          h("div", x.name, "", h("small", x.tags.join(" · "))),
          button(x.active ? "Контракт активен" : "Приостановлен", x.active ? "green" : "red", () =>
            guard(async () => {
              await api("recruits/" + x.id, "PATCH", { toggle: true });
              await staff();
            }),
          ),
          button("›", "", () => editRecruit(x.id)),
        ),
      ),
    );
    if (!items.length) $("#staff").append(h("div", "Никого не найдено", "row"));
    $("#all").textContent = showAll ? "Свернуть реестр" : `☰ Открыть реестр (${total})`;
  }

  // Общий диалог для POST, PUT и DELETE
  type Field = [key: string, label: string, value: string | number, options?: string[]];
  const dialog = $<HTMLDialogElement>("dialog");
  function open(title: string, fields: Field[], save: (v: Record<string, string>) => Promise<unknown>, remove?: () => Promise<unknown>) {
    $("h3").textContent = title;
    $("#warning").textContent = "";
    const controls = fields.map(([key, label, value, options]) => {
      const control = options ? h("select") : h("input");
      if (control instanceof HTMLSelectElement) control.append(...options!.map((o) => h("option", o)));
      else {
        control.type = typeof value === "number" ? "number" : "text";
        if (typeof value === "number") control.min = "0";
        control.required = true;
        control.pattern = ".*\\S.*";
      }
      control.value = String(value);
      return { key, control, label: h("label", label, "", control) };
    });
    $("#fields").replaceChildren(...controls.map((c) => c.label));
    const run = async (task: () => Promise<unknown>) => {
      try {
        await task();
        dialog.close();
        await Promise.all([requests(), staff()]);
      } catch (e) {
        $("#warning").textContent = String(e);
      }
    };
    $("#extra").replaceChildren(
      ...(remove ? [button("Удалить", "red", () => confirm("Удалить запись?") && run(remove))] : []),
    );
    $("form").onsubmit = (e) => {
      e.preventDefault();
      void run(() => save(Object.fromEntries(controls.map((c) => [c.key, c.control.value]))));
    };
    dialog.showModal();
  }

  function editRequest(x?: Row) {
    open(
      x ? "Изменить запрос" : "Новый запрос",
      [
        ["name", "Наименование", x?.name ?? ""],
        ["category", "Категория", x?.tags[0] ?? category, cats],
        ["value", "Запрошено", x?.value ?? 1],
      ],
      (v) =>
        api("requests" + (x ? "/" + x.id : ""), x ? "PUT" : "POST", {
          name: v.name,
          value: Number(v.value),
          issued: x?.issued ?? 0,
          active: x?.active ?? true,
          date: x?.date ?? today(),
          tags: [v.category],
        }),
      x && (() => api("requests/" + x.id, "DELETE")),
    );
  }

  function recruitForm(title: string, job: string, x?: Row) {
    open(
      title,
      [
        ["name", "ФИО", x?.name ?? ""],
        ["age", "Возраст", x?.value ?? 18],
        ["rank", "Звание", x?.tags[0] ?? ranks[0], ranks],
        ["job", "Должность", x?.tags[1] ?? job, jobs.map((j) => j[0])],
      ],
      (v) =>
        api("recruits" + (x ? "/" + x.id : ""), x ? "PUT" : "POST", {
          name: v.name,
          value: Number(v.age),
          active: x?.active ?? true,
          date: x?.date ?? today(),
          tags: [v.rank, v.job],
        }),
      x && (() => api("recruits/" + x.id, "DELETE")),
    );
  }
  const editRecruit = (id: number) =>
    guard(async () => {
      const x = await api<Row>("recruits/" + id);
      recruitForm("Карточка сотрудника", jobs[0][0], x);
    });

  $("#jobs").replaceChildren(
    ...jobs.map(([title, text, image]) => {
      const img = h("img");
      img.src = `/army/${image}.jpg`;
      img.alt = "";
      return h("div", "", "row", img, h("div", title, "", h("small", text)),
        button("Подписать контракт", "gold", () => recruitForm("Контракт: " + title, title)));
    }),
  );
  function tabs() {
    $("#tabs").replaceChildren(
      ...cats.map((c) =>
        button(c, c === category ? "on" : "", () => {
          category = c;
          tabs();
          return guard(requests);
        }),
      ),
    );
  }
  $("#create").onclick = () => editRequest();
  $("#cancel").onclick = () => dialog.close();
  $("#search").oninput = () => void guard(staff);
  $("#all").onclick = () => {
    showAll = !showAll;
    void guard(staff);
  };
  tabs();
  void guard(requests);
  void guard(staff);
})();
