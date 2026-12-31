"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { ArrowLeft, RotateCcw, Swords, Crosshair, Check, Plus, X, Volume2, VolumeX, ArrowLeftRight } from "lucide-react";
import { TypeBadge } from "@/components/CombatType";
import { Info } from "lucide-react";
import { useFighterCard } from "./FighterCard";
import type { Character, Deck, Move, SelectedMove, BattleLogEntry, GameState } from "@/app/types";
import { triggerBattleStartSwitchIns, processTurn, replaceFainted, replacementSlots } from "@/lib/battleEngine/engine";
import { botActions, botReplacements, switchAction } from "@/lib/battleEngine/bot";
import { queueStrike, strikeCue } from "@/lib/battleEngine/shardStrike";
import { createBattleAudio } from "@/lib/battleEngine/battleAudio";
import { loadPoses, playRasengan, CONTACT_MS } from "./rasengan";
import { playPurple, PURPLE_CONTACT } from "./purple";
import { playFuga, FUGA_CONTACT } from "./fuga";
import { playAkaza, COMPASS_CAST, PUNCH_CONTACT } from "./akaza";
import { playArctic, ARCTIC_CONTACT } from "./arctic";
import { playDemonKick, KICK_CONTACT } from "./demonKick";
import { playBajrang, BAJRANG_CONTACT } from "./bajrang";
import { playSeriousPunch, SERIOUS_CONTACT } from "./seriousPunch";
import { playSpell, type SpellCast } from "./frieren";
import { Domain, domainName, type DomainName } from "./Domain";
import { playSeal, REVEAL_MS } from "./domainSeal";
import { CrystalClone } from "./CrystalClone";
import { StageAura } from "./StageAura";
import { Blizzard } from "@/components/Blizzard";
import { FrozenLotuses } from "@/components/FrozenLotuses";
import { BattleJournal, saveBattle } from "@/components/BattleJournal";
import { battleNote, type BattleNote } from "@/socket-server/src/battleEngine/playback";
import { playCompass } from "@/lib/battleEngine/compassArt";
import s from "./arena.module.css";
import { moveBlock } from "@/lib/soloArena";
import ReplacementModal from "@/components/modals/ReplacementModal";
import { Squad, TargetPicker } from "./TargetPicker";
const alive = (d: Deck) => d.currentStats.hp > 0;
function stepForward(canvas: HTMLCanvasElement | null, cue: ReturnType<typeof strikeCue>) {
  const field = canvas?.parentElement;
  if (!field || !cue || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const source = field.querySelector("[data-fighter='" + cue.source + "'] [data-body]");
  const target = field.querySelector("[data-fighter='" + cue.target + "']");
  if (!source || !target) return;
  const a = source.getBoundingClientRect(), b = target.getBoundingClientRect();
  const dx = b.left + b.width/2 - a.left - a.width/2;
  const dy = b.bottom - a.bottom;
  const fraction = Math.min(.22, a.height * .28 / Math.hypot(dx,dy));
  const motion = source.animate([
    {transform:"none"},
    {transform:"translate("+(-dx*fraction*.18)+"px,0)",offset:.24},
    {transform:"translate("+dx*fraction+"px,"+dy*fraction+"px) scale("+(1+Math.sign(dy)*.065)+")",offset:.48},
    {transform:"none"}
  ],{duration:780,easing:"ease-in-out"});
  return ()=>motion.cancel();
}
function start(roster: Character[], sorcerers=false) {
  function fighter(id: number, player: Deck["player"]): Deck {
    const c = roster.find(c => Number(c.id) === id)!;
    if (!c.stats) throw new Error("Missing battle stats for " + c.name);
    return { deckid:String(id), player, character:{...c, selectedMoves:c.movePool.slice(0,4)},
      currentStats:{...c.stats}, maxHP:c.stats.hp };
  }
  return triggerBattleStartSwitchIns({
    player1Deck:(sorcerers?[1,2]:[6,7]).map(id=>fighter(id,"Player 1")),
    player2Deck:(sorcerers?[6,7]:[1,2]).map(id=>fighter(id,"Player 2")),
    round:1, turn:"Player 1", selectedMoves:[], teamsLoaded:true, processingMoves:false,
    glowingCards:{moveMaker:null,targets:[]}, faintedPlayer1:{}, faintedPlayer2:{},
    activePlayer1Count:2, activePlayer2Count:2,
  }).newState;
}
type Turn = ReturnType<typeof processTurn> & {actions?:SelectedMove[]};
function FighterBody({fighter,paused}:{fighter:Character;paused:boolean}) {
  const [missing,setMissing]=useState(false);
  const model=!missing && fighter.arena?.modelImage;
  return <span data-body="" className={s.body}>
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img className={model?undefined:s.portrait} src={model || fighter.image}
      onError={()=>setMissing(true)} alt="" draggable={false}
      style={{animationPlayState:paused?"paused":"running"}}/>
  </span>;
}

const empty:Character[]=[];
export default function Arena({roster=empty,initial}:{roster?:Character[];initial?:GameState}) {
  const router=useRouter();
  const menu=useRef<HTMLElement>(null);
  const [game,setGame] = useState<GameState>(()=>initial??start(roster));
  const [actor,setActor] = useState("");
  const [pending,setPending] = useState<Move>();
  const [orders,setOrders] = useState<Record<string,SelectedMove>>({});
  const [turn,setTurn] = useState<Turn>();
  const [event,setEvent] = useState<BattleLogEntry>();
  const [clones,setClones]=useState<Record<string, BattleLogEntry["cloneEvent"]>>({});
  const [frame,setFrame] = useState(0);
  const [deckOpen,setDeckOpen]=useState(false);
  const [snapshot,setSnapshot]=useState<BattleLogEntry["deckUpdates"]>();
  const [domainActor,setDomainActor]=useState<string>();
  const [openingId,setOpeningId]=useState(0);
  const [weather,setWeather]=useState<BattleLogEntry["weatherUpdate"]>();
  const [lots,setLots]=useState<NonNullable<GameState["fieldAnimations"]>>([]);
  const hail=useRef<{target:string;time:number}|null>(null);
  const [notes,setNotes]=useState<BattleNote[]>([]);
  const [domain,setDomain] = useState<DomainName>();
  const [health,setHealth] = useState<Record<string,number>>({});
  const [sound,setSound] = useState(true);
  const [audio] = useState(createBattleAudio);
  const muted = useRef(false);
  const music = useRef<HTMLAudioElement>(null);
  const soundButton = useRef<HTMLButtonElement>(null);
  useEffect(()=>{
    const track=music.current;
    if(!track)return;
    track.volume=.5;
    const retry=(event:Event)=>{
      if(event.target instanceof Node && soundButton.current?.contains(event.target))return;
      if(!muted.current && track.paused)void track.play().catch(()=>{});
    };
    const clearRetry=()=>{
      window.removeEventListener("click",retry);
      window.removeEventListener("keydown",retry);
    };
    track.onplaying=()=>{clearRetry();setSound(true)};
    let active=true;
    void track.play().catch(error=>{
      if(!active || muted.current || !track.paused || error.name!=="NotAllowedError")return;
      setSound(false);
      window.addEventListener("click",retry);
      window.addEventListener("keydown",retry);
    });
    return ()=>{
      active=false;
      clearRetry();
      track.onplaying=null;
      track.pause();
    };
  },[]);
  const canvas = useRef<HTMLCanvasElement>(null);
  const poses = useRef(new Map<Move["id"],HTMLImageElement[]>());
  useEffect(()=>{
    const moves=initial?[...initial.player1Deck,...initial.player2Deck].flatMap(d=>d.character.selectedMoves):
      roster.flatMap(c=>c.movePool);
    for(const m of moves)if(m.arena?.poses?.length)poses.current.set(m.id,loadPoses(m.arena.poses));
  },[initial,roster]);
  const sorcerers = !initial && game.player1Deck.some(d=>d.deckid==="1");
  const team = game.player1Deck.slice(0,2).filter(alive);
  const rivals = game.player2Deck.slice(0,2).filter(alive);
  const all=[...game.player1Deck,...game.player2Deck];
  const fallen=all.filter(d=>!alive(d));
  const names=Object.fromEntries(all.map(d=>[d.deckid,d.character.arena?.label||d.character.name]));
  const active = team.find(d=>d.deckid===actor) ?? team[0];
  const over = game.phase==="GAME_OVER";
  const ready = game.phase!=="REPLACING" && team.length>0 && team.every(d=>orders[d.deckid]);
  const picking = !!pending && !turn && !over;
  const reset = useCallback((result?: GameState) => {
    const opening=!result && initial ? triggerBattleStartSwitchIns(structuredClone(initial)) : undefined;
    const state=result??opening?.newState??start(roster,sorcerers);
    setSnapshot(undefined);
    setClones({});
    setDeckOpen(false);
    setGame(state);
    setWeather(state.field?.weather);
    setLots((state.fieldAnimations??[]).filter(scene=>scene.name==="frozen_lotuses"));
    if(!result){setNotes([]);setDomainActor(undefined);hail.current=null}
    setDomain(state.phase==="GAME_OVER" ? undefined :
      state.fieldAnimations?.map(scene=>domainName(scene.name)).filter(Boolean).at(-1));
    setActor("");
    setPending(undefined);
    setOrders({});
    setHealth({});
    setEvent(undefined);
    if(state.phase==="REPLACING" && !replacementSlots(state.player1Deck).length){
      setTurn(replaceFainted(state,[],botReplacements(state.player2Deck)));
    } else setTurn(opening?.log.length?opening:undefined);
  }, [initial,roster,sorcerers]);
  useEffect(()=>{ if(initial)reset(); },[initial,reset]);
  useEffect(()=>{
    if(!over)return;
    saveBattle(notes);
    const result=new URLSearchParams({mode:"solo"});
    if(game.winner)result.set("winner",game.winner);
    router.replace("/winner-page?"+result.toString());
  },[over,game.winner,notes,router]);
  useEffect(()=>()=>{
    audio.stop();
  },[audio]);
  useEffect(()=>{
    if (!turn) return;
    const cleanups: Array<()=>void> = [];
    const storms=new Map<string,SpellCast>();
    let timer: number;
    function play(index:number, result:Turn) {
      const entry = result.log[index];
      if (!entry) return reset(result.newState);
      setEvent(entry);
      setFrame(index);
      setNotes(prev=>[...prev,battleNote(entry,game.round)]);
      if(entry.weatherUpdate!==undefined)setWeather(entry.weatherUpdate);
      if(entry.hailHit)hail.current={target:entry.hailHit,time:performance.now()};
      const scene=entry.fieldAnimation;
      if(scene?.name==="frozen_lotuses")setLots(prev=>[...prev.filter(l=>l.side!==scene.side),scene]);
      if(entry.lotusExpired)setLots(prev=>prev.filter(l=>l.side!==entry.lotusExpired));
      let castDelay=0;
      const {cloneEvent,actorDeckid}=entry;
      if(cloneEvent && actorDeckid){
        setClones(prev=>({...prev,[actorDeckid]:cloneEvent}));
        if(cloneEvent==="summon")castDelay=1750;
      }
      if(entry.castAnimation==="compass_needle" && entry.actorDeckid){
        const cast=result.actions?.find(a=>a.deckid===entry.actorDeckid)?.move;
        const compass=cast?.arena?.animation==="compass_needle"
          ? playAkaza(canvas.current,poses.current.get(cast.id),entry.actorDeckid)
          : undefined;
        if(compass)castDelay=COMPASS_CAST;
        const stop=compass ?? playCompass(canvas.current,entry.actorDeckid,0);
        if(stop)cleanups.push(stop);
      }
      if(entry.deckUpdates){setSnapshot(entry.deckUpdates);setHealth({})}
      const expansion=domainName(entry.fieldAnimation?.name);
      if(expansion){
        const cast=result.actions?.find(a=>a.deckid===entry.actorDeckid)?.move;
        const seal=cast && cast.arena?.animation===expansion
          ? playSeal(canvas.current,poses.current.get(cast.id)?.[0],expansion)
          : undefined;
        const reveal=()=>{
          setDomainActor(entry.actorDeckid);
          setOpeningId(id=>id+1);
          setDomain(expansion);
        };
        if(seal){
          castDelay=REVEAL_MS;
          const release=window.setTimeout(reveal,castDelay);
          cleanups.push(seal,()=>clearTimeout(release));
        }else reveal();
      }
      if (!muted.current) audio.play(entry);
      if (entry.hpUpdates) setHealth(prev=>({
        ...prev,...Object.fromEntries(entry.hpUpdates!.map(h=>[h.deckid,h.currentHP]))
      }));
      const next = result.log[index+1];
      const cue = strikeCue(next);
      const move=cue && result.actions?.find(a=>a.deckid===cue.source)?.move;
      let delay = expansion ? 2400+castDelay : cue ? 1200 : Math.max(castDelay,850,entry.delay ?? 0);
      let special:(()=>void)|undefined;
      if(cue && move){
        const art=poses.current.get(move.id);
        const {source,target,critical}=cue;
        const base=canvas.current;
        switch(move.arena?.animation){
          case "zoltraak":
          case "judradjim": {
            const spell=move.arena.animation;
            if(next.strikeAnimation!==spell)break;
            const cast=storms.get(source) ?? playSpell(base,art?.[0],source,spell);
            if(!cast)break;
            const more=spell==="judradjim" && result.log.slice(index+2).some(e=>
              e.strikeAnimation===spell && strikeCue(e)?.source===source);
            const contact=cast.aim(target,critical,more);
            if(contact===undefined){cast.stop();storms.delete(source);break}
            if(more)storms.set(source,cast);
            else storms.delete(source);
            special=cast.stop;
            delay=contact;
            break;
          }
          case "serious_punch":
            special=playSeriousPunch(base,art,source,target,critical);
            if(special)delay=SERIOUS_CONTACT;
            break;
          case "giant_punch":
            special=playBajrang(base,art,source,target,critical);
            if(special)delay=BAJRANG_CONTACT;
            break;
          case "demon_kick":
            special=playDemonKick(base,art,source,target,critical);
            if(special)delay=KICK_CONTACT;
            break;
          case "ice_fan":
            special=playArctic(base,art?.[0],source,target,critical,!!next.shattersIce,entry.cloneEvent==="repeat");
            if(special)delay=ARCTIC_CONTACT;
            break;
          case "annihilation_type":
            special=playAkaza(base,art,source,target,critical);
            if(special)delay=PUNCH_CONTACT;
            break;
          case "fire_arrow":
            special=playFuga(base,art?.[0],source,target,critical);
            if(special)delay=FUGA_CONTACT;
            break;
          case "violet_nova":
            special=playPurple(base,source,target,critical);
            if(special)delay=PURPLE_CONTACT;
            break;
          case "spiral_sphere":
            special=playRasengan(base,art??[],source,target,critical);
            if(special)delay=CONTACT_MS;
            break;
        }
      }
      if(special)cleanups.push(special);
      else {
        const motion = stepForward(canvas.current,cue);
        if (motion) cleanups.push(motion);
        const cleanup = queueStrike(canvas.current,next,delay);
        if (cleanup) cleanups.push(cleanup);
      }
      timer = window.setTimeout(()=>play(index+1,result),delay);
    }
    timer = window.setTimeout(()=>play(0,turn),10);
    return ()=>{
      clearTimeout(timer);
      cleanups.forEach(fn=>fn());
    };
  },[turn,audio,reset,initial,game.round]);
  function select(id:string) {
    setActor(id);
    setPending(undefined);
  }
  const showingMoves=!!actor && !picking && !turn && !over && !deckOpen;
  useLayoutEffect(()=>{
    const panel=menu.current;
    const field=panel?.parentElement;
    const fighter=field?.querySelector<HTMLElement>('button[aria-expanded="true"]');
    if(!showingMoves || !panel || !field || !fighter)return;
    const place=()=>{
      const bounds=field.getBoundingClientRect();
      const box=fighter.getBoundingClientRect();
      const left=box.right-bounds.left+6;
      const top=box.top-bounds.top+(box.height-panel.offsetHeight)/2;
      panel.style.left=Math.max(8,Math.min(left,bounds.width-panel.offsetWidth-8))+"px";
      panel.style.top=Math.max(8,Math.min(top,bounds.height-panel.offsetHeight-8))+"px";
    };
    place();
    const observer=new ResizeObserver(place);
    [field,fighter,panel].forEach(element=>observer.observe(element));
    const outside=(e:PointerEvent)=>{
      if(e.target instanceof Node && !panel.contains(e.target) && !fighter.contains(e.target))select("");
    };
    document.addEventListener("pointerdown",outside,true);
    return ()=>{
      observer.disconnect();
      document.removeEventListener("pointerdown",outside,true);
    };
  },[showingMoves,actor]);
  useEffect(()=>{
    if (!actor) return;
    function dismiss(e: KeyboardEvent) {
      if (e.key === "Escape") select("");
    }
    window.addEventListener("keydown", dismiss);
    return ()=>window.removeEventListener("keydown", dismiss);
  },[actor]);
  function assign(move:Move, targets:Deck[]) {
    const planned = {...orders,[actor]:{
      deckid:actor, player:active.player, moveMaker:active.character, move,
      targets:targets.map(d=>({deckid:d.deckid, character:d.character, player:d.player,
        targetIndex:(d.player==="Player 1"?game.player1Deck:game.player2Deck).indexOf(d)}))
    }};
    setOrders(planned);
    select("");
  }
  function choose(move:Move) {
    const type = move.targetTypes?.[0] ?? move.target.toLowerCase();
    if(initial && type!=="self" && type!=="all")return setPending(move);
    if(type==="all")assign(move,[...team,...rivals].filter(d=>d!==active));
    else if(type==="self") assign(move,[active]);
    else if(type==="double" || rivals.length===1) assign(move,rivals);
    else setPending(pending===move ? undefined : move);
  }
  function fight() {
    if (over) return;
    const actions=[...Object.values(orders),...botActions(game)];
    setTurn({...processTurn(game,actions),actions});
  }
  const decks=snapshot??game;
  const inspect=useFighterCard(!turn && !over && !picking && !deckOpen && game.phase!=="REPLACING");
  const domainMove=domain && all.flatMap(d=>d.character.movePool).find(m=>m.animation===domain);
  return <main className={s.page}>
    <audio ref={music} src="/sounds/background/hermit_battle_theme.mp3" loop />
    <section className={s.scene} data-domain={domain} aria-label="Ember Pass battlefield">
      <div className={s.sky}/><div className={s.floor}/>
      {domain && <Domain key={domain+openingId} name={domainName(domainMove?.arena?.animation)??domain} actor={domainActor} background={domainMove?.arena?.background}/>}
      <div className={s.embers} aria-hidden>{Array.from({length:34},(_,i)=>
        <i key={i} style={{left:(i*37%100)+"%",animationDelay:-(i*1.37)+"s",animationDuration:5+i%7+"s"}}/>)}</div>
      <header className={s.top}>
        <Link href={initial?"/solo":"/"} aria-label={initial?"Squad select":"Home"}><ArrowLeft size={19}/></Link>
        {initial?<button className={s.switchTeam} disabled={!!turn || over || game.phase==="REPLACING"}
          onClick={()=>{select("");setDeckOpen(true)}}><ArrowLeftRight size={16}/>Squad</button>:
        <button className={s.switchTeam} disabled={!!turn}
          title={sorcerers?"Play as Naruto and Luffy":"Play as Gojo and Sukuna"}
          onClick={()=>{
            if (!over && (game.round>1 || actor || Object.keys(orders).length) &&
                !window.confirm("Start a new battle as "+(sorcerers?"Naruto and Luffy":"Gojo and Sukuna")+"?")) return;
            audio.stop();
            reset(start(roster,!sorcerers));
          }}><ArrowLeftRight size={16}/>Switch team</button>}
        {initial && <div className={s.journal}><BattleJournal notes={notes}/></div>}
        <button ref={soundButton} aria-label={sound?"Mute":"Enable sound"} onClick={()=>{
          muted.current=sound;
          if(sound){
            music.current?.pause();
            audio.stop();
          }else{
            void music.current?.play().catch(()=>{});
          }
          setSound(!sound);
        }}>{sound?<Volume2 size={18}/>:<VolumeX size={18}/>}</button>
        <button aria-label="Restart battle" onClick={()=>{audio.stop();reset()}}><RotateCcw size={17}/></button>
      </header>
      <div className={s.field} onClick={e=>{if(e.target===e.currentTarget) select("")}}>
        {[...decks.player2Deck.slice(0,2),...decks.player1Deck.slice(0,2)].map((d,index)=>{
          const id=d.deckid, enemy=d.player==="Player 2";
          const inner=initial?index%2===0:id==="6" || id==="1";
          const art=d.character.arena;
          const color=art?.color || d.character.theme?.primaryColor || "#ffb677";
          const slot=enemy ? (inner?s.rivalInner:s.rivalOuter) : (inner?s.allyInner:s.allyOuter);
          const hp=health[id] ?? d.currentStats.hp;
          const clone=clones[id] ?? (d.crystalClone ? "waiting" : undefined);
          const target=!initial && enemy && picking && hp>0;
          const selected=!turn && !over && actor===id;
          const casting=event?.actorDeckid===id && event.type==="move";
          const readable=inspect.enabled && hp>0;
          return <div key={id}
            className={[s.unit,slot,target?s.target:"",selected?s.active:"",casting?s.cast:"",hp<=0?s.out:""].join(" ")}
            data-facing={art?.facing} style={{"--tone":color,"--tempo":(art?.idleSeconds??3)+"s","--lean":(art?.lean??.4)+"deg"} as CSSProperties}>
            <button className={s.hitbox} aria-label={names[id]+" "+hp+" HP"} disabled={!!turn || over || hp<=0 || (enemy && !target && !readable)}
              {...(readable ? inspect.hold(d) : {})}
              onClick={()=>{if(target) assign(pending,[d]); else if(enemy) inspect.open(d); else select(selected && !picking ? "" : id)}}
              aria-expanded={enemy ? undefined : selected && !picking}
              aria-describedby={orders[id] && !turn ? "order-"+id : undefined}>
            <span className={s.ring}/>
            {hp>0 && clone && <CrystalClone phase={clone} side={enemy?-1:1} inner={inner} facing={art?.facing}/>}
            <span className={s.model} data-fighter={id} data-side={enemy?"rival":"ally"} data-light={color} data-dark="#44152a">
              <FighterBody fighter={d.character} paused={hp<=0 || over || casting ||
                !!event?.targetDeckids?.includes(id) || event?.actorDeckid===id}/>
              {hp>0 && event?.stageUpdates?.length ? <StageAura key={frame}
                updates={event.stageUpdates} deckid={id}/> : null}
            </span>
            {(d.status || d.substituteHP || (clone && clone!=="repeat")) ? <span className={s.condition}>{[d.status,d.substituteHP?"Shield "+d.substituteHP:null,clone && clone!=="repeat"?"Clone":null].filter(Boolean).join(" · ")}</span> : null}
            <span className={s.bar}>
              {target && <Crosshair size={21}/>}
              {!enemy && !turn && !over && hp>0 && <span className={s.badge}>
                {orders[id]?<Check size={13}/>:<Plus size={13}/>}
              </span>}
              <strong>{names[id]}</strong><small>{hp} / {d.maxHP}</small>
              <i><span style={{width:100*hp/d.maxHP+"%"}}/></i>
            </span>
            {!turn && orders[id] && <span id={"order-"+id} className={s.order}>{orders[id].move.name}</span>}
            </button>
            {readable && <button className={s.info} aria-label={"View "+names[id]+" card"} title="View fighter card"
              onClick={()=>inspect.open(d)}><Info size={16}/></button>}
          </div>
        })}
        {weather?.kind==="blizzard" && <Blizzard hit={hail}/>}
        {lots.map(lot=><div key={lot.side} className={lot.side==="Player 1"?s.homeLotus:s.awayLotus}>
          <FrozenLotuses until={lot.until} position={lot.side==="Player 1"?"bottom":"top"}/>
        </div>)}
        {!turn && (weather || lots.length>0) && <div className={s.fieldInfo}>
          {weather && <span>Blizzard · {weather.owner==="Player 1"?"Yours":"Rival"} · {weather.until-game.round+1}T</span>}
          {lots.map(lot=><span key={lot.side}>Lotuses · {lot.side==="Player 1"?"Your side":"Rival side"} · {lot.until-game.round+1}T</span>)}
        </div>}
        <canvas ref={canvas} className={s.effects}/>
        {showingMoves &&
          <aside ref={menu} className={s.menu} aria-label={names[actor]+" moves"}>
            <div className={s.heading}>{names[actor]}
              <button aria-label="Close moves" onClick={()=>select("")}><X size={16}/></button>
            </div>
            <div className={s.moves}>{active?.character.selectedMoves.map((m:Move)=>{
              const fail=moveBlock(active,m,fallen.length>0);
              return <button key={m.id} data-combat={m.combatType} onClick={()=>choose(m)} disabled={!!turn || over || !!fail}
                aria-pressed={orders[actor]?.move.id===m.id} title={fail||m.description}>
                <TypeBadge value={m.combatType} compact/><span>{m.name}<small>{fail || ((m.power?m.power+" PWR":m.targetTypes?.[0]==="self"?"Self":"Status")+" · "+m.accuracy+"% ACC")}</small></span>
              </button>
            })}</div>
            {initial && <button className={s.swap} onClick={()=>setDeckOpen(true)}>Squad &amp; switch</button>}
          </aside>}
        {initial && picking && <TargetPicker actor={active} move={pending} game={game}
          onClose={()=>setPending(undefined)} onConfirm={cards=>assign(pending,cards)}/>}
        {initial && !turn && game.phase==="REPLACING" && replacementSlots(game.player1Deck).length>0 &&
          <ReplacementModal deck={game.player1Deck} onChoose={ids=>setTurn(replaceFainted(game,ids,botReplacements(game.player2Deck)))}/>}
        {deckOpen && <Squad deck={game.player1Deck} actor={actor} orders={orders} close={()=>setDeckOpen(false)}
          cancel={id=>{
            const next={...orders};
            delete next[id];
            setOrders(next);select("");setDeckOpen(false);
          }}
          swap={(i,j)=>{
            const action=switchAction(game.player1Deck,i,j);
            setOrders({...orders,[action.deckid]:action});select("");setDeckOpen(false);
          }}/>}

        <div className={s.notice} aria-live="polite">
          {turn ? event?.message : picking && !initial ?
            <>
              <button onClick={()=>select("")}>Target for {pending.name} <X size={15}/></button>
              {pending.targetTypes?.[0]==="select" &&
                <button className={s.both} onClick={()=>assign(pending,rivals)}>Both foes</button>}
            </>
            : null}
        </div>
        {!turn && !actor && ready && !over &&
          <button className={s.confirm} onClick={fight}>
            <Swords size={19}/>Fight
          </button>}
      </div>
    </section>
    {inspect.panel}
  </main>
}
