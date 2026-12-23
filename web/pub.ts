import type { Item as Drink, ListPage } from "../shared/contracts";
import { element as get } from "./shared/dom.js";
import { effectsEnabled, saveEffects } from "./shared/effects.js";
import { styles, profile, tileIndex, facts, type Profile } from "./pub/profiles.js";
import { smooth, glide, glideStart, stopTime } from "./pub/motion.js";
import { createDrawing } from "./pub/drawing.js";

const canvas = get<HTMLCanvasElement>("canvas");
const ctx = canvas.getContext("2d")!;
const { ellipse, paintMug, spill } = createDrawing(ctx);
const tap = new Image();
const note = get("#note"),
  menu = get("#beers"),
  status = get("#status");
const fx = get("#fx"),
  retry = get("#retry");
const reduce = matchMedia("(prefers-reduced-motion: reduce)");
const buttons: HTMLButtonElement[] = [];

async function load() {
  retry.hidden = true;
  status.textContent = "Загружаем сорта…";
  const drinks: Drink[] = [];
  try {
    await tap.decode();
    for (let page = 1; ; page++) {
      const res = await fetch(
        "/api/pub/drinks?active=true&limit=100&q=Пиво&page=" + page,
      );
      if (!res.ok) throw Error();
      const { items, total }: ListPage<Drink> =
        await res.json();
      drinks.push(...items.filter((d) => d.tags.includes("Пиво")));
      if (!items.length || page * 100 >= total) break;
    }
  } catch {
    status.textContent = "Не удалось открыть каталог.";
    retry.hidden = false;
    return;
  }
  status.textContent = drinks.length ? "" : "Сегодня на кранах нет пива.";
  for (const drink of drinks) {
    const button = document.createElement("button");
    const art = document.createElement("span");
    const title = document.createElement("strong"),
      subtitle = document.createElement("small");
    const tile = Math.max(0, tileIndex(drink));
    art.className = "art";
    art.style.setProperty("--x", (tile % 3) * 50 + "%");
    art.style.setProperty("--y", tile < 3 ? "0%" : "100%");
    title.textContent = drink.name;
    subtitle.textContent = facts(drink);
    button.className = "beer";
    button.setAttribute("aria-pressed", "false");
    button.append(art, title, subtitle);
    button.onclick = () => serve(drink, button);
    buttons.push(button);
    menu.append(button);
  }
  render(performance.now());
}

let selected: Drink | undefined,
  started = 0,
  frame = 0,
  shown = false;
let animate = effectsEnabled(reduce);
function serve(drink: Drink, button: HTMLButtonElement) {
  first = !selected;
  previous = animate && selected ? pose : undefined;
  selected = drink;
  started = performance.now();
  shown = false;
  get(".scroll").scrollTop = 0;
  buttons.forEach((b) =>
    b.setAttribute("aria-pressed", String(b === button)),
  );
  get("#note h2").textContent = drink.name;
  get(".facts").textContent = [facts(drink), drink.value + " мл"]
    .filter(Boolean)
    .join(" · ");
  get("#note p").textContent =
    profile(drink)?.text ??
    "Сорт из коллекции «После пары». " + drink.tags.slice(1).join(" · ");
  status.className = "sr";
  status.textContent = animate ? "Наливаем «" + drink.name + "»" : "";
  if (canvas.getBoundingClientRect().top < -20)
    canvas.scrollIntoView({ block: "start" });
  render(started);
}

const room = get(".room");
let previous:
  | {
      x: number;
      y: number;
      scale: number;
      pan: number;
      p: Profile;
      t: number;
    }
  | undefined;
