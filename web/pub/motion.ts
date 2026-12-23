// Все размеры кружки в своей системе координат. Ноль — центр донышка.
export const clamp = (x: number) => Math.min(1, Math.max(0, x));
export const smooth = (x: number) => clamp(x) ** 2 * (3 - 2 * clamp(x));
// Плавный разгон, скольжение, торможение. Интеграл скорости даёт путь.
export const glideStart = 2.82;
const travel = 1.04,
  brake = 0.2,
  push = 0.31;
export const stopTime = glideStart + travel;
const coast = travel - (push + brake) / 2;
const ramp = (t: number, d: number) =>
  (t - (d * Math.sin((Math.PI * t) / d)) / Math.PI) / 2;
export function glide(time: number) {
  const t = clamp(time / travel) * travel;
  if (t < push) return ramp(t, push) / coast;
  if (t > travel - brake) return 1 - ramp(travel - t, brake) / coast;
  return (t - push / 2) / coast;
}

// Две затухающие моды поверхности. Фиксированный шаг сохраняет
// одинаковую фазу при разной частоте кадров и после сворачивания окна.
const hz = 240;
function oscillator(stiffness: number, drag: number, gain: number) {
  const table = new Float32Array(hz * 5 + 1);
  let offset = 0,
    speed = 0;
  for (let i = 1; i < table.length; i++) {
    const t = (i - 0.5) / hz;
    const acceleration =
      t < push
        ? -Math.sin((Math.PI * t) / push) / push
        : t > travel - brake && t < travel
          ? Math.sin((Math.PI * (travel - t)) / brake) / brake
          : 0;
    const force = ((acceleration * Math.PI) / 2) * gain;
    speed += (force - stiffness * offset - drag * speed) / hz;
    offset += speed / hz;
    table[i] = offset;
  }
  return (t: number) => {
    const index = (t - glideStart) * hz;
    if (index <= 0 || index >= table.length - 1) return 0;
    const i = Math.floor(index);
    return table[i] + (table[i + 1] - table[i]) * (index - i);
  };
}
export const swell = oscillator(175, 4.1, 232);
const ripple = oscillator(505, 5.6, 109);
export const surfaceDepth = (x: number) => Math.sqrt(Math.max(0, 1 - (x / 58) ** 2));
export function surface(t: number, level: number) {
  const a = swell(t),
    b = ripple(t),
    h = swell(t - 0.034);
  const churn = smooth(level * 6) * (1 - smooth((t - 2.53) / 0.48));
  const y = -17 - 139 * level;
  const foam =
    smooth(level * 7) *
    (11 + 24 * smooth((level - 0.58) / 0.42)) *
    (1 - smooth((t - 4.1) / 5.65));
  // Место падения струи, бегущая рябь и отражённая волна у стенки.
  function wave(x: number) {
    return (
      a * Math.sin(x * 0.027) +
      b * Math.sin(x * 0.081) +
      churn *
        (1.9 * Math.sin(Math.abs(x) * 0.2 - 22 * t) +
          4.2 * Math.exp((-x * x) / 110)) -
      ((a * a) / 105) * Math.cos(x * 0.054 + Math.PI)
    );
  }
  const beer = (x: number) => y + wave(x) + 6.5 * surfaceDepth(x);
  const crest = (x: number) =>
    y -
    foam +
    (0.58 * h + 0.24 * a) * Math.sin(x * 0.027) +
    0.47 * wave(x) +
    1.4 * Math.sin(x * 0.2 + 1.4 * t) +
    1.6 * Math.cos(x * 0.13 - t) -
    4 * surfaceDepth(x);
  return { beer, crest, y, foam };
}
export type Surface = ReturnType<typeof surface>;
