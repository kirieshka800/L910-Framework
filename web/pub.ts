(() => {
  type Drink = import("../src/types").Item;
  const get = <T extends HTMLElement = HTMLElement>(q: string) =>
    document.querySelector<T>(q)!;
  const canvas = get<HTMLCanvasElement>("canvas");
  const ctx = canvas.getContext("2d")!;
  const tap = new Image();
  const note = get("#note"),
    menu = get("#beers"),
    status = get("#status");
  const fx = get("#fx"),
    retry = get("#retry");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  // Карточки привязаны к стилю, чтобы название и объём можно было менять в панели.
  const styles = [
    {
      style: "Лагер",
      light: "#ffcf27",
      dark: "#bc4700",
      text: "Сначала хрустит хлебная корочка. Следом идут луговые травы и лёгкая горчинка.",
    },
    {
      style: "Вайсбир",
      light: "#ffe675",
      dark: "#d38016",
      text: "Мягкая пшеница и банан. В послевкусии — гвоздика и лимонная цедра.",
    },
    {
      style: "Красный эль",
      light: "#f66a1e",
      dark: "#740c05",
      text: "Ириска и жареный орех сменяются пряной горечью.",
    },
    {
      style: "IPA",
      light: "#ffa70d",
      dark: "#9b3301",
      text: "Яркий аромат хвои и грейпфрута. За фруктовой сладостью тянется долгая смолистая горечь.",
    },
    {
      style: "Стаут",
      light: "#542411",
      dark: "#100806",
      text: "Густой тёмный стаут с нотами эспрессо и горького шоколада. В финале — дымок жареного солода.",
    },
    {
      style: "Крик",
      light: "#f6274c",
      dark: "#660422",
      text: "Кислая вишня и гранатовый сок. За терпкой ягодной кожицей угадывается миндаль.",
    },
  ];
  type Profile = (typeof styles)[number];
  const profile = (d: Drink) => styles.find((s) => d.tags.includes(s.style));
  const facts = (d: Drink) =>
    d.tags
      .filter((t) => t !== "Пиво")
      .join(" · ")
      .replace(/(\d)\.(\d+%)/, "$1,$2");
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
        const { items, total }: { items: Drink[]; total: number } =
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
      const tile = styles.indexOf(profile(drink) ?? styles[0]);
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

  // Все размеры кружки в своей системе координат. Ноль — центр донышка.
  const clamp = (x: number) => Math.min(1, Math.max(0, x));
  const smooth = (x: number) => clamp(x) ** 2 * (3 - 2 * clamp(x));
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

  // Плавный разгон, скольжение, торможение. Интеграл скорости даёт путь.
  const glideStart = 2.82,
    travel = 1.04,
    brake = 0.2,
    push = 0.31;
  const stopTime = glideStart + travel;
  const coast = travel - (push + brake) / 2;
  const ramp = (t: number, d: number) =>
    (t - (d * Math.sin((Math.PI * t) / d)) / Math.PI) / 2;
  function glide(time: number) {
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
  const swell = oscillator(175, 4.1, 232),
    ripple = oscillator(505, 5.6, 109);
  const surfaceDepth = (x: number) => Math.sqrt(Math.max(0, 1 - (x / 58) ** 2));
  function surface(t: number, level: number) {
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
  type Surface = ReturnType<typeof surface>;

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

  let selected: Drink | undefined,
    started = 0,
    frame = 0,
    shown = false;
  let animate = !reduce.matches && localStorage.getItem("effects") !== "off";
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
    localStorage.setItem("effects", animate ? "off" : "on");
    effects(!animate);
  };
  reduce.onchange = () =>
    effects(!reduce.matches && localStorage.getItem("effects") !== "off");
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
})();
