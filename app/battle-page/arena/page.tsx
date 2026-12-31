"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useSocketContext } from "@/context/SocketContext";
import type { BattleLogEntry, GameState, PlayerType, SelectedMove } from "@/app/types";
import type { BattleNote } from "@/socket-server/src/battleEngine/playback";
import { prepareArena, type Squad } from "@/lib/soloArena";
import { portrait } from "@/lib/portrait";
import Arena from "@/app/arena-prototype/Arena";

type Packet = {
  roomId:string;
  state:GameState;
  history?:BattleNote[];
  serverTime:number;
  confirmed:Record<PlayerType,boolean>;
  playback?:{before:GameState;log:BattleLogEntry[];startsAt:number;endsAt:number};
};
export type OnlineMatch = {
  role:PlayerType;
  packet:Packet & {offset:number};
  names:Partial<Record<PlayerType,string>>;
  waiting:boolean;
  submit:(round:number,moves:SelectedMove[])=>void;
  replace:(round:number,ids:string[])=>void;
};

function localize(decks:Pick<GameState,"player1Deck"|"player2Deck">){
  for(const d of [...decks.player1Deck,...decks.player2Deck]){
    d.character=portrait(d.character,"local");
  }
}

export default function OnlineArena(){
  const {socket,myRoomId:roomId,playerMap,connected}=useSocketContext();
  const assigned=playerMap[socket?.id??""];
  const [lastRole,setLastRole]=useState<PlayerType>();
  useEffect(()=>{if(assigned)setLastRole(assigned)},[assigned]);
  const role=assigned??lastRole;
  const [names,setNames]=useState<OnlineMatch["names"]>({});
  const [packet,setPacket]=useState<OnlineMatch["packet"]>();
  const [waiting,setWaiting]=useState(false);
  const [error,setError]=useState("");
  const sent=useRef(false);
  useEffect(()=>{
    if(!socket || !roomId || !role)return;
    const controller=new AbortController();
    let offset:number|undefined;
    let latest=0;
    const ended=()=>setError("This room is no longer available.");
    const players=(list:{player:PlayerType;name:string}[])=>{
      if(list.length<2)return ended();
      setNames(Object.fromEntries(list.map(p=>[p.player,p.name])));
    };
    const left=(data:{players:{player:PlayerType;name:string}[]})=>players(data.players);
    const receive=(p:Packet)=>{
      if(p.roomId!==roomId || p.serverTime<latest)return;
      latest=p.serverTime;
      sent.current=p.confirmed[role];
      setWaiting(sent.current);
      localize(p.state);
      if(p.playback){
        localize(p.playback.before);
        for(const e of p.playback.log)if(e.deckUpdates)localize(e.deckUpdates);
      }
      setPacket(prev=>{
        // Rejoining or foregrounding must not replay the same turn or erase draft actions.
        if(prev && prev.state.round===p.state.round && prev.state.phase===p.state.phase &&
          (prev.playback?.startsAt===p.playback?.startsAt || (!p.playback && prev.playback && p.serverTime>=prev.playback.endsAt)))return prev;
        return {...p,offset:offset??p.serverTime-Date.now()};
      });
    };
    const sync=()=>{
      if(!socket.connected)return;
      socket.emit("getPlayerData",roomId);
      const start=Date.now();
      socket.emit("getBattleState",roomId,(now:number)=>{offset=now-(start+Date.now())/2});
    };
    socket.on("battleState",receive);
    socket.on("getPlayerData",players);
    socket.on("playerLeft",left);
    socket.on("battleUnavailable",ended);
    socket.on("connect",sync);
    const visible=()=>{if(!document.hidden)sync()};
    document.addEventListener("visibilitychange",visible);
    sync();
    async function start(){
      const teams:Squad[]=JSON.parse(sessionStorage.getItem("arenaTeams")??"[]");
      const names=teams.flatMap(team=>team.characters.map(c=>c.name));
      const res=await fetch(process.env.NEXT_PUBLIC_ANDROID==="1"?"/fighters.json":
        "/api/characterByName?names="+encodeURIComponent(names.join(",")),{signal:controller.signal,cache:"no-store"});
      if(!res.ok)throw Error();
      const state=prepareArena(await res.json(),teams);
      for(const d of [...state.player1Deck,...state.player2Deck]){
        d.character=portrait(d.character,"web");
      }
      if(!controller.signal.aborted)socket?.emit("battleStart",{roomId,snapshot:state});
    }
    if(role==="Player 1")start().catch(()=>{if(!controller.signal.aborted)setError("Could not load the selected squads.")});
    return ()=>{
      controller.abort();
      socket.off("battleState",receive);
      socket.off("getPlayerData",players);
      socket.off("playerLeft",left);
      socket.off("battleUnavailable",ended);
      socket.off("connect",sync);
      document.removeEventListener("visibilitychange",visible);
    };
  },[socket,role,roomId]);
  if(!roomId || error || !packet || !role)return <main className="arena-stage grid place-items-center text-white">
    {error || !roomId ? <div>{error || "Join a room to play."} <Link className="underline" href="/">Home</Link></div>:"Waiting for both squads…"}
  </main>;
  function send(event:string,data:{round:number;moves?:SelectedMove[];ids?:string[]}){
    if(sent.current || !socket?.connected)return;
    sent.current=true;
    setWaiting(true);
    socket.emit(event,{roomId,...data});
  }
  return <Arena initial={packet.playback?.before??packet.state} online={{
    packet,role,names,waiting:waiting||!connected,
    submit:(round,moves)=>send("playerConfirmMoves",{round,moves}),
    replace:(round,ids)=>send("replaceFainted",{round,ids}),
  }}/>;
}

