type Pen = CanvasRenderingContext2D;
const tau = 2 * Math.PI;
const clamp = (x: number) => Math.max(0, Math.min(1, x));
const flight = 900, burst = 840;

function bloom(c: Pen, radius: number) {
  const g = c.createRadialGradient(0, 0, 0, 0, 0, radius);
  g.addColorStop(0, "#fff9df");
  g.addColorStop(.19, "#ffb8cc");
  g.addColorStop(.45, "#ff126b9a");
  g.addColorStop(1, "#e5005700");
  c.fillStyle = g;
  c.fillRect(-radius, -radius, 2 * radius, 2 * radius);
}

const smooth = (x: number) => {
  const t = clamp(x);
  return t*t*(3-2*t);
};

const ink = "#180f21";
function shape(c: Pen, path: string, fill = ink, edge = "#ff789e", width = 2) {
  const p = new Path2D(path);
  c.fillStyle = fill;
  c.fill(p);
  if (width) {
    c.strokeStyle = edge;
    c.lineWidth = width;
    c.stroke(p);
  }
}

// An airborne side kick. Draw the trailing leg, coat and guard behind the
// striking leg so the knee stays readable even at a small card size.
function silhouette(c: Pen, extension: number, time: number) {
  c.save();
  c.rotate(.34 - .63 * extension);
  shape(c,"M-15 -7 Q-48 19 -53 40 L-107 22 L-116 32 L-103 55 L-99 45 Q-65 69 -43 64 Q-32 61 11 10Z");
  shape(c,"M-100 27 L-85 33 L-93 46 L-102 42 ZM-78 36 L-72 38 L-79 53 L-86 50Z","#ed4679",ink);
  c.restore();

  c.save();
  c.rotate(.21 - .55 * extension);
  const flutter = Math.sin(time * .014) * 10;
  shape(c,`M-30 -102 Q-59 -124 -88 -91 Q-112 -61 -163 ${-84+flutter}
    Q-141 -63 -113 -65 Q-143 -47 -178 ${-54+flutter}
    Q-137 -25 -94 -54 Q-106 -37 -136 -31 Q-79 -24 -54 -66 L-21 -68Z`);
  shape(c,"M-60 -100 Q-87 -64 -130 -66 Q-96 -58 -60 -88Z","#de3266",ink,0);
  // Bent guard arm and clenched fist.
  shape(c,"M-27 -75 L5 -48 L21 -73 L19 -83 L27 -91 L39 -85 L39 -73 L32 -68 Q25 -37 12 -24 Q-5 -21 -35 -43Z");
  shape(c,"M14 -65 L31 -57 L29 -51 L11 -58Z","#ff487b",ink);
  shape(c,"M-58 -79 Q-73 -111 -47 -122 Q-24 -129 -11 -111 L-5 -101 L-9 -100 L-3 -91 L-9 -89 L-12 -78 L-26 -77 L-22 -65 L-45 -61Z");
  shape(c,"M-32 -102 L-11 -104 L-18 -98Z","#fff7ce","#ff2075",1);
  shape(c,"M-52 -109 L-63 -123 L-46 -120 L-42 -132 L-35 -115Z","#ff7ca4",ink);
  shape(c,"M-43 -77 Q-21 -83 -12 -65 L12 -16 L21 3 L-9 22 L-36 6 Q-79 33 -126 3 L-82 -9 L-139 -8 Q-89 -24 -69 -50Z");
  shape(c,"M-36 -75 L-16 -62 L9 -16 L-14 -9Z","#ed628a",ink);
  shape(c,"M-17 -62 L-30 -37 L-31 -51Z","#ffe4ce",ink,0);
  shape(c,"M-37 -18 L7 -29 L13 -14 L-31 -5Z","#e62257",ink);
  shape(c,"M-33 -13 L9 -24 L10 -21 L-33 -10Z","#ffe6a2",ink,0);
  shape(c,"M-41 -72 Q-60 -75 -82 -48 L-122 -47 L-129 -40 L-117 -31 L-73 -26 L-35 -50Z");
  c.restore();
}

