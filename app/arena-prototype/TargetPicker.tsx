import { ArrowLeftRight, Check } from "lucide-react";
import s from "./arena.module.css";
import { useState } from "react";
import type { Deck, GameState, Move, SelectedMove } from "@/app/types";
import { targetsFaintedFighter } from "@/lib/battleEngine/engine";
import TargetSelectionModal from "@/components/modals/TargetSelectionModal";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { getAbilityDefinition } from "@/lib/constants/abilities";

export function TargetPicker({game,actor,move,onClose,onConfirm}:{
  game:GameState;actor:Deck;move:Move;onClose:()=>void;onConfirm:(cards:Deck[])=>void;
}){
  const [selected,setSelected]=useState<Deck[]>([]);
  const fallen=targetsFaintedFighter(move);
  const cards=[game.player1Deck,game.player2Deck].flatMap(deck=>deck.map((d,activeIndex)=>({...d,activeIndex})))
    .filter(d=>fallen?d.currentStats.hp<=0:d.activeIndex<2 && d.currentStats.hp>0);
  const mode=move.targetTypes?.[0];
  const type=fallen?"single":mode==="select"?"select":
    mode==="double" && cards.filter(d=>d.player!==actor.player).length>1?"double":"single";
  return <TargetSelectionModal battlefieldCards={cards} getUniqueKey={(player,id)=>player+"-"+id}
    targetModal={{type,deckid:actor.deckid,player:actor.player,moveMaker:actor.character,move}}
    setTargetModal={onClose}
    tempTargets={selected.map(d=>({deckid:d.deckid,player:d.player,character:d.character,
      targetIndex:(d.player==="Player 1"?game.player1Deck:game.player2Deck).findIndex(c=>c.deckid===d.deckid)}))}
    toggleTempTarget={(card:Deck)=>setSelected(prev=>{
      const hit=prev.find(d=>d.deckid===card.deckid);
      if(hit)return prev.filter(d=>d!==hit);
      if(type==="single")return [card];
      return type==="double" && prev.length===2?prev:[...prev,card];
    })}
    handleTargetConfirm={()=>onConfirm(selected.map(d=>(d.player==="Player 1"?game.player1Deck:game.player2Deck)
      .find(entry=>entry.deckid===d.deckid)!))}/>;
}

export function Squad({deck,actor,close,orders,swap,cancel}:{
  deck:Deck[]; actor:string; close:()=>void; orders:Record<string,SelectedMove>;
  swap:(slot:number,reserve:number)=>void; cancel:(id:string)=>void;
}){
  const active=deck.slice(0,2);
  const healthy=active.filter(d=>d.currentStats.hp>0);
  const [out,setOut]=useState(()=>
    healthy.find(d=>d.deckid===actor) ?? healthy.find(d=>!orders[d.deckid]) ?? healthy[0]);
  const [incoming,setIncoming]=useState<Deck>();
  const planned=orders[out.deckid];
  const reservedBy=(d:Deck)=>active.find(a=>orders[a.deckid]?.swapTarget?.benchDeckid===d.deckid);
  const label=(d:Deck)=>d.character.arena?.label||d.character.name;
  const available=deck.slice(2).some(d=>d.currentStats.hp>0 && !reservedBy(d));
  return <Dialog open onOpenChange={close}>
    <DialogContent className={s.squadDialog}>
      <DialogTitle className={s.squadTitle}><ArrowLeftRight size={20}/>Your squad</DialogTitle>
      <DialogDescription className={s.squadHelp}>
        Pick an active fighter and a reserve. Switching uses the fighter’s action when you press Fight.
      </DialogDescription>
      {[active,deck.slice(2)].map((group,row)=><section key={row}>
        <h3>{row?"Bring in":"Switch out"}</h3>
        <div className={s.choices}>{group.map(d=>{
          const owner=row?reservedBy(d):undefined;
          const selected=d===(row?incoming:out);
          const hp=d.currentStats.hp;
          const stages=Object.entries(d.statStages??{}).map(([k,v])=>v?" "+k+" "+(v>0?"+":"")+v:"").join("");
          return <button key={d.deckid} disabled={hp<=0 || !!owner}
            aria-pressed={selected} onClick={()=>row?setIncoming(d):setOut(d)}>
            <span className={s.member}>
              <span className={s.avatar} style={{backgroundImage:"url("+JSON.stringify(d.character.image)+")"}}/>
              <span><strong>{label(d)}</strong>{hp} / {d.maxHP} HP</span>
              {selected && <Check size={16}/>}
            </span>
            <span className={s.vital}><span style={{width:100*hp/d.maxHP+"%"}}/></span>
            {hp<=0?"Fainted":owner?"Queued for "+label(owner):orders[d.deckid]?.move.name}
            {(d.status || stages) && <span>{d.status}{stages}</span>}
          </button>
        })}</div>
      </section>)}
      <details className={s.abilities}><summary>Squad abilities</summary>
        {deck.map(d=><div key={d.deckid}><strong>{d.character.name}</strong>
          {d.character.abilities.map(a=><p key={a.id}>{a.name} · {a.description||getAbilityDefinition(a.id)?.description}</p>)}
        </div>)}
      </details>
      <div className={s.actions}>
        {planned?.swapTarget && <button onClick={()=>cancel(out.deckid)}>Undo switch</button>}
        <button disabled={!incoming} onClick={()=>incoming && swap(active.indexOf(out),deck.indexOf(incoming)-2)}>
          {incoming?"Queue switch · "+label(out)+" → "+label(incoming):available?"Choose a reserve":"No available reserves"}
        </button>
      </div>
    </DialogContent>
  </Dialog>;
}
