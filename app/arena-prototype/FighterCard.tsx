import { useEffect, useRef, useState, type PointerEvent } from "react";
import { X } from "lucide-react";
import BattleCard from "@/components/BattleCard/page";
import type { Deck } from "@/app/types";
import s from "./arena.module.css";

export function useFighterCard(enabled:boolean) {
  const [card,setCard]=useState<Deck & {moveCooldowns?:Record<string,number>}>();
  const dialog=useRef<HTMLDialogElement>(null);
  const press=useRef<{x:number;y:number;timer:number} | null>(null);
  const held=useRef(false);
  function cancel(){
    if(press.current)clearTimeout(press.current.timer);
    press.current=null;
  }
  useEffect(()=>{
    if(!enabled)dialog.current?.close();
    window.addEventListener("blur",cancel);
    return ()=>{cancel();window.removeEventListener("blur",cancel)};
  },[enabled]);
  function open(d:Deck){
    cancel();
    setCard(d);
    dialog.current?.showModal();
  }
  function hold(d:Deck){
    return {
      onPointerDown(e:PointerEvent<HTMLButtonElement>){
        cancel();
        if(!e.isPrimary || e.button!==0)return;
        held.current=false;
        press.current={x:e.clientX,y:e.clientY,timer:window.setTimeout(()=>{
          held.current=true;
          open(d);
        },500)};
      },
      onPointerMove(e:PointerEvent){
        const p=press.current;
        if(p && Math.hypot(e.clientX-p.x,e.clientY-p.y)>10)cancel();
      },
      onPointerUp:cancel,onPointerCancel:cancel,onPointerLeave:cancel,
      onContextMenu:(e:React.MouseEvent)=>e.preventDefault(),
      onClickCapture(e:React.MouseEvent){
        if(held.current && e.detail){e.preventDefault();e.stopPropagation()}
      },
    };
  }
  const panel=<dialog ref={dialog} className={s.inspector} aria-label={card?.character.name+" card"}
    onClose={e=>{if(e.target===e.currentTarget){held.current=false;setCard(undefined)}}}
    onPointerDown={()=>{held.current=false}}
    onClickCapture={e=>{if(held.current && e.detail){e.preventDefault();e.stopPropagation()}}}
    onClick={e=>{if(e.target===e.currentTarget)e.currentTarget.close()}}>
    <div>
      <button aria-label="Close fighter card" className={s.closeCard} onClick={()=>dialog.current?.close()}><X size={20}/></button>
      {card && <BattleCard inspectOnly character={card.copiedAbility?{...card.character,abilities:[card.copiedAbility]}:card.character}
        currentHP={card.currentStats.hp} maxHP={card.maxHP} currentStats={card.currentStats}
        selectedMoves={card.character.selectedMoves} statStages={card.statStages}
        crystalClone={card.crystalClone} substituteHP={card.substituteHP}
        lockedMoveIds={card.lockedMoveIds} moveCooldowns={card.moveCooldowns}/>}
      <p>Tap or hold a move or ability for details</p>
    </div>
  </dialog>;
  return {enabled,open,hold,panel};
}
