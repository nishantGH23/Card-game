import { useEffect, useRef } from "react";

export function Greeting() {
  return <div className="new-year-greeting" role="img" aria-label="Happy New Year 2027">
    <svg viewBox="0 0 384 67" aria-hidden="true">
      <defs>
        <linearGradient id="greeting-ink" x2="0" y2="1">
          <stop stopColor="#ffcc69"/><stop offset=".39" stopColor="#fff8d8"/>
          <stop offset=".7" stopColor="#ffda88"/><stop offset="1" stopColor="#ff9b2c"/>
        </linearGradient>
      </defs>
      <g stroke="url(#greeting-ink)" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round" fill="none">
        <path d="M8 27C-4 15 39 4 34 13L14 48M9 39Q19 35 53 29
          M35 46C43 21 64 -2 62 10C61 19 25 63 57 37
          M70 29C60 19 44 55 61 44L74 27Q60 57 81 37
          M85 26L69 61M82 35C105 8 102 49 80 45Q93 48 109 31
          M111 26L95 61M108 35C131 8 128 49 106 45Q121 48 135 28
          M135 28Q119 65 147 30C136 63 120 70 124 56Q127 50 156 37"/>
        <path transform="translate(10)" d="M160 46C170 24 174 6 184 9Q181 28 185 47C193 20 204 3 217 6
          M203 40Q229 26 216 26C204 25 191 63 228 36
          M231 26C215 60 239 43 244 27C232 64 263 33 256 24Q249 38 267 32"/>
        <path transform="translate(24)" d="M280 10C269 31 273 49 303 9C290 35 276 64 257 56Q242 47 290 40
          M291 40C324 23 301 19 293 34Q281 57 312 36
          M326 29C317 18 300 55 317 44L330 27Q316 57 338 36
          M339 27L332 46Q348 21 354 27L352 33"/>
      </g>
    </svg>
    <div aria-hidden="true"><i/>2027<i/></div>
  </div>;
}

const palette = ["#ffba47", "#ff7561", "#ffcd70", "#8abfff"];
const tau = Math.PI * 2;

function shell(x: number, y: number, radius: number, start: number, color: string) {
  const count = Math.round(Math.min(84, 32 + radius * .38));
  const sparks = Array.from({ length: count }, (_, i) => {
    const angle = tau * (i + Math.random() * .7) / count;
    const speed = radius * (.78 + Math.random() * .25) * (i % 3 ? 1 : .63);
    return { dx: Math.cos(angle) * speed, dy: Math.sin(angle) * speed, life: 1.25 + Math.random() * .94 };
  });
  return { x, y, radius, start, color, sparks };
}

type Shell = ReturnType<typeof shell>;

function glow(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number, tint: string) {
  const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius);
  gradient.addColorStop(0, "#fffbd2");
  gradient.addColorStop(.16, tint + "aa");
  gradient.addColorStop(1, tint + "00");
  ctx.fillStyle = gradient;
  ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
}

function drawShell(ctx: CanvasRenderingContext2D, burst: Shell, age: number) {
  const { x, y, radius, color, sparks } = burst;
  ctx.strokeStyle = color;
  ctx.globalAlpha = 1;
  if (age < 0) {
    const top = y + radius * (age * age * 3 - age);
    ctx.beginPath();
    ctx.moveTo(x, top);
    ctx.lineTo(x - 1, top + radius * .22);
    ctx.lineWidth = 1.2;
    ctx.stroke();
    glow(ctx, x, top, 9, color);
    return;
  }

  if (age < .5) {
    ctx.globalAlpha = 1 - age * 2;
    glow(ctx, x, y, radius * (.24 + age), color);
  }
  // Exponential drag slows the star trails while gravity pulls them into arcs.
  const range = 1 - Math.exp(-2.5 * age);
  const tail = Math.max(age - .14, 0);
  const trailRange = 1 - Math.exp(-2.5 * tail);
  const fall = radius * .17 * age * age;
  const trailFall = radius * .17 * tail * tail;
  ctx.fillStyle = "#fff6cd";
  ctx.lineWidth = Math.min(1.8, .65 + radius / 170);
  for (const star of sparks) {
    if (age > star.life) continue;
    const px = x + star.dx * range, py = y + star.dy * range + fall;
    const fade = Math.min(1, (star.life - age) * 1.4);
    ctx.globalAlpha = fade * .78;
    ctx.beginPath();
    ctx.moveTo(x + star.dx * trailRange, y + star.dy * trailRange + trailFall);
    ctx.lineTo(px, py);
    ctx.stroke();
    ctx.globalAlpha = fade;
    const size = 1.2 + Math.sin(star.dx + age * 14) * .9;
    ctx.fillRect(px - size / 2, py - size / 2, size, size);
  }
}

