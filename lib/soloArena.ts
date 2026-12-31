import type { Character, Deck, Move, GameState } from "../app/types";
import { resolveLook, type Look } from "./fighterStyle";
import { cloneActive, hpMoveFailure, needsNeutralAttack, targetsFaintedFighter } from "./battleEngine/engine";

export type Squad = {
  player: Deck["player"];
  characters: (Look & {id:number; name:string; moves: Pick<Move,"id"|"name">[]})[];
};

export function prepareArena(roster:Character[],teams:Squad[]):GameState {
  function deck(player:Deck["player"]):Deck[] {
    const picks=teams.find(t=>t.player===player)?.characters;
    if(picks?.length!==4 || new Set(picks.map(p=>p.id)).size!==4) throw Error("Choose four different fighters.");
    return picks.map((pick,index)=>{
      const c=roster.find(c=>c.id===pick.id && c.name===pick.name);
      if(!c?.stats) throw Error("The squad changed. Please select it again.");
      const selectedMoves=pick.moves.map(saved=>c.movePool.find(m=>
        saved.id==null ? m.name===saved.name : m.id===saved.id));
      if(!selectedMoves.length || selectedMoves.length>4 || selectedMoves.some(m=>!m) ||
        new Set(selectedMoves).size!==selectedMoves.length) throw Error("Please update the move loadout.");
      return {
        deckid:(player==="Player 1"?"own-":"bot-")+index,player,
        character:{...c,arena:resolveLook(c.arena,pick).art,image:c.arena?.modalImage||c.image,selectedMoves},
        currentStats:{...c.stats}, maxHP:c.stats.hp,
      };
    });
  }
  return {
    player1Deck:deck("Player 1"),player2Deck:deck("Player 2"),round:1,turn:"Player 1",
    selectedMoves:[],teamsLoaded:true,processingMoves:false,glowingCards:{moveMaker:null,targets:[]},
    faintedPlayer1:{},faintedPlayer2:{},activePlayer1Count:4,activePlayer2Count:4,
  };
}

export function moveBlock(actor:Deck,m:Move,hasFallen:boolean) {
  const cooldown=(actor as Deck & {moveCooldowns?:Record<string,number>}).moveCooldowns?.[m.name];
  if(cooldown) return "Cooldown "+cooldown;
  if(actor.lockedMoveIds?.includes(m.id))return "Already used";
  if(needsNeutralAttack(m,actor.statStages?.attack))return "Attack too low";
  if(cloneActive(m,actor.crystalClone))return "Clone active";
  if(targetsFaintedFighter(m) && !hasFallen)return "No fallen fighters";
  return hpMoveFailure(m,actor.currentStats.hp,actor.maxHP,actor.substituteHP);
}