let pose: typeof previous;
let first = true;
const endTime = 11;
function render(now: number) {
  cancelAnimationFrame(frame);
  const w = canvas.clientWidth,
    h = canvas.clientHeight,
    small = w <= 700;
  const elapsed = Math.max(0, (now - started) / 1000);
  const t = !selected ? 0 : animate ? Math.min(elapsed, endTime) : endTime;
  const p = (selected && profile(selected)) || styles[0];
  const pan = glide(t - glideStart),
    reveal = smooth((t - stopTime) / 0.54);
  const reset = smooth(t / 0.6);
  const camera = pan + (previous?.pan ?? 0) * (1 - reset);
  const y = h * 0.827;
  const size = Math.min(0.57 * h, 0.83 * w, (y - headerHeight - 12) / 1.04);
  const nozzle = w / 2 + size * 0.16;
  const stop = small ? w * 0.181 : w / 2 - 72 - size * 0.41;
  const start = first ? Math.min(w * 0.8, w - size * 0.33) : w + size * 0.28;
  const x =
    nozzle +
    (start - nozzle) * (1 - smooth(t / 0.735)) +
    (stop - nozzle) * pan;
  const endScale = small
    ? Math.min((1.22 * size) / 416, (w * 0.215) / 119)
    : (size / 416) * 1.54;
  const scale = (size / 416) * (1 - smooth(pan)) + endScale * smooth(pan);
  room.style.transform = "scale(" + (1 + 0.085 * smooth(camera)) + ")";
  ctx.clearRect(0, 0, w, h);
  // В начале следующей подачи камера возвращается к крану, старая кружка уходит за край.
  const towerX = nozzle - (size * 1110) / 1236 + camera * (w * 0.58 + size);
  if (towerX < w) {
    ellipse(
      towerX + size * 0.22,
      y - size * 0.044,
      size * 0.27,
      size * 0.029,
      "#0f0604c9",
    );
    if (tap.naturalWidth)
      ctx.drawImage(tap, towerX, y - size * 1.04, (size * 1272) / 1236, size);
  }
  if (previous && reset < 1) {
    // Отделившаяся капля остаётся на стойке, когда кружка уезжает.
    ctx.save();
    ctx.translate(previous.x, previous.y);
    ctx.scale(previous.scale, previous.scale);
    ctx.globalAlpha = 1 - reset;
    if (previous.t >= stopTime + 3.68) spill(previous.t + t);
    ctx.restore();
    paintMug(
      previous.x - (previous.x + size * 0.65) * reset,
      previous.y,
      previous.scale,
      previous.p,
      previous.t,
      false,
    );
  } else previous = undefined;
  pose = { x, y, scale, pan, p, t };
  paintMug(x, y, scale, p, t);
  note.style.opacity = String(reveal);
  note.style.transform = "translateY(" + (1 - reveal) * 52 + "px)";
  note.setAttribute("aria-hidden", String(reveal === 0));
  if (selected && reveal > 0 && !shown) {
    status.textContent = note.innerText;
    shown = true;
  }
  if (animate && selected && t < endTime)
    frame = requestAnimationFrame(render);
}

let headerHeight = 0;
function resize() {
  headerHeight = get("header").offsetHeight;
  const dpr = Math.min(devicePixelRatio, 2);
  canvas.width = canvas.clientWidth * dpr;
  canvas.height = canvas.clientHeight * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  render(performance.now());
}
function effects(on: boolean) {
  animate = on;
  if (selected && !on) started = performance.now() - endTime * 1000;
  fx.setAttribute("aria-pressed", String(on));
  fx.title = on ? "Выключить эффекты" : "Включить эффекты";
  render(performance.now());
}
fx.onclick = () => {
  saveEffects(!animate);
  effects(!animate);
};
reduce.onchange = () =>
  effects(effectsEnabled(reduce));
document.addEventListener("keydown", (event) => {
  if (event.altKey || event.ctrlKey || event.metaKey || !buttons.length)
    return;
  const i = buttons.indexOf(document.activeElement as HTMLButtonElement);
  if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
    event.preventDefault();
    const direction = event.key === "ArrowLeft" ? -1 : 1;
    buttons[
      i < 0 ? 0 : (buttons.length + i + direction) % buttons.length
    ].focus({ preventScroll: true });
  }
});
new ResizeObserver(resize).observe(canvas);
retry.onclick = load;
tap.src = "/pub/tap.webp";
resize();
effects(animate);
void load();
