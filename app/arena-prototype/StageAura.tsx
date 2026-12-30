import type { CSSProperties } from "react";
import { ChevronsDown, ChevronsUp } from "lucide-react";
import type { BattleLogEntry, StatName } from "@/app/types";
import s from "./StageAura.module.css";

type Updates = NonNullable<BattleLogEntry["stageUpdates"]>;
const labels: Record<StatName,string> = {
  attack:"ATK", defense:"DEF", speed:"SPE", spAttack:"SpA", spDefense:"SpD",
  accuracy:"ACC", evasiveness:"EVA", hp:"HP",
};

function Pulse({up, strength}:{up:boolean; strength:number}) {
  return <span className={s.pulse} data-up={up}>
    <span className={s.seal}>
      <svg viewBox="0 0 100 100" fill="none" stroke="currentColor">
        <circle cx="50" cy="50" r="48" strokeWidth="1.4"/>
        <circle cx="50" cy="50" r="44" strokeDasharray="13 3 2 5" strokeWidth="3"/>
        <circle cx="50" cy="50" r="38" strokeDasharray="1 4"/>
        <path d="M50 14 86 50 50 86 14 50Z M25 25H75V75H25Z"/>
      </svg>
    </span>
    <span className={s.flow}>
      <span className={s.surge}/>
      {[0,1,2].map(i=><span key={i} className={s.orbit} style={{animationDelay:i*85+"ms"}}/>)}
      {[-1,1].map(side=><span className={s.arrows} key={side}
        style={{left:side===1?"86%":"14%"}}><ChevronsUp strokeWidth={3}/></span>)}
      {Array.from({length:12+strength*4},(_,i)=><i key={i} style={{
        left:(4+i*37%93)+"%", bottom:(i*17%24)+"%",
        animationDelay:(i*53%210)+"ms", "--drift":(i*31%29-14)+"px",
      } as CSSProperties}/>)}
    </span>
  </span>;
}

export function StageAura({updates,deckid}:{updates:Updates;deckid:string}) {
  const changes=updates.filter(c=>c.deckid===deckid && c.delta!==0);
  if(!changes.length)return null;
  return <span className={s.aura} aria-hidden="true">
    {[true,false].map(up=>{
      const group=changes.filter(c=>(c.delta>0)===up);
      return group.length>0 && <Pulse key={String(up)} up={up}
        strength={Math.min(3,Math.max(...group.map(c=>Math.abs(c.delta))))}/>;
    })}
    <span className={s.readout}>
      {changes.map(({stat,delta},i)=>{
        const Arrow=delta>0?ChevronsUp:ChevronsDown;
        return <span key={i} data-up={delta>0}>
          <Arrow size={15} strokeWidth={3}/>{labels[stat]} {delta>0?"+":""}{delta}
        </span>;
      })}
    </span>
  </span>;
}
