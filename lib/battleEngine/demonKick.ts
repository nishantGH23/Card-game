type Pen = CanvasRenderingContext2D;
const flight = 660, burst = 440;
const clamp = (x: number) => Math.max(0, Math.min(1, x));
const ink = "#231325";

function smooth(x: number) {
  const t = clamp(x);
  return t * t * (3 - 2 * t);
}

function shape(c: Pen, path: string, fill: string | CanvasGradient, edge = ink, width = 2) {
  const p = new Path2D(path);
  c.fillStyle = fill;
  c.fill(p);
  if (width) {
    c.strokeStyle = edge;
    c.lineWidth = width;
    c.stroke(p);
  }
}

// The local origin is the front of the sole, so its edge lands on the
// target centre on the same frame as the battle log's damage cue.
function sandal(c: Pen) {
  const silk = c.createLinearGradient(0, -16, 0, 36);
  silk.addColorStop(0, "#963260");
  silk.addColorStop(.35, "#41203e");
  silk.addColorStop(1, "#1a1021");

  // A continuous rim separates the boot from bright and dark portraits.
  const outline = "M-117 -12 L-57 -10 Q-43 -15 -41 -38 Q-42 -64 -24 -68 Q-13 -70 -9 -65 Q0 -66 0 -54 L0 31 Q0 41 -14 41 L-35 37 Q-49 30 -111 36Z";
  shape(c, outline, ink, "#ff367b", 10);
  shape(c, outline, ink, "#fff1da", 4);
  shape(c, "M-68 -8 Q-37 -8 -39 -43 Q-40 -65 -23 -65 Q-4 -63 -11 -30 L-11 32 Q-28 41 -48 27 L-67 27Z", "#fff4e5");
  shape(c, "M-59 12 Q-25 32 -12 -30 L-12 31 Q-26 39 -48 27 L-59 26Z", "#d69ab3", ink, 0);
  shape(c, "M-53 -10 Q-27 -20 -16 -48 L-9 -40 Q-20 -17 -43 -8Z", "#ff265f", ink, 3);
  shape(c, "M-13 -63 Q-2 -66 -2 -52 L-2 33 Q-2 41 -14 37Z", "#ffcc86", ink, 3);
  shape(c, "M-10 -48 L-6 -52 L-6 30 L-10 32Z", "#ab4a45", ink, 0);
  shape(c, "M-114 -10 L-54 -9 Q-62 11 -53 29 L-110 34Z", silk);
  for (const x of [-104, -84, -64]) {
    c.save();
    c.translate(x, 0);
    shape(c, "M-6 -10 L3 -10 Q-4 8 5 30 L-4 32 Q-12 11 -6 -10Z", "#fa426e");
    shape(c, "M-5 -8 L2 -8 L-4 9Z", "#ffd2c7", ink, 0);
    c.restore();
  }
}

function draw(c: Pen, ms: number, distance: number, size: number, critical: boolean) {
  const unit = size / 196;
  const d = distance / unit;
  const t = clamp(1 + ms / flight);
  const travel = clamp((t - .22) / .78) ** 1.55;
  const recoil = smooth((ms - 80) / 180);
  c.save();
  c.scale(unit, unit);
  c.lineJoin = "round";
  if (c.getTransform().a < -.01) c.scale(1, -1);
  if (ms < 260) {
    const x = 52 + (d - 52) * travel - recoil * 20;
    const y = -34 * Math.sin(travel * Math.PI);
    c.save();
    c.globalAlpha = smooth(t / .19) * (1 - recoil);
    c.translate(x, y);
    c.rotate(-.43 * (1 - travel) + .19 * recoil);
    const zoom = .72 + .28 * smooth(t) - .23 * recoil;
    c.scale(zoom, zoom);
    // Tapered speed lines stop at the cuff, keeping the foot unobstructed.
    c.save();
    c.translate(-105, 10);
    c.scale(.08 + .92 * smooth(travel * 2), 1);
    const trail = c.createLinearGradient(-175, 0, 0, 0);
    trail.addColorStop(0, "#ff136100");
    trail.addColorStop(.62, "#ff126aa6");
    trail.addColorStop(1, "#ffecdd");
    shape(c, "M0 -22 Q-95 -44 -185 21 Q-81 -22 0 10Z", trail, ink, 0);
    shape(c, "M0 5 Q-72 -14 -157 41 Q-69 5 0 22Z", trail, ink, 0);
    shape(c, "M0 -32 Q-96 -48 -148 -11 Q-83 -40 0 -27Z", trail, ink, 0);
    c.restore();
    sandal(c);
    c.restore();
  }
  c.translate(d, 0);
  if (ms >= 0) {
    const t = ms / burst;
    const pulse = 1 - (1 - t) ** 3;
    const r = (critical ? 1.25 : 1) * (.8 + pulse * .4);
    c.scale(r, r);
    c.globalAlpha = (1 - t) ** 2;
    const glow = c.createRadialGradient(0, 0, 0, 0, 0, 69);
    glow.addColorStop(0, "#fffbea");
    glow.addColorStop(.28, "#ff6699b0");
    glow.addColorStop(1, "#ff145000");
    c.fillStyle = glow;
    c.fillRect(-69, -69, 138, 138);
    shape(c, "M-25 0 Q-3 -3 0 -67 Q4 -5 49 0 Q3 3 0 67 Q-3 4 -25 0", "#fffbdf", ink, 0);
    for (const angle of [-1.14, -.58, .36, 1.03]) {
      c.save();
      c.rotate(angle);
      c.translate(12 + 73 * pulse, 0);
      shape(c, "M-16 0 L0 -3 L12 0 L0 3Z", angle < 0 ? "#ff6898" : "#ffcf9b", ink, 0);
      c.restore();
    }
  }
  c.restore();
}

export const demonKick = { draw, flight, burst, recoil: 13 };