export function FestivalSky() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!;
    const screen = canvas.parentElement!;
    const context = canvas.getContext("2d");
    if (!context) return;
    const ctx = context;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const particles = Array.from({ length: 70 }, () => ({
      x: Math.random(), y: Math.random(), depth: Math.random(), phase: Math.random() * tau,
    }));
    const desktop = [[.51, .18], [.13, .14], [.38, .12], [.6, .09], [.045, .4]];
    const portrait = [[.29, .11], [.11, .21], [.82, .09], [.54, .055]];
    let w = 0, h = 0, frame = 0, last = 0, next = 0, index = 0;
    let shells: Shell[] = [];

    function launch(x: number, y: number, start: number) {
      if (shells.length >= 6) shells.shift();
      const radius = Math.min(w * .2, h * .17) * (.68 + Math.random() * .45);
      shells.push(shell(x, y, radius, start, palette[index++ % palette.length]));
    }

    function tick(now: number) {
      frame = requestAnimationFrame(tick);
      if (now - last < 32) return;
      last = now;
      const seconds = now / 1000;
      if (seconds >= next) {
        const sky = w / h <= 1.2 ? portrait : desktop;
        const [x, y] = sky[index % sky.length];
        launch(x * w, y * h, seconds + .48);
        next = seconds + 1.3 + Math.random() * .9;
      }
      ctx.clearRect(0, 0, w, h);
      shells = shells.filter(b => seconds - b.start < 2.2);
      for (const burst of shells) drawShell(ctx, burst, seconds - burst.start);

      for (const p of particles) {
        const px = p.x * w + Math.sin(seconds + p.phase) * 18;
        const py = h - ((p.y * h + seconds * (14 + p.depth * 35)) % h);
        ctx.globalAlpha = (.5 + .45 * Math.sin(p.phase + seconds * 2.5)) * Math.min(1, py / 30, (h - py) / 30);
        ctx.fillStyle = p.depth > .75 ? "#ff9f41" : "#ffe1a2";
        ctx.fillRect(px, py, 1 + p.depth * 1.6, 1 + p.depth * 3);
      }
    }

    function reset() {
      cancelAnimationFrame(frame);
      w = screen.clientWidth;
      h = screen.clientHeight;
      const scale = Math.min(devicePixelRatio, 2, Math.sqrt(2200000 / Math.max(1, w * h)));
      canvas.width = Math.round(w * scale);
      canvas.height = Math.round(h * scale);
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      ctx.globalCompositeOperation = "lighter";
      shells = [];
      next = 0;
      if (!reduced.matches && !document.hidden) frame = requestAnimationFrame(tick);
    }
    function tap(e: MouseEvent) {
      if (reduced.matches || (e.target as Element).closest("a,button,dialog")) return;
      const rect = canvas.getBoundingClientRect();
      launch(e.clientX - rect.left, e.clientY - rect.top, performance.now() / 1000);
    }
    const observer = new ResizeObserver(reset);
    observer.observe(screen);
    screen.addEventListener("click", tap);
    document.addEventListener("visibilitychange", reset);
    reduced.addEventListener("change", reset);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      screen.removeEventListener("click", tap);
      document.removeEventListener("visibilitychange", reset);
      reduced.removeEventListener("change", reset);
    };
  }, []);
  return <canvas ref={ref} className="festival-sky" aria-hidden="true"/>;
}
