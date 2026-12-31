import { useState } from "react";
import { ArrowLeft, ArrowLeftRight, Check, ChevronRight, RotateCcw, Timer } from "lucide-react";
import { TypeBadge } from "@/components/CombatType";
import { auras, equipMove, resolveLook, type Build, type RosterFighter, type RosterMove } from "@/lib/fighterStyle";
import { stages } from "./Stage";
import s from "./studio.module.css";

type Props = {
  fighter: RosterFighter;
  build: Build;
  onEdit: (build: Build) => void;
  tab: string;
  stage: typeof stages[number];
  setStage: (stage: typeof stages[number]) => void;
};

function Appearance({ fighter, build, onEdit, stage, setStage }: Props) {
  const { aura } = resolveLook(fighter.arena, build);
  const designs = [
    { id: undefined, name: "Original", modelImage: fighter.arena?.modelImage },
    ...(fighter.arena?.designs ?? []),
  ];
  return <>
    <h2 className={s.label}>Outfit</h2>
    {designs.map(d => <button className={s.design} key={d.id ?? "original"}
      aria-pressed={build.designId === d.id} onClick={() => onEdit({ ...build, designId: d.id })}>
      <img alt="" src={d.modelImage ?? fighter.image}/>{d.name}
      {build.designId === d.id && <Check size={16}/>}
    </button>)}
    <h2 className={s.label}>Arena aura <span>{aura?.name ?? "Original"}</span></h2>
    <div className={s.colors}>
      {[{ id: undefined, name: "Original", color: fighter.arena?.color }, ...auras].map(a =>
        <button key={a.name} title={a.name} aria-label={a.name + " aura"} aria-pressed={build.auraId === a.id}
          onClick={() => onEdit({ ...build, auraId: a.id })}>
          <span style={{ background: a.color }}>{build.auraId === a.id && <Check size={17} strokeWidth={3}/>}</span>
        </button>)}
    </div>
    <h2 className={s.label}>Stage <span>Preview only</span></h2>
    <div className={s.stages}>
      {stages.map(view => <button key={view.name} aria-pressed={view === stage} onClick={() => setStage(view)}>
        <img alt="" src={view.image}/>{view.name}
      </button>)}
    </div>
    <button className={s.reset} onClick={() => {
      onEdit({ moves: build.moves });
      setStage(stages[0]);
    }}><RotateCcw size={14}/>Reset style</button>
  </>;
}

function MoveRow({ move, slot, onClick }: { move: RosterMove; slot?: number; onClick: () => void }) {
  return <button className={s.move} data-combat={move.combatType} onClick={onClick}>
    <TypeBadge value={move.combatType} compact/>
    <span><strong>{move.name}</strong>
      <small>{move.power ? move.power + " PWR" : "Status"} <i/> {move.accuracy ? move.accuracy + "% ACC" : "Always hits"}
        {!!move.cooldown && <><i/><Timer size={12}/>{move.cooldown}</>}
      </small>
    </span>
    {slot !== undefined && <b>0{slot + 1}</b>}<ChevronRight size={16}/>
  </button>;
}

export default function Workshop(props: Props) {
  const { fighter, build, onEdit, tab } = props;
  const [active, setActive] = useState<RosterMove>();
  const [undo, setUndo] = useState<Build>();
  const { moves } = build;
  const reserves = fighter.movePool.filter(m => !moves.includes(m));
  const slot = active ? moves.indexOf(active) : -1;

  function change(value: Build) {
    setUndo(build);
    onEdit(value);
    setActive(undefined);
  }

  if (tab === "Style") return <Appearance {...props}/>;

  if (active) return <div className={s.inspect}>
    <button onClick={() => setActive(undefined)}><ArrowLeft size={15}/> All moves</button>
    <h2>{active.name}</h2>
    <div><TypeBadge value={active.combatType}/>{active.power ? active.moveType : "Status"}</div>
    <p>{active.description}</p>
    <dl>
      <div><dt>Power</dt><dd>{active.power || "—"}</dd></div>
      <div><dt>Accuracy</dt><dd>{active.accuracy ? active.accuracy + "%" : "Always"}</dd></div>
      <div><dt>Cooldown</dt><dd>{active.cooldown || "None"}</dd></div>
    </dl>
    <h3 className={s.label}>{slot < 0 ? "Replace a move" : "Swap with"}</h3>
    {[...(slot < 0 ? [] : reserves), ...moves].filter(m => m !== active).map(m => {
      const other = moves.indexOf(m);
      return <button className={s.swap} key={m.id}
        onClick={() => change(slot < 0 ? equipMove(build, other, active) : equipMove(build, slot, m))}>
        <TypeBadge value={m.combatType} compact/>{m.name}
        <small>{other < 0 ? "Reserve" : "0" + (other + 1)}</small><ArrowLeftRight size={14}/>
      </button>;
    })}
  </div>;

  return <>
    <h2 className={s.label}>Equipped moves <span>{moves.length} / 4</span></h2>
    <div className={s.slots}>
      {moves.map((m, i) => <MoveRow key={m.id} move={m} slot={i} onClick={() => setActive(m)}/>)}
    </div>
    {reserves.length > 0 && <>
      <h2 className={s.label}>Reserve moves <span>{reserves.length}</span></h2>
      <div className={s.slots}>
        {reserves.map(m => <MoveRow key={m.id} move={m} onClick={() => setActive(m)}/>)}
      </div>
    </>}
    <div className={s.tools}>
      <button className={s.reset} disabled={moves.every((m,i) => m === fighter.movePool[i])}
        onClick={() => change({ ...build, moves: fighter.movePool.slice(0, 4) })}><RotateCcw size={14}/>Reset loadout</button>
      {undo && <button className={s.reset} onClick={() => { onEdit(undo); setUndo(undefined); }}>Undo</button>}
    </div>
  </>;
}