function kickPose(c: Pen, ms: number, distance: number) {
  const dash = smooth((ms + 660) / 660);
  const recoil = smooth((ms - 110) / 370);
  const snap = smooth((ms + 305) / 305) - recoil;
  const chamber = smooth((ms + 850) / 380);
  const thigh = -.48 - .65 * chamber + .87 * snap;
  const shin = 1.05 + .53 * chamber - 1.42 * snap;
  const leg = 78;
  // The sole is 20 units beyond the ankle. Lock it to the target at impact.
  const reach = leg * (Math.cos(-.26) + Math.cos(.16)) + 20;
  const lift = -leg * (Math.sin(-.26) + Math.sin(.16));
  const hipX = (distance - reach) * dash - 22 * Math.sin(chamber * Math.PI) - 63 * recoil;
  c.translate(hipX, lift + 12 * (1 - dash) - 28 * Math.sin(Math.PI * dash));
  c.globalAlpha = smooth((ms + flight) / 180) * (1 - smooth((ms - 150) / 330));
  c.save();
  c.globalAlpha *= .65;
  c.translate(-24, -22);
  bloom(c, 148);
  c.restore();
  silhouette(c, snap, ms);
  c.rotate(thigh);
  shape(c,"M-12 -19 Q24 -25 77 -13 Q95 -10 87 9 Q71 17 49 16 L-12 21Z");
  shape(c,"M12 -17 L76 -11 L52 -5Z","#c83761",ink,0);
  c.translate(leg, 0);
  c.rotate(-thigh);

  // Fan the trail about the knee, not the card centre.
  if (snap > 0 && ms < 220) {
    c.save();
    c.globalAlpha *= smooth(snap * 2) * (1 - smooth(ms / 220));
    for (let i = 0; i < 4; i++) {
      const r = 97 + i * 7;
      c.beginPath();
      const sweep = snap * (1.7 - .19*i);
      const width = i === 0 ? 19 : 5;
      c.arc(0, 0, r, shin - .16, shin + sweep);
      for (let j = 1; j <= 16; j++) {
        const angle = shin + sweep - (sweep + .16) * j / 16;
        const inner = r - width * j / 16;
        c.lineTo(inner * Math.cos(angle), inner * Math.sin(angle));
      }
      c.fillStyle = ["#ff156b99","#ff437f","#fff7c9","#ff4785"][i];
      c.fill();
    }
    c.restore();
  }
  c.rotate(shin);
  shape(c,"M-7 -11 Q24 -20 44 -13 L78 -9 L79 9 L35 16 Q1 20 -9 9Z");
  for (const x of [22, 42, 60]) {
    c.save();
    c.translate(x,0);
    shape(c,"M-6 -15 L2 -15 L9 14 L1 15Z","#ff6496",ink);
    c.restore();
  }
  c.translate(leg,0);
  c.rotate(-shin + .66 * (1 - snap));
  shape(c,"M-8 -10 Q2 -15 3 -38 Q6 -46 14 -43 L17 11 Q10 18 -8 9Z","#fff4e7",ink,3);
  shape(c,"M-5 -12 L14 -34 L15 -23Z","#e21c56",ink);
  shape(c,"M13 -44 Q20 -45 20 -37 L20 12 L14 14Z","#ffbc67",ink);
}

function draw(c: Pen, ms: number, distance: number, size: number, critical: boolean) {
  const unit = Math.min(size / 196, distance / 230);
  const d = distance / unit;
  const fade = clamp(ms / burst);
  c.save();
  c.scale(unit, unit);
  c.lineJoin = "round";
  if (c.getTransform().a < -0.01) c.scale(1,-1);
  if (ms < 480) {
    c.save();
    kickPose(c, ms, d);
    c.restore();
  }
  if (ms >= 0) {
    c.translate(d, 0);
    if (critical) c.scale(1.2, 1.2);
    const spread = 1 - (1 - fade) ** 4;
    c.globalAlpha = (1 - fade) ** 3;
    bloom(c, 80 + 65 * spread);
    c.save();
    c.scale(.46, 1);
    c.strokeStyle = "#ffe7c1";
    c.lineWidth = 9 * (1 - fade);
    c.beginPath();
    c.arc(0, 0, 15 + 139 * spread, 0, tau);
    c.stroke();
    c.restore();
    for (let i = 0; i < 28; i++) {
      if (Math.cos(i * 2.4) < -.8) continue;
      c.save();
      c.rotate(i * 2.4);
      const length = 52 + 94 * Math.sin(i * 34) ** 2;
      c.globalAlpha = clamp(1 - fade * 2.8);
      c.fillStyle = ["#fffde5", "#ff1b59", "#3c0a27"][i % 3];
      c.beginPath();
      c.moveTo(length * spread * .66, -5);
      c.lineTo(length * (.55 + spread * .6), 0);
      c.lineTo(length * spread * .4, 4);
      c.fill();
      c.translate(length * spread, 0);
      c.rotate(fade * 6 + i);
      c.globalAlpha = Math.sin(Math.PI * Math.sqrt(fade));
      c.scale(.3 + .7 * Math.abs(Math.cos(i + fade * 7)), 1);
      c.fillStyle = i % 2 ? "#ff669e" : "#ffe2da";
      c.fill(new Path2D("M0 0 Q-12 -11 -2 -17 L0 -13 L3 -17 Q11 -9 0 0"));
      c.restore();
    }
  }
  c.restore();
}

export const demonKick = { draw, flight, burst, recoil: 18 };
