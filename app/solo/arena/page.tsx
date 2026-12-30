"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { Character, GameState } from "@/app/types";
import { prepareArena, type Squad } from "@/lib/soloArena";
import Arena from "@/app/arena-prototype/Arena";

export default function SoloArena() {
  const [state,setState]=useState<GameState>();
  const [failed,setFailed]=useState(false);
  useEffect(()=>{
    const controller=new AbortController();
    async function load() {
      const teams:Squad[]=JSON.parse(sessionStorage.getItem("soloTeams")||"[]");
      const names=teams.flatMap(t=>t.characters.map(c=>c.name));
      if(!names.length)throw Error("Missing squad");
      const url=process.env.NEXT_PUBLIC_ANDROID==="1"?"/fighters.json":
        "/api/characterByName?names="+encodeURIComponent(names.join(","));
      const response=await fetch(url,{signal:controller.signal,cache:"no-store"});
      if(!response.ok)throw Error("Roster unavailable");
      const roster:Character[]=await response.json();
      if(!controller.signal.aborted)setState(prepareArena(roster,teams));
    }
    load().catch(()=>{if(!controller.signal.aborted)setFailed(true)});
    return ()=>controller.abort();
  },[]);
  if(!state)return <main className="arena-stage grid place-items-center text-white">
    {failed?<Link href="/solo">Squad unavailable. Return to squad selection</Link>:"Loading arena…"}
  </main>;
  return <Arena initial={state}/>;
}
