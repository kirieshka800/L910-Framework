(() => {
  const doors = Array.from(
    document.querySelectorAll<HTMLAnchorElement>(".portal"),
  );
  const canvas = document.querySelector("canvas")!;
  const ctx = canvas.getContext("2d")!;
  const toggle = document.querySelector<HTMLButtonElement>("#fx")!;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  let enabled = !reduce.matches && localStorage.getItem("effects") !== "off";
  let active = 2,
    frame = 0,
    last = 0;
  type Spark = {
    x: number;
    y: number;
    vx: number;
    vy: number;
    life: number;
    max: number;
    color: string;
    radius: number;
  };
  let sparks: Spark[] = [];
  function add(x: number, y: number, color: string, burst: boolean) {
    const max = burst ? 0.4 + Math.random() * 0.8 : 3 + Math.random() * 5;
    sparks.push({
      x,
      y,
      vx: (Math.random() - 0.5) * (burst ? 160 : 26),
      vy: -(burst ? 55 + Math.random() * 160 : 12 + Math.random() * 42),
      life: max,
      max,
      color,
      radius: 0.5 + Math.random() * 1.25,
    });
  }
  function resize() {
    canvas.width = innerWidth;
    canvas.height = innerHeight;
    sparks = [];
    if (enabled)
      for (let i = 0; i < innerWidth / 13; i++)
        add(
          Math.random() * innerWidth,
          Math.random() * innerHeight,
          "#ffa452",
          false,
        );
  }
  function draw(now: number) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (
      sparks.length < innerWidth / 9 &&
      Math.random() < (dt * innerWidth) / 44
    )
      add(
        Math.random() * innerWidth,
        innerHeight * Math.random() + 70,
        "#ff9345",
        false,
      );
    for (const s of sparks) {
      s.life -= dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      ctx.globalAlpha = Math.max(0, Math.sin((Math.PI * s.life) / s.max)) * 0.9;
      ctx.shadowColor = ctx.fillStyle = s.color;
      ctx.shadowBlur = 6;
      ctx.fillRect(s.x, s.y, s.radius, s.radius * 1.7);
    }
    sparks = sparks.filter((s) => s.life > 0);
    frame = requestAnimationFrame(draw);
  }
  function effects() {
    cancelAnimationFrame(frame);
    toggle.setAttribute("aria-pressed", String(enabled));
    document.body.classList.toggle("still", !enabled);
    resize();
    if (enabled) frame = requestAnimationFrame(draw);
  }
  function select(index: number) {
    if (index === active) return;
    doors[active].classList.remove("lit");
    active = index;
    const target = doors[index];
    target.classList.add("lit");
    if (!enabled) return;
    const r = target.getBoundingClientRect(),
      color = target.style.getPropertyValue("--hue");
    for (let i = 0; i < 52; i++)
      add(
        r.left + r.width * (i % 2 ? 0.05 : 0.95),
        r.top + r.height * (0.2 + 0.65 * Math.random()),
        color,
        true,
      );
  }
  doors.forEach((door, i) => {
    door.onpointerenter = () => select(i);
    door.onfocus = () => select(i);
  });
  document.addEventListener("keydown", (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey || e.target === toggle) return;
    if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
      e.preventDefault();
      doors[
        (active + (e.key === "ArrowRight" ? 1 : -1) + doors.length) %
          doors.length
      ].focus();
    } else if (e.key === "Enter" && e.target === document.body)
      doors[active].click();
  });
  toggle.onclick = () => {
    enabled = !enabled;
    localStorage.setItem("effects", enabled ? "on" : "off");
    effects();
  };
  addEventListener("resize", resize);
  reduce.onchange = () => {
    enabled = !reduce.matches && localStorage.getItem("effects") !== "off";
    effects();
  };
  effects();
})();
