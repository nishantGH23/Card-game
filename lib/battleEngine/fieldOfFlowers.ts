type Pen = CanvasRenderingContext2D;
const flight = 1120, burst = 1040;
const tau = Math.PI * 2;
const clamp = (x: number) => Math.max(0, Math.min(1, x));
const smooth = (x: number) => {
  const t = clamp(x);
  return t * t * (3 - 2 * t);
};
const colors = ["#fff8d6", "#ffb3d3", "#c7b2ff", "#94ecff", "#fffefa"];

function mist(c: Pen, r: number, color: string) {
  const g = c.createRadialGradient(0, 0, 0, 0, 0, r);
  g.addColorStop(0, color);
  g.addColorStop(1, color + "00");
  c.fillStyle = g;
  c.fillRect(-r, -r, 2*r, 2*r);
}

function bloom(c: Pen, radius: number, i: number) {
  c.save();
  c.scale(radius, radius);
  const count = i % 2 ? 5 : 8;
  c.fillStyle = colors[i % colors.length];
  c.beginPath();
  for (let p = 0; p < count; p++) {
    c.rotate(tau / count);
    const w = count === 5 ? .64 : .38;
    c.moveTo(0, 0);
    c.bezierCurveTo(-w, -.58, -w * .55, -1.2, 0, -.92);
    c.bezierCurveTo(w * .55, -1.2, w, -.58, 0, 0);
  }
  c.fill();
  c.fillStyle = "#e89d55";
  c.beginPath();
  c.arc(0, 0, .29, 0, tau);
  c.fill();
  c.fillStyle = "#fff5a0";
  c.beginPath();
  c.arc(-.05, -.06, .19, 0, tau);
  c.fill();
  c.restore();
}

// The ribbon follows the attack axis, then the garden grows upright in
// screen space regardless of which side of the arena received the spell.
function draw(c: Pen, ms: number, distance: number, size: number) {
  const age = ms + flight;
  const scale = size / 200;
  const d = distance / scale;
  const fade = 1 - smooth((ms - 425) / (burst - 425));
  const matrix = c.getTransform();
  c.save();
  c.scale(scale, scale);
  if (ms < 320) {
    c.save();
    c.globalAlpha = smooth(age / 165) * (1 - smooth((age - 510) / 480));
    mist(c, 104, "#83ffcd");
    c.rotate(age * .0015);
    for (let i = 0; i < 10; i++) {
      c.rotate(tau / 10);
      c.save();
      c.translate(55 * smooth(age / 350), 0);
      bloom(c, 10, i);
      c.restore();
    }
    bloom(c, 27, 4);
    c.restore();
    for (let i = 0; i < 54; i++) {
      const u = (age - i * 12) / 780;
      if (u <= 0 || u >= 1) continue;
      const phase = u * tau * 1.4 + Math.PI * (i % 2);
      const wave = Math.sin(u * Math.PI);
      c.save();
      c.globalAlpha = Math.min(1, wave * 3);
      c.translate(d * smooth(u), wave * (42 * Math.cos(phase) + 12 * Math.sin(i * 94)));
      c.rotate(i + u * 6);
      if (i % 3 === 0) bloom(c, 8 + 4 * Math.sin(phase), i);
      else {
        c.fillStyle = i % 2 ? "#b6ffdd" : "#fff7ab";
        c.beginPath();
        c.ellipse(0, 0, 2.6, 6, 0, 0, tau);
        c.fill();
      }
      c.restore();
    }
  }
  if (ms > -540) {
    c.translate(d, 0);
    c.rotate(-Math.atan2(matrix.b, matrix.a));
    const garden = smooth((ms + 540) / 555);
    c.globalAlpha = garden * fade * .77;
    mist(c, 158, "#6148ac");
    c.save();
    c.translate(0, 82);
    c.scale(1.5, .67);
    mist(c, 115, "#0c6956");
    c.restore();
    for (let i = 0; i < 33; i++) {
      const x = (i * 71 % 199) - 99;
      const open = smooth((ms + 520 - i * 10) / 335);
      if (!open) continue;
      const height = open * (30 + 66 * (x / 100) ** 2 + 35 * Math.cos(i * 13) ** 2);
      const bend = Math.sin(i * 17 + ms * .003) * 12;
      c.save();
      c.translate(x, 100 + i * .78 - 14 * (x / 100) ** 2);
      c.globalAlpha = fade * open;
      c.strokeStyle = i % 2 ? "#73df9e" : "#348e7b";
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(0, 0);
      c.quadraticCurveTo(-bend, -height / 2, bend, -height);
      c.stroke();
      c.fillStyle = i % 2 ? "#77cb92" : "#3aaf8c";
      c.beginPath();
      c.ellipse(4, -height * .45, 4, 13 * open, .83, 0, tau);
      c.fill();
      c.translate(bend, -height);
      c.rotate(bend * .035 + i);
      bloom(c, (7 + i * .36) * open, i);
      c.restore();
    }
    // Moon and pollen rise from the flowers as sleep takes hold.
    c.globalAlpha = fade * smooth((ms + 90) / 225);
    c.save();
    c.translate(0, -21 - smooth(ms / burst) * 41);
    mist(c, 64, "#fff0a0");
    c.fillStyle = "#fffacd";
    c.beginPath();
    c.arc(0, 0, 25, -.56, 4.2);
    c.bezierCurveTo(-19, 3, 7, 17, 21, -13);
    c.fill();
    c.restore();
    for (let i = 0; i < 45; i++) {
      const t = ((ms + 540) / 1600 + i * .618) % 1;
      c.save();
      c.globalAlpha = garden * fade * Math.sin(Math.PI * t);
      c.translate(100 * Math.sin(i * 74) + 12 * Math.sin(t * 8 + i), 90 - t * 235);
      c.rotate(i + t * 4);
      if (i % 3 === 0) {
        c.fillStyle = colors[i % 5];
        c.beginPath();
        c.ellipse(0, 0, 3, 7, 0, 0, tau);
        c.fill();
      } else {
        c.fillStyle = "#fffabb";
        c.fillRect(-1, -5, 2, 10);
        c.fillRect(-4, -1, 8, 2);
      }
      c.restore();
    }
  }
  c.restore();
}

export const fieldOfFlowers = { draw, flight, burst, recoil: 0 };
