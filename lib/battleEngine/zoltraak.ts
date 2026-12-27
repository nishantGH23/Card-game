type Pen = CanvasRenderingContext2D;
const tau = 2 * Math.PI;
const flight = 940;
const burst = 720;
const clamp = (x: number) => Math.max(0, Math.min(1, x));
const ease = (x: number) => 1 - (1 - clamp(x)) ** 3;

function light(c: Pen, x: number, radius: number) {
  const g = c.createRadialGradient(x, 0, 0, x, 0, radius);
  g.addColorStop(0, "#ffffff");
  g.addColorStop(.15, "#fff5a8");
  g.addColorStop(.38, "#78ffceab");
  g.addColorStop(1, "#08bcad00");
  c.fillStyle = g;
  c.fillRect(x - radius, -radius, radius * 2, radius * 2);
}

function ring(c: Pen, radius: number, width: number, color: string) {
  c.strokeStyle = color;
  c.lineWidth = width;
  c.beginPath();
  c.arc(0, 0, radius, 0, tau);
  c.stroke();
}

// The seal tips towards the target and separates into three focusing rings.
function lens(c: Pen, index: number, open: number, tilt: number, spin: number) {
  c.save();
  const size = open * (1 - .23 * index);
  c.translate((14 + index * 45) * tilt, 0);
  c.scale(size * (1 - .68 * tilt), size);
  c.rotate(index === 1 ? -spin : spin);
  if (index === 0) {
    c.fillStyle = "#072829db";
    c.beginPath();
    c.arc(0, 0, 79, 0, tau);
    c.fill();
  }
  ring(c, 82, 7, "#25ffbe55");
  ring(c, 82, 2.4, "#d9fff0");
  ring(c, 74, 1.4, "#ffdc82");
  ring(c, 52, 2, "#77ffdf");
  c.save();
  c.setLineDash([2, tau * 67 / 48 - 2]);
  ring(c, 67, 7, "#fff3bb");
  c.restore();
  c.beginPath();
  for (let i = 0; i < 8; i++) {
    c.rotate(tau / 8);
    c.moveTo(52, 0);
    c.lineTo(0, 52);
    c.moveTo(31, 0);
    c.lineTo(48, 8);
    c.lineTo(61, 0);
    c.lineTo(48, -8);
    c.closePath();
    c.moveTo(74, 0);
    c.lineTo(82, 5);
    c.lineTo(98, 0);
    c.lineTo(82, -5);
    c.closePath();
  }
  c.strokeStyle = "#ffefb5";
  c.lineWidth = 1.7;
  c.stroke();
  c.restore();
}

function lance(c: Pen, length: number, width: number) {
  const edge = c.createLinearGradient(0, -width, 0, width);
  edge.addColorStop(0, "#00ffd000");
  edge.addColorStop(.27, "#02fbc9a0");
  edge.addColorStop(.38, "#ffdb69");
  edge.addColorStop(.43, "#ffffff");
  edge.addColorStop(.57, "#ffffff");
  edge.addColorStop(.62, "#ffdb69");
  edge.addColorStop(.73, "#02fbc9a0");
  edge.addColorStop(1, "#00ffd000");
  c.fillStyle = edge;
  c.fillRect(0, -width, length, 2 * width);
  c.fillStyle = "#fffef1";
  c.beginPath();
  c.moveTo(0, -width * .31);
  c.lineTo(length, 0);
  c.lineTo(0, width * .31);
  c.fill();
}

function draw(c: Pen, ms: number, distance: number, size: number, critical: boolean) {
  const unit = size / 200;
  const d = distance / unit;
  const age = ms + flight;
  const tilt = ease((ms + 585) / 365);
  const travel = clamp(1 + ms / 220) ** 1.6;
  const tail = clamp((ms - 165) / 155);
  c.save();
  c.scale(unit, unit);
  c.save();
  c.globalAlpha = clamp(age / 150) * (1 - ease(ms / 440));
  light(c, 0, 137);
  for (let i = 0; i < 3; i++) {
    const open = ease((age - (i ? 300 + i * 80 : 0)) / 240);
    if (open > 0) lens(c, i, open, tilt, age * .0023);
  }
  c.globalCompositeOperation = "lighter";
  light(c, 0, 22 + 46 * tilt);
  for (let i = 0; i < 22; i++) {
    c.rotate(2.4);
    const r = 122 * (1 - (i * .37 + age / 480) % 1);
    c.fillStyle = i % 2 ? "#ffcc5d" : "#86ffdf";
    c.fillRect(r, 0, 3 + 14 * tilt, 1.8);
  }
  c.restore();

  // The nose reaches the target at the damage frame. The trailing edge
  // then detaches from the caster and follows it down the same line.
  if (travel > 0 && tail < 1) {
    c.save();
    c.translate(d * tail, 0);
    const length = d * (travel - tail);
    const width = (critical ? 65 : 48) * (1 - tail * .65);
    lance(c, length, width);
    c.globalCompositeOperation = "lighter";
    light(c, length, 50);
    for (let i = 0; i < 14; i++) {
      const x = length * ((age / 230 + i * .618) % 1);
      const y = (i % 2 ? 1 : -1) * (16 + (i * 13) % 35);
      c.fillStyle = i % 3 ? "#fff4ac" : "#6bffdb";
      c.fillRect(x, y, Math.min(length - x, 12 + i * 3), 1.5);
    }
    c.restore();
  }
  if (ms >= 0) {
    const t = clamp(ms / burst);
    const spread = ease(t);
    c.translate(d, 0);
    if (critical) c.scale(1.17, 1.17);
    c.globalCompositeOperation = "lighter";
    c.globalAlpha = (1 - t) ** 2;
    light(c, 0, 136 + spread * 50);
    c.save();
    c.rotate(.18);
    c.fillStyle = "#fffadd";
    c.beginPath();
    c.moveTo(110, 0);
    c.quadraticCurveTo(4, 5, 0, 91);
    c.quadraticCurveTo(-5, 6, -76, 0);
    c.quadraticCurveTo(-5, -6, 0, -91);
    c.quadraticCurveTo(4, -5, 110, 0);
    c.fill();
    c.restore();
    c.save();
    c.scale(.52, 1);
    ring(c, 18 + 140 * spread, 8 * (1 - t), "#ffe288");
    ring(c, 16 + 117 * spread, 2, "#74ffe1");
    c.restore();
    for (let i = 0; i < 36; i++) {
      c.rotate(2.4);
      c.save();
      c.translate(spread * (45 + 137 * Math.sin(i * 13) ** 2), 0);
      c.rotate(t * Math.sin(i) * 4);
      c.globalAlpha = 1 - t;
      c.fillStyle = i % 3 ? "#ffda80" : "#53ffdc";
      c.beginPath();
      c.moveTo(-13, 0);
      c.lineTo(0, -3);
      c.lineTo(10 + (1 - spread) * 37, 0);
      c.lineTo(2, 3);
      c.fill();
      c.restore();
    }
  }
  c.restore();
}

export const zoltraak = { draw, flight, burst, recoil: 16 };
