import type { Profile } from "./profiles.js";
import { clamp, smooth, glideStart, swell, surfaceDepth, stopTime, surface, type Surface } from "./motion.js";

export function createDrawing(ctx: CanvasRenderingContext2D) {
  type Paint = string | CanvasGradient;
  function ellipse(x: number, y: number, rx: number, ry: number, fill: Paint) {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fillStyle = fill;
    ctx.fill();
  }
  function gradient(
    x: number,
    y: number,
    x2: number,
    y2: number,
    colors: string[],
  ) {
    const g = ctx.createLinearGradient(x, y, x2, y2);
    colors.forEach((s, i) => g.addColorStop(i / (colors.length - 1), s));
    return g;
  }
  function stroke(path: Path2D, color: Paint, width: number) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke(path);
  }
  const glass = new Path2D(
    "M-64 -174 Q-63 -185 0 -185 Q63 -185 64 -174 L61 -11 C60 5 -60 5 -61 -11Z",
  );
  const inside = new Path2D("M-58 -174H58L55 -25C54 -12 -54 -12 -55 -25Z");
  const handle = new Path2D(
    "M59 -144 C110 -158 115 -142 108 -99 S91 -38 58 -42",
  );
  const gloss = new Path2D(
    "M-56 -164 L-53 -38 M-48 -161 L-47 -96 M53 -162 L51 -45",
  );
  const flecks = Array.from({ length: 145 }, (_, i) => ({
    x: (i * 0.75487766) % 1,
    y: (i * 0.618) % 1,
    r: 0.4 + ((i * 3.23) % 1.75),
  }));

  function head(s: Surface, t: number, profile: Profile) {
    if (s.foam <= 0) return;
    ctx.save();
    const rise = smooth((-s.y + s.foam - 158) / 28);
    // Внутри стекла шапка за ободком. По мере наполнения выступает над ним.
    if (rise === 0) ctx.clip(inside);
    ctx.globalAlpha = smooth(s.foam / 11);
    const r = 56 + rise * 6;
    const top = (x: number) => s.crest(x);
    const bottom = (x: number) => s.beer(x) + 2;
    const cap = new Path2D();
    for (let i = 0; i <= 64; i++) {
      const x = r * (i / 32 - 1);
      cap.lineTo(x, top(x));
    }
    for (let i = 64; i >= 0; i--) {
      const x = r * (i / 32 - 1);
      cap.lineTo(x, bottom(x));
    }
    cap.closePath();
    const shadow = profile.style === "Стаут" ? "#b47039" : "#e4ae61";
    const cream =
      profile.style === "Крик"
        ? "#ffe4da"
        : profile.style === "Стаут"
          ? "#ffe0ae"
          : "#fff3d4";
    const topY = s.y - s.foam;
    const tint = gradient(0, topY - 6, 0, s.y + 8, [
      "#fffef7",
      cream,
      cream,
      shadow,
    ]);
    ctx.fillStyle = tint;
    ctx.fill(cap);
    // Пузырьки разного радиуса образуют подвижный край.
    for (let i = 0; i < 32; i++) {
      const x = (i / 31 - 0.5) * (2 * r - 10);
      const radius =
        (4.7 +
          2.4 * Math.cos(i * 3.4 + t * 2.7) +
          1.45 * Math.sin(i * 1.6 + t * 3.2)) *
        clamp(s.foam / 10);
      const y = top(x) + 0.4;
      ellipse(x, y, radius + 1, radius, tint);
      ellipse(
        x - 1,
        y - radius * 0.47,
        radius * 0.48,
        radius * 0.26,
        "#ffffff9c",
      );
    }
    ctx.clip(cap);
    ctx.fillStyle = gradient(-r, 0, r, 0, [
      "#a457205a",
      "#fffadb22",
      "#ffffff37",
      "#ffeacd12",
      "#ae501b40",
    ]);
    ctx.fill(cap);
    for (const f of flecks) {
      const x = (f.x - 0.5) * 2 * r;
      const y = top(x) + (bottom(x) - top(x)) * f.y;
      const size = f.r * (0.68 + 0.21 * Math.sin(t * 5 + f.y * 48));
      ellipse(x, y, size, size, f.y > 0.56 ? "#b5743348" : "#dfad6444");
      ellipse(x - 0.23, y - 0.42, size * 0.72, size * 0.65, "#fffdf3b8");
    }
    ctx.restore();
  }

  // Крупный наплыв с наветренной стороны, затем два перелива после торможения.
  // Длина растёт только вниз. След истончается и высыхает сверху.
  const runs = [
    {
      x: 49,
      at: glideStart + 0.22,
      span: 2.9,
      length: 74,
      width: 5.1,
      lean: -3,
    },
    {
      x: -46,
      at: stopTime - 0.085,
      span: 3.74,
      length: 155,
      width: 7.6,
      lean: 4,
    },
    {
      x: -29,
      at: stopTime + 0.02,
      span: 2.1,
      length: 51,
      width: 3.8,
      lean: -2,
    },
    {
      x: 16,
      at: stopTime + 0.235,
      span: 3.6,
      length: 101,
      width: 5.2,
      lean: -4,
    },
  ];
  function overflow(t: number, s: Surface) {
    for (const run of runs) {
      const age = t - run.at;
      if (age <= 0) continue;
      const progress = clamp(age / run.span);
      const visibility = 1 - smooth((age - run.span - 0.44) / 2.45);
      if (!visibility) continue;
      const root = -167 + 5 * surfaceDepth(run.x);
      const wet = smooth(age / 0.23);
      const length =
        run.length *
        (0.16 * (1 - Math.exp(-progress * 14)) +
          0.56 * progress +
          0.28 * progress ** 2);
      const width = run.width * wet;
      const drying = smooth((age - run.span - 0.2) / 2.2);
      const start =
        Math.min(s.beer(run.x) - 4, root - 4) + length * 0.54 * drying;
      const end = root + length;
      const mid = (f: number) =>
        run.x +
        run.lean * f +
        1.15 * Math.sin(6 * f + run.x) * Math.sin(Math.PI * f);
      const radius = (f: number) =>
        width *
        (0.43 +
          0.75 * Math.exp(-f * 10) +
          0.47 * smooth((f - 0.8) / 0.2) +
          0.094 * Math.sin(f * 13 + 2 * t));
      const trail = new Path2D();
      for (let i = 0; i <= 32; i++) {
        const f = i / 32;
        trail.lineTo(mid(f) - radius(f), start + (end - start) * f);
      }
      const tip = mid(1),
        bulb = radius(1);
      trail.bezierCurveTo(
        tip - bulb,
        end + 1.68 * bulb,
        tip + bulb,
        end + 1.68 * bulb,
        tip + bulb,
        end,
      );
      for (let i = 32; i >= 0; i--) {
        const f = i / 32;
        trail.lineTo(mid(f) + radius(f), start + (end - start) * f);
      }
      trail.quadraticCurveTo(mid(0), start - 3, mid(0) - radius(0), start);
      trail.closePath();
      ctx.save();
      ctx.globalAlpha = visibility * wet;
      ctx.fillStyle = gradient(0, start, 0, end + bulb, [
        "#fff2d6",
        "#fff7d9",
        "#fff0c1",
        "#e4b46e",
      ]);
      ctx.fill(trail);
      ctx.clip(trail);
      ctx.fillStyle = gradient(0, root, 0, end + bulb, [
        "#d787341a",
        "#fff7e200",
        "#ffffff14",
      ]);
      ctx.fill(trail);
      ellipse(tip - bulb * 0.24, end, bulb * 0.45, bulb * 0.62, "#fffce7c9");
      for (let i = 0; i < 32; i++) {
        const f = (i * 0.618) % 1;
        ellipse(
          mid(f) + Math.sin(58 * i) * radius(f) * 0.84,
          start + (end - start) * f,
          0.36 + (i % 4) * 0.21,
          0.65,
          i % 2 ? "#fffef5db" : "#c88a4266",
        );
      }
      ctx.restore();
    }
  }

  function spill(t: number) {
    // Последняя капля отделяется от стекла и растекается по дереву.
    const fall = t - (stopTime + 3.68);
    if (fall < 0 || fall > 3.18) return;
    ctx.save();
    ctx.globalAlpha *= 1 - smooth((fall - 0.6) / 2.58);
    if (fall < 0.11) {
      ellipse(-42, 1 + fall * fall * 880, 3.8, 4, "#fff2c8");
    } else {
      const k = smooth((fall - 0.11) / 0.46);
      ellipse(-42, 12, 5 + 12 * k, 2.4 + 1.4 * k, "#d28b44");
      ellipse(-42, 11, 4 + 12 * k, 2 + 1.4 * k, "#fff2cc");
      ellipse(-46, 10, 3 + 3 * k, 1.3, "#fffefa");
    }
    ctx.restore();
  }

  function mug(p: Profile, level: number, s: Surface, t: number) {
    ctx.save();
    ctx.lineCap = "round";
    // Мягкая тень и отражённый янтарный свет на стойке.
    for (let i = 0; i < 8; i++)
      ellipse(4, 1, 65 + i * 4, 7 + i * 1.6, "#0804012c");
    if (level > 0) {
      ctx.save();
      ctx.globalAlpha = level * 0.42;
      const reflection = gradient(0, 0, 0, 42, [
        p.light,
        p.light + "66",
        p.light + "00",
      ]);
      for (let i = 0; i < 18; i++)
        ellipse(
          Math.sin(i * 17) * 3,
          5 + i * 2,
          53 - i * 0.77 + 6 * Math.cos(i * 13),
          1.25,
          reflection,
        );
      ctx.restore();
    }

    const metal = gradient(58, 0, 119, 0, [
      "#efb568",
      "#55341baa",
      "#ffe2a6",
      "#875d39ab",
      "#fff8da",
      "#7b4215",
    ]);
    stroke(handle, "#331d11", 24);
    stroke(handle, metal, 21);
    stroke(handle, "#270e0488", 12);
    stroke(handle, "#fff6d87a", 5);
    stroke(
      new Path2D("M71 -153 Q117 -164 117 -132M108 -64Q96 -31 65 -34"),
      "#ffeec6",
      2,
    );
    ctx.fillStyle = gradient(-64, 0, 64, 0, [
      "#fff5b673",
      "#70361277",
      "#ffdca036",
      "#ae946518",
      "#ffe3ac38",
      "#57311487",
      "#ffda8f94",
    ]);
    ctx.fill(glass);
    stroke(glass, "#fff1c8b0", 2.4);
    ellipse(
      0,
      -9,
      60,
      10,
      gradient(-61, 0, 61, 0, [
        "#fcda9a",
        "#522910",
        "#f4b65f",
        "#ffefca",
        "#5a2c0f",
        "#fce2ac",
      ]),
    );
    ellipse(0, -11, 53, 6, "#2b100ba6");
    if (level > 0) {
      ctx.save();
      ctx.clip(inside);
      const body = new Path2D();
      body.moveTo(-60, 0);
      for (let x = -60; x <= 60; x += 2) body.lineTo(x, s.beer(x) - 1);
      body.lineTo(60, 0);
      body.closePath();
      ctx.fillStyle = gradient(0, s.y, 0, -12, [
        p.dark,
        p.light,
        p.light,
        p.dark,
      ]);
      ctx.fill(body);
      ctx.fillStyle = gradient(-58, 0, 58, 0, [
        "#290500ba",
        "#fff76829",
        "#ffffff00",
        "#3c070045",
        "#fcd37033",
        "#400b00a0",
      ]);
      ctx.fill(body);
      // Видимая поверхность жидкости имеет глубину даже после оседания пены.
      const surfaceLayer = new Path2D();
      for (let x = -58; x <= 58; x += 2)
        surfaceLayer.lineTo(x, s.beer(x) - 13 * surfaceDepth(x));
      for (let x = 58; x >= -58; x -= 2) surfaceLayer.lineTo(x, s.beer(x));
      ctx.fillStyle = gradient(0, s.y - 9, 0, s.y + 8, [
        p.light,
        p.dark,
        p.light,
      ]);
      ctx.fill(surfaceLayer);
      stroke(surfaceLayer, "#ffe7a28c", 1);
      ctx.clip(body);
      for (const f of flecks) {
        const rise = (f.y * 158 + t * (16 + 14 * f.r)) % 158;
        const x =
          (f.x - 0.5) * 103 +
          2.6 * Math.sin(f.y * 60 + t * 2.7) +
          (rise / 145) * swell(t) * 0.28;
        const y = -18 - rise;
        if (y < s.y - 16) continue;
        const r = f.r * (0.4 + rise / 450);
        ellipse(x, y, r, r * 1.12, "#fff5c88a");
        if (r > 0.8) ellipse(x - 0.2, y - 0.5, r * 0.44, r * 0.38, "#fffddbf0");
      }
      ctx.restore();
    }

    // Вертикальные грани, блики от свечей и толстый стеклянный ободок.
    for (let i = -2; i <= 2; i++) {
      const x = i * 23;
      ctx.fillStyle = gradient(x - 10, 0, x + 10, 0, [
        "#1f0b0563",
        "#fff0bc60",
        "#fff6d909",
        "#35150024",
      ]);
      ctx.beginPath();
      ctx.roundRect(x - 10, -147, 20, 119, 9);
      ctx.fill();
    }
    stroke(gloss, "#ffdf9190", 5);
    stroke(gloss, "#fffbe6ec", 1.9);
    ellipse(0, -174, 64, 10, "#f7d29130");
    ctx.lineWidth = 3;
    ctx.strokeStyle = gradient(-65, 0, 65, 0, [
      "#fff8cd",
      "#da9951",
      "#ffffff",
      "#9d6a32",
      "#ffffea",
    ]);
    ctx.stroke();

    if (level > 0) {
      // Холодное стекло: мелкие бусинки конденсата преломляют свет.
      ctx.save();
      ctx.globalAlpha = smooth(level) * 0.83;
      for (let i = 0; i < 42; i++) {
        const f = flecks[i];
        const x = (f.x - 0.5) * 111;
        const y = -135 + f.y * 102;
        const r = 0.32 + f.r * f.r * 0.38;
        ellipse(x, y, r, r * 1.21, "#48260b50");
        ellipse(x - 0.13 * r, y + 0.48 * r, r * 0.71, r * 0.46, "#ffe7a792");
        ellipse(x - 0.3 * r, y - 0.5 * r, r * 0.32, r * 0.32, "#fffde8");
      }
      ctx.restore();
      head(s, t, p);
      overflow(t, s);
    }
    ctx.restore();
  }

  // Носик на высоте 510 пикселей от верха изображения крана.
  const spout = (1.04 - 510 / 1236) * 416;
  function stream(distance: number, t: number, p: Profile) {
    // Расстояние от носика до поверхности меняется по мере наполнения.
    const tip = Math.min(distance, 3700 * Math.max(0, t - 0.77) ** 2);
    const tail = Math.min(distance, 3700 * Math.max(0, t - 2.52) ** 2);
    if (tip <= tail) return;
    ctx.save();
    ctx.translate(0, -spout);
    const width = (y: number) =>
      (8.4 / Math.pow(1 + y / 65, 0.27)) *
      (0.25 + 0.75 * smooth((t - 0.77 - Math.sqrt(y / 3700)) / 0.075)) *
      (1 - 0.7 * smooth((t - 2.44 - Math.sqrt(y / 3700)) / 0.08));
    ctx.beginPath();
    for (let y = tail; y <= tip; y += 2)
      ctx.lineTo(-width(y) + 0.55 * Math.sin(y * 0.12 - t * 22), y);
    for (let y = tip; y >= tail; y -= 2)
      ctx.lineTo(width(y) + 0.44 * Math.sin(y * 0.14 - t * 25), y);
    ctx.fillStyle = gradient(-8, 0, 8, 0, [
      p.dark,
      p.light,
      "#fff4b6",
      p.light,
      p.dark,
    ]);
    ctx.fill();
    // Слабые блики ускоряются вместе со струёй.
    for (let i = 0; i < 8; i++) {
      const depth = ((t * 3.1 + i * 0.123) % 1) ** 2 * 250;
      if (depth < tail + 3 || depth > tip - 5) continue;
      ellipse(-width(depth) * 0.6, depth, 0.9, 2 + depth * 0.014, "#fffad28a");
    }
    if (tip === distance) {
      for (let i = 0; i < 16; i++) {
        const f = (t * 4 + i * 0.35) % 1;
        ellipse(
          (i % 2 ? 1 : -1) * f * (16 + i),
          tip - 54 * f * (1 - f),
          1.8,
          2,
          "#fff1c8cc",
        );
      }
    }
    ctx.restore();
  }
  function paintMug(
    x: number,
    y: number,
    scale: number,
    p: Profile,
    t: number,
    pour = true,
  ) {
    const level = clamp((t - 1.025) / 1.62);
    const s = surface(t, level);
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    if (pour && t > 0.77 && t < 2.8) stream(spout + s.crest(0) + 4, t, p);
    mug(p, level, s, t);
    if (pour) spill(t);
    ctx.restore();
  }

  return { ellipse, paintMug, spill };
}
