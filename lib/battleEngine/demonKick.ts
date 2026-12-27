type Pen = CanvasRenderingContext2D;
const flight = 520, burst = 440;
const ink = "#231325";

function smooth(x: number) {
  const t = Math.max(0, Math.min(1, x));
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

function leg(c: Pen, snap: number, ms: number) {
  // Fade the upper leg into the source card, leaving the knee as the pivot.
  c.save();
  c.rotate(-.65 + .49 * snap);
  const fabric = c.createLinearGradient(-148, 0, 4, 0);
  fabric.addColorStop(0, "#44163100");
  fabric.addColorStop(.52, "#611b43ca");
  fabric.addColorStop(1, ink);
  shape(c, "M-148 -32 Q-65 -26 0 -18 Q25 0 0 18 L-148 32Z", fabric, ink, 0);
  shape(c, "M-125 -31 L0 -18 L-47 -19Z", "#ff87a7", ink, 0);
  c.restore();

  c.rotate(.14 + 1.36 * (1 - snap));
  if (snap > 0 && ms < 190) {
    c.save();
    c.globalAlpha *= snap * (1 - smooth(ms / 190));
    c.scale(1, snap);
    const trail = c.createLinearGradient(0, 0, 0, 141);
    trail.addColorStop(0, "#fff9df");
    trail.addColorStop(.34, "#ff669c");
    trail.addColorStop(1, "#ff145600");
    shape(c, "M126 -5 Q132 100 -39 142 Q137 117 139 -5Z", trail, ink, 0);
    c.restore();
  }

  const silk = c.createLinearGradient(0, -21, 0, 20);
  silk.addColorStop(0, "#924369");
  silk.addColorStop(.38, "#381d38");
  silk.addColorStop(1, "#150f1f");
  shape(c, "M-10 -15 Q7 -20 27 -20 C56 -22 80 -9 110 -12 L111 12 Q66 12 49 18 Q-5 28 -14 9", silk, "#ff92ad", 1.6);
  for (const x of [23, 53, 83]) {
    c.save();
    c.translate(x, 0);
    c.scale(1, 1 - (x - 23) / 165);
    shape(c, "M-8 -20 Q1 1 -4 20 L6 20 Q11 0 2 -20Z", "#e22458");
    shape(c, "M-7 -19 L2 -19 L4 -13Z", "#ffb1bc", ink, 0);
    c.restore();
  }

  // Heel leads the extension. The toes tuck back just before contact.
  c.translate(109, 0);
  c.rotate(-.14 - .36 * (1 - snap));
  shape(c, "M-9 -13 Q5 -15 4 -40 Q4 -56 16 -54 Q24 -53 22 -34 L21 6 Q20 19 -9 12Z", "#fff5e9", ink, 3);
  shape(c, "M-7 6 Q11 9 19 -13 L19 7 Q14 15 -7 11Z", "#d196ae", ink, 0);
  shape(c, "M-6 -15 L21 -43 L21 -33 L5 -14Z", "#ff315d");
  shape(c, "M18 -54 Q26 -55 26 -47 L26 9 Q26 16 17 14Z", "#ffc47d");
}

function draw(c: Pen, ms: number, distance: number, size: number, critical: boolean) {
  const unit = Math.min(size / 206, distance / 230);
  const snap = smooth((ms + 290) / 290) - smooth((ms - 65) / 280);
  c.save();
  c.scale(unit, unit);
  c.translate(distance / unit, 0);
  c.lineJoin = "round";
  if (c.getTransform().a < -.01) c.scale(1, -1);
  if (ms < 325) {
    c.save();
    c.globalAlpha = smooth((ms + flight) / 190) * (1 - smooth((ms - 95) / 230));
    c.translate(-26 - 109 * Math.cos(.14) - 65 * (1 - snap),
      -109 * Math.sin(.14) - 34 * (1 - snap));
    leg(c, snap, ms);
    c.restore();
  }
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
