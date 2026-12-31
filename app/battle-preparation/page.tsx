"use client";

import Link from "next/link";
import { Sparks } from "@/components/ArenaFrame";
import { ArrowLeft, Plus, Swords, Bot, UsersRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import CharacterSelectionModal from "@/components/modals/CharacterSelectionModal";
import { usePreparation } from "@/context/Preparation";

export default function BattlePreparation() {
  const { solo, myRole, opponentRole, myTeam, isHost, myReady, opponentReady, bothReady,
    battleStyle, setBattleStyle, goToBattle, handleOpenModal, loadError, selection } = usePreparation();

  return (
    <div className="arena-stage preparation">
      <Sparks/>
      <main className="lineup">
        <div className="lineup-top">
          {solo ? <Link href="/"><ArrowLeft size={18}/> Main menu</Link> : <span>{myRole}</span>}
          <span>{solo ? <Bot/> : <UsersRound/>}{solo ? "Single player" : "Multiplayer"}</span>
        </div>
        <h1>Squad <em>select</em></h1>
        <div className="duel-strip">
          <div>You <small>{myReady ? "Ready" : "Choosing"}</small></div>
          <b>VS</b>
          <div>{solo ? "Arena Bot" : opponentRole} <small>{opponentReady ? "Ready" : "Choosing"}</small></div>
        </div>
        <div className="lineup-cards">
          {[0,1,2,3].map(i => {
            const fighter = myTeam?.characters?.[i];
            return <button key={i} type="button" onClick={handleOpenModal}
              aria-label={"Choose fighters for slot " + (i + 1)}>
              {fighter ? <img src={"image" in fighter ? fighter.image : undefined} alt={fighter.name}/> : <Plus/>}
              <span>0{i+1}</span>
              <strong>{fighter?.name ?? (i < 2 ? "Active" : "Reserve")}</strong>
            </button>;
          })}
        </div>
        <p>{myReady ? "First two fighters start on the field." : "Choose four fighters. Your first two lead the battle."}</p>
        {loadError && <p role="alert">Could not load fighters. <a className="underline" href="">Try again</a></p>}
        <div role="group" aria-label="Battle style" className="mx-auto flex w-fit gap-1 rounded-lg border border-white/20 bg-black/60 p-1">
          {["Arena","Cards"].map(label=>
            <button key={label} type="button" aria-pressed={battleStyle === label}
              className="rounded-md px-4 py-2 text-sm font-bold text-white/80 aria-pressed:bg-[#ff6549] aria-pressed:text-black"
              onClick={()=>setBattleStyle(label)}>{label}</button>)}
        </div>
        <div className="lineup-actions">
          <Button className={myReady ? "adjust-team" : "arena-action"} onClick={handleOpenModal}>
            {myReady ? "Edit squad" : "Select characters"}
          </Button>
          {myReady && (isHost
            ? <Button className="arena-action" disabled={!bothReady} onClick={goToBattle}>
                <Swords/>{bothReady ? "Start battle" : "Waiting for rival"}
              </Button>
            : <span role="status">Waiting for host</span>)}
        </div>
      </main>

      {selection && <CharacterSelectionModal />}
    </div>
  );
}
