"use client";

import { Suspense, useEffect, useRef, useState, type CSSProperties } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, Check, ChevronLeft, ChevronRight, Eye, Heart, Plus, Shield,
  ShieldPlus, Sparkles, Sword, Zap, CheckCheck } from "lucide-react";
import { TypeBadge, TypeMatchups } from "@/components/CombatType";
import { usePreparation } from "@/context/Preparation";
import { getAbilityDefinition, resolveAbilityId } from "@/lib/constants/abilities";
import { resolveLook, type RosterFighter } from "@/lib/fighterStyle";
import { Stage, stages } from "./Stage";
import Workshop from "./Workshop";
import s from "./studio.module.css";

const stats = [
  ["hp", "HP", Heart], ["attack", "Attack", Sword], ["defense", "Defense", Shield],
  ["spAttack", "Sp. Atk", Sparkles], ["spDefense", "Sp. Def", ShieldPlus], ["speed", "Speed", Zap],
] as const;

function Attributes({ fighter }: { fighter: RosterFighter }) {
  const values = stats.map(([key]) => fighter.stats[key]);
  const max = Math.max(180, ...values);
  return <div className={s.attributes}>
    <h2 className={s.label}>Base stats <span>{values.reduce((sum, n) => sum + n, 0)} total</span></h2>
    {stats.map(([key, name, Icon]) =>
      <div className={s.stat} key={key}>
        <Icon size={14}/>{name}<div><i style={{width: fighter.stats[key] / max * 100 + "%"}}/></div>
        <b>{fighter.stats[key]}</b>
      </div>)}
    <h2 className={s.label}>Abilities</h2>
    {fighter.abilities.map(a => <div className={s.passive} key={a.id}>
      <span><Sparkles size={16}/></span>
      <div><strong>{a.name}</strong><p>{a.description?.trim() || getAbilityDefinition(resolveAbilityId(a))?.description}</p></div>
    </div>)}
  </div>;
}

function Identity({ fighter }: { fighter: RosterFighter }) {
  const words = fighter.name.split(" ");
  const last = words.pop()!;
  const first = words.join(" ");
  return <div className={s.identity}>
    <div className={s.universe}>{fighter.universe}</div>
    <h1 style={{ "--letters": Math.max(6, first.length, last.length) } as CSSProperties}>
      {first && <>{first} <br/></>}{last}
    </h1>
    <div className={s.title}><TypeBadge value={fighter.combatType}/>{fighter.title}</div>
  </div>;
}

function Studio() {
  const router = useRouter();
  const id = Number(useSearchParams().get("id"));
  const { roster, builds, edit, temporary, selection, setSelection, basePath, loadError } = usePreparation();
  const fighter = roster.find(f => f.id === id) ?? roster[0];
  const [stage, setStage] = useState(stages[0]);
  const [focus, setFocus] = useState(false);
  const [tab, setTab] = useState("Loadout");
  const reel = useRef<HTMLDivElement>(null);
  const fromPicker = useRef(selection !== null);

  useEffect(() => {
    const list = reel.current;
    const thumb = list?.querySelector<HTMLElement>('[aria-current="true"]');
    if (list && thumb) list.scrollTo({ left: thumb.offsetLeft - (list.clientWidth - thumb.clientWidth) / 2 });
  }, [fighter, focus]);

  useEffect(() => {
    const escape = (e: KeyboardEvent) => { if (e.key === "Escape") setFocus(false); };
    window.addEventListener("keydown", escape);
    return () => window.removeEventListener("keydown", escape);
  }, []);

  function back() {
    if (fromPicker.current) router.back();
    else router.replace(basePath);
  }

  if (!fighter) return <main className={s.pending}>
    {loadError ? <><p role="alert">Could not load the roster.</p><button onClick={back}>Back to squad</button></> : "Loading studio…"}
  </main>;
  const index = roster.indexOf(fighter);
  const build = builds[fighter.id];
  const { art } = resolveLook(fighter.arena, build);
  const slot = selection?.indexOf(fighter.id) ?? -1;
  const full = slot < 0 && selection?.length === 4;

  function browse(n: number) {
    const next = roster[(n + roster.length) % roster.length];
    router.replace(basePath + "/studio?id=" + next.id, { scroll: false });
  }

  function toggle() {
    if (full) return;
    setSelection(prev => slot < 0 ? [...(prev ?? []), fighter.id] : prev!.filter(n => n !== fighter.id));
  }

  return <main className={s.studio} data-focus={focus}
    style={{ "--tone": art?.color ?? "#ff765e" } as CSSProperties}>
    <Stage key={fighter.id} fighter={fighter} art={art} stage={stage} focus={focus} setFocus={setFocus}/>
    {!focus && <>
      <header className={s.top}>
        <button className={s.back} onClick={back} aria-label="Back to squad" title="Back to squad"><ArrowLeft size={20}/></button>
        <div className={s.brand}><i/>Fighter studio</div>
        <span className={s.saved} data-warning={temporary} role="status">{temporary ? "Session only" : <><CheckCheck size={15}/> Auto-save on</>}</span>
        <button className={s.action} disabled={full} aria-pressed={slot >= 0} onClick={toggle}
          title={slot >= 0 ? "Remove from squad" : undefined}>
          {slot >= 0 ? <><Check size={17}/>In squad · 0{slot + 1}</> : full ? "Squad full" : <><Plus size={17}/>Add to squad</>}
        </button>
      </header>
      <section className={s.left} key={fighter.id}>
        <Identity fighter={fighter}/>
        <Attributes fighter={fighter}/>
      </section>
      <section className={s.right} aria-label="Customize fighter">
        <div className={s.tabs}>
          {["Loadout", "Style", "Profile"].map(name => <button key={name}
            aria-pressed={tab === name} onClick={() => setTab(name)}>{name}</button>)}
        </div>
        <div className={s.content} key={fighter.id + tab}>
          {tab === "Profile" ? <div className={s.profile}>
            <h2 className={s.label}><Eye size={15}/>Fighter profile</h2>
            <p>{fighter.description}</p>
            <TypeMatchups value={fighter.combatType}/>
            <Attributes fighter={fighter}/>
            <small>Battles use level 50 stats.</small>
          </div> : <Workshop tab={tab} fighter={fighter} build={build}
            onEdit={value => edit(fighter, value)} stage={stage} setStage={setStage}/>}
        </div>
      </section>
      <nav className={s.roster} aria-label="Fighters">
        <button onClick={() => browse(index - 1)} aria-label="Previous fighter"><ChevronLeft/></button>
        <div className={s.reel} ref={reel}>
          {roster.map((c, i) =>
            <button key={c.id} title={c.name} aria-label={c.name} aria-current={index === i}
              style={{ "--portrait": c.arena?.color ?? "#b05e6c" } as CSSProperties} onClick={() => browse(i)}>
              <img data-sprite={!!c.arena?.modelImage} src={c.arena?.modelImage || c.arena?.modalImage || c.image} alt="" draggable={false}/>
              {selection?.includes(c.id) && <Check size={14}/>}
            </button>)}
        </div>
        <button onClick={() => browse(index + 1)} aria-label="Next fighter"><ChevronRight/></button>
      </nav>
    </>}
  </main>;
}

export default function FighterStudio() {
  return <Suspense fallback={<div className={s.pending}>Loading studio…</div>}><Studio/></Suspense>;
}
