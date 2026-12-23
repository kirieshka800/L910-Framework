import { element as el } from "../shared/dom.js";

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

export function soberUp() {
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
