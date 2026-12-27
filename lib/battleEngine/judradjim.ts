type Pen = CanvasRenderingContext2D;
const tau = Math.PI * 2;
const clamp = (v: number) => Math.min(1, Math.max(0, v));
const ease = (v: number) => 1 - (1 - clamp(v)) ** 3;
const flight = 820, burst = 630;

function halo(c: Pen, radius: number, violet = false) {
  const g = c.createRadialGradient(0, 0, 0, 0, 0, radius);
  g.addColorStop(0, "#ffffef");
  g.addColorStop(.12, violet ? "#ffdbff" : "#95fffc");
  g.addColorStop(.32, violet ? "#9353ffb0" : "#04e7ecb0");
  g.addColorStop(1, "#3238ff00");
  c.fillStyle = g;
  c.fillRect(-radius, -radius, radius * 2, radius * 2);
}

function star(c: Pen, length: number, width: number, color: string) {
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(-length, 0);
  c.quadraticCurveTo(0, -2, 0, -width);
  c.quadraticCurveTo(2, 0, length, 0);
  c.quadraticCurveTo(0, 2, 0, width);
  c.quadraticCurveTo(-2, 0, -length, 0);
  c.fill();
}

// Counter-rotating astrolabe, with gold points marking the six spell axes.
function seal(c: Pen, t: number) {
  c.save();
  c.rotate(t * 1.55);
  c.fillStyle = "#0e1444b8";
  for (const r of [87, 82, 69, 64, 39, 25]) {
    c.beginPath();
    c.arc(0, 0, r, 0, tau);
    if (r === 87) c.fill();
    c.strokeStyle = r === 82 || r === 39 ? "#ffda83" : "#91fff7";
    c.lineWidth = r === 87 ? 2 : 1;
    c.stroke();
  }
  for (let i = 0; i < 6; i++) {
    c.rotate(tau / 6);
    c.beginPath();
    c.moveTo(65, 0);
    c.lineTo(-32.5, 56.3);
    c.moveTo(42, 0);
    c.lineTo(58, -8);
    c.lineTo(76, 0);
    c.lineTo(58, 8);
    c.closePath();
    c.stroke();
    c.save();
    c.translate(87, 0);
    star(c, 19, 8, "#ffdc84");
    c.restore();
  }
  c.rotate(-t * 3.2);
  c.strokeStyle = "#fff5c0";
  c.beginPath();
  for (let i = 0; i < 36; i++) {
    c.rotate(tau / 36);
    c.moveTo(73, -3);
    c.lineTo(79, 0);
    c.lineTo(73, 3);
    if (i % 2) {
      c.moveTo(76, -4);
      c.lineTo(76, 4);
    }
  }
  c.stroke();
  c.restore();
}

// Deterministic, time-based forks. Reveal a fixed channel during travel so
// the tip reaches the target precisely on the damage frame, even at low FPS.
function lightning(c: Pen, d: number, ms: number, charge: number) {
  const phase = ms * .017;
  const path = new Path2D(), forks = new Path2D();
  const steps = 32;
  const head = clamp(1 + ms / 295) ** 1.55;
  let x = 0, y = 0;
  path.moveTo(0, 0);
  for (let i = 1; i <= steps; i++) {
    const u = Math.min(i / steps, head);
    x = u * d;
    y = Math.sin(Math.PI * u) * (30 * Math.sin(u * 11 + phase * .25)
      + 15 * Math.sin(u * 91 + phase) + 8 * Math.sin(u * 155 - phase));
    path.lineTo(x, y);
    if (i % 4 === 2 && u < head) {
      const side = i % 8 === 2 ? 1 : -1;
      forks.moveTo(x, y);
      for (let k = 1; k <= 7; k++) {
        forks.lineTo(x + k * 7 + 9 * Math.sin(i + k * 4 + phase),
          y + side * k * (6 + 3 * Math.cos(i + phase)));
      }
    }
    if (u === head) break;
  }
  c.save();
  c.globalAlpha *= charge;
  c.lineJoin = "round";
  for (const [width, color] of [[36, "#5236ff44"], [17, "#3866ff99"], [8, "#36fff9"], [3.5, "#ffffff"]] as const) {
    c.strokeStyle = color;
    c.lineWidth = width;
    c.stroke(path);
    c.lineWidth = width * .32;
    c.stroke(forks);
  }
  c.translate(x, y);
  halo(c, 56);
  star(c, 39, 58, "#fffdef");
  c.restore();
}

function draw(c: Pen, ms: number, distance: number, size: number, critical: boolean) {
  const scale = size / 200;
  const d = distance / scale;
  const t = clamp(1 + ms / flight);
  const decay = clamp(ms / burst);
  const charge = ease(t * 2.6);
  c.save();
  c.scale(scale, scale);
  c.save();
  c.globalAlpha = charge * (1 - ease(ms / 320));
  const radius = charge * (1 - .24 * ease((ms + 295) / 240));
  c.scale(radius, radius);
  halo(c, 151, true);
  seal(c, t + decay);
  c.globalCompositeOperation = "lighter";
  halo(c, 45 + 34 * t);
  star(c, 30 + 65 * t, 40, "#fffacc");
  for (let i = 0; i < 24; i++) {
    c.rotate(2.4);
    c.save();
    c.translate(24 + 110 * ((i * .37 + 2 - t * 1.7) % 1), 0);
    star(c, 9, 3, i % 2 ? "#8dfffa" : "#ffcf77");
    c.restore();
  }
  c.restore();
  c.globalCompositeOperation = "lighter";
  if (ms > -295 && ms < 210) lightning(c, d, ms, 1 - smoothFade(ms));
  if (ms >= 0) {
    c.translate(d, 0);
    if (critical) c.scale(1.22, 1.22);
    const wave = ease(decay);
    c.globalAlpha = (1 - decay) ** 2;
    halo(c, 112 + 66 * wave, true);
    star(c, 80, 163, "#fff8d0");
    c.save();
    c.scale(.48, 1);
    c.lineWidth = 6 * (1 - decay);
    c.strokeStyle = "#78fff5";
    c.beginPath();
    c.arc(0, 0, 20 + 145 * wave, 0, tau);
    c.stroke();
    c.restore();
    for (let i = 0; i < 32; i++) {
      c.rotate(2.4);
      c.save();
      c.translate((37 + 128 * Math.sin(i * 13) ** 2) * wave, 0);
      c.globalAlpha = 1 - decay;
      star(c, 4 + 37 * (1 - wave), 3 + 4 * (i % 3), i % 3 ? "#ffc658" : "#86fffa");
      if (i % 4 === 0) {
        c.strokeStyle = "#97bcff";
        c.lineWidth = 2 * (1 - decay);
        c.beginPath();
        c.moveTo(0, 0);
        for (let j = 1; j <= 6; j++) c.lineTo(j * 9, 10 * Math.sin(i + j * 4 + ms * .04));
        c.stroke();
      }
      c.restore();
    }
  }
  c.restore();
}

function smoothFade(ms: number) {
  const t = clamp(ms / 210);
  return t * t * (3 - 2 * t);
}

export const judradjim = { draw, flight, burst, recoil: 15 };
