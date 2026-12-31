import { useRef, useState, type CSSProperties } from "react";
import { FlipHorizontal2, Maximize, Minimize, RotateCcw, ZoomIn, ZoomOut } from "lucide-react";
import type { Character } from "@/app/types";
import type { RosterFighter } from "@/lib/fighterStyle";
import s from "./stage.module.css";

export const stages = [
  { name: "Blood Moon", image: "/images/moon-terrace.webp" },
  { name: "Void", image: "/arena-prototype/void.webp" },
  { name: "Shrine", image: "/arena-prototype/shrine.webp" },
];

function Seal() {
  return <div className={s.seal} aria-hidden>
    <svg viewBox="-200 -200 400 400" fill="none" stroke="currentColor">
      <circle r="194" strokeWidth="1.5"/>
      <circle r="184" strokeWidth="3" strokeDasharray="1 5"/>
      <circle r="176" strokeWidth="2"/>
      <circle r="169"/>
      <circle r="127" strokeWidth="3" strokeDasharray="90 10"/>
      <circle r="121"/>
      {Array.from({ length: 12 }, (_, i) => <g key={i} transform={"rotate(" + i * 30 + ")"}>
        <path d="M0 -194L-11 -177L0 -153L11 -177Z M-44 -164L0 -130L44 -164 M-42 -138L0 -166L42 -138" strokeWidth="1.8"/>
        <path d="M0 -187L-5 -177L0 -166L5 -177Z" fill="currentColor"/>
      </g>)}
    </svg>
  </div>;
}

const origin = { x: 0, y: 0, zoom: 1, mirror: false };
const clamp = (n: number, max: number) => Math.min(max, Math.max(-max, n));

type Props = {
  fighter: RosterFighter;
  art: Character["arena"];
  stage: typeof stages[number];
  focus: boolean;
  setFocus: (value: boolean) => void;
};

export function Stage({ fighter, art, stage, focus, setFocus }: Props) {
  const [camera, setCamera] = useState(origin);
  const [failed, setFailed] = useState("");
  const drag = useRef<{ x: number; y: number; id: number } | null>(null);
  const { x, y, zoom, mirror } = camera;
  const model = art?.modelImage && art.modelImage !== failed ? art.modelImage : undefined;

  function magnify(delta: number) {
    const next = Math.min(2.5, Math.max(0.75, zoom + delta));
    setCamera({ ...camera, zoom: next, x: clamp(x, 50 * next), y: clamp(y, Math.max(0, next - 1) * 320) });
  }

  return <div className={s.viewport} data-focus={focus} data-zoomed={zoom > 1}
    style={{ "--x": x + "px", "--y": y + "px", "--zoom": zoom, "--flip": mirror ? -1 : 1 } as CSSProperties}>
    <div className={s.scenery} key={stage.image} style={{backgroundImage: "url(" + stage.image + ")"}}/>
    <div className={s.shade}/>
    <div className={s.camera}
      onPointerDown={e => {
        if (!e.isPrimary || e.button !== 0) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        drag.current = { x: e.clientX - x, y: e.clientY - y, id: e.pointerId };
      }}
      onPointerMove={e => {
        if (drag.current?.id !== e.pointerId) return;
        const maxY = Math.max(0, zoom - 1) * e.currentTarget.clientHeight * .36;
        setCamera({ ...camera, x: clamp(e.clientX - drag.current.x, e.currentTarget.clientWidth * .19),
          y: clamp(e.clientY - drag.current.y, maxY) });
      }}
      onLostPointerCapture={() => { drag.current = null; }}
      onDoubleClick={() => setCamera(origin)}>
      <div className={s.actor}>
        <Seal/>
        <div className={s.body}>
          <img key={model} className={!model ? s.fallback : undefined} draggable={false}
            alt={fighter.name + " on the " + stage.name + " stage"}
            src={model ?? art?.modalImage ?? fighter.image}
            onError={() => { if (model) setFailed(model); }}/>
        </div>
      </div>
    </div>
    <div className={s.particles} aria-hidden>
      {Array.from({length: 36}, (_, i) => <i key={i} style={{
        left: i * 37 % 101 + "%", animationDelay: -(i * 3.27 % 12) + "s",
        animationDuration: 6 + (i * 7 % 11) + "s",
      }}/>)}
    </div>
    <div className={s.controls} role="group" aria-label="Stage camera">
      <button title="Zoom out" aria-label="Zoom out" disabled={zoom <= .75} onClick={() => magnify(-.25)}><ZoomOut/></button>
      <button title="Zoom in" aria-label="Zoom in" disabled={zoom >= 2.5} onClick={() => magnify(.25)}><ZoomIn/></button>
      <button title="Flip facing" aria-label="Flip facing" aria-pressed={mirror}
        onClick={() => setCamera({ ...camera, mirror: !mirror })}><FlipHorizontal2/></button>
      <button title="Reset camera" aria-label="Reset camera" onClick={() => setCamera(origin)}><RotateCcw/></button>
      <button title={focus ? "Exit stage view" : "Stage view"} aria-label={focus ? "Exit stage view" : "Stage view"}
        onClick={() => setFocus(!focus)}>{focus ? <Minimize/> : <Maximize/>}</button>
    </div>
  </div>;
}
