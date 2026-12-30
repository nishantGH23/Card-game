import {test} from "node:test";
import assert from "node:assert/strict";
import {existsSync} from "node:fs";
import {getLocalCharacters} from "../lib/localDb.ts";
import {prepareArena,moveBlock} from "../lib/soloArena.ts";
import {processTurn,triggerBattleStartSwitchIns,replaceFainted,replacementSlots} from "../lib/battleEngine/engine.ts";
import {switchAction,botActions} from "../lib/battleEngine/bot.ts";

const fighters=getLocalCharacters();
test("Domain openings pair the caster portrait with its field",()=>{
  for(const [id,key,art] of [[1,"infinite_void","void"],[2,"malevolent_shrine","shrine"]]){
    const move=fighters.find(c=>c.id===id).movePool.find(m=>m.animation===key);
    assert.equal(move.arena.animation,key);
    assert.equal(move.arena.background,"/arena-prototype/"+art+".webp");
    assert.deepEqual(move.arena.poses,["/arena-prototype/"+art+"-seal.webp"]);
    assert.ok(existsSync("public"+move.arena.poses[0]));
  }
});
test("Serious Punch keeps its card cue and loads the two arena poses in order",()=>{
  const move=fighters.find(c=>c.id===9).movePool.find(m=>m.id===39);
  assert.equal(move.animation,"serious_punch");
  assert.equal(move.arena.animation,move.animation);
  assert.deepEqual(move.arena.poses,[
    "/arena-prototype/saitama-windup.webp","/arena-prototype/saitama-strike.webp",
  ]);
});
test("Bajrang Gun keeps its card cue and loads the airborne pose before the fist",()=>{
  const move=fighters.find(c=>c.id===7).movePool.find(m=>m.id===32);
  assert.equal(move.animation,"giant_punch");
  assert.equal(move.arena.animation,move.animation);
  assert.deepEqual(move.arena.poses,[
    "/arena-prototype/bajrang-rise.webp","/arena-prototype/bajrang-fist.webp",
  ]);
});
test("Demon Kick retains its card cue and loads the crouch before the kick",()=>{
  const move=fighters.find(c=>c.id===11).movePool.find(m=>m.id===51);
  assert.equal(move.animation,"demon_kick");
  assert.equal(move.arena.animation,move.animation);
  assert.deepEqual(move.arena.poses,[
    "/arena-prototype/nezuko-crouch.webp","/arena-prototype/nezuko-kick.webp",
  ]);
});
test("Frieren's arena spells keep separate poses and the original card cues",()=>{
  const pool=fighters.find(c=>c.id===12).movePool;
  for(const [id,spell] of [[55,"zoltraak"],[56,"judradjim"]]){
    const move=pool.find(m=>m.id===id);
    assert.equal(move.animation,spell);
    assert.equal(move.arena.animation,spell);
    assert.deepEqual(move.arena.poses,["/arena-prototype/"+spell+".webp"]);
  }
});
test("Arctic Execution loads Doma's fan pose and retains its card cue",()=>{
  const move=fighters.find(c=>c.id===4).movePool.find(m=>m.id===36);
  assert.equal(move.animation,"ice_fan");
  assert.equal(move.arena.animation,"ice_fan");
  assert.deepEqual(move.arena.poses,["/arena-prototype/doma-fan.webp"]);
});
test("Akaza's arena poses match the cast and strike cues",()=>{
  const pool=fighters.find(c=>c.id===3).movePool;
  const compass=pool.find(m=>m.animation==="compass_needle");
  const punch=pool.find(m=>m.animation==="annihilation_type");
  assert.equal(compass.arena.animation,compass.animation);
  assert.equal(punch.arena.animation,punch.animation);
  assert.equal(compass.arena.poses.length,1);
  assert.equal(punch.arena.poses.length,2);
  assert.equal(compass.arena.poses[0],punch.arena.poses[0]);
  assert.notEqual(punch.arena.poses[0],punch.arena.poses[1]);
});
const teams=["Player 1","Player 2"].map(player=>({
  player,characters:[1,6,2,7].map(id=>{
    const c=fighters.find(f=>f.id===id);
    return {id,name:c.name,moves:c.movePool.slice(-4).map(({id,name})=>({id,name}))};
  })
}));
test("opposing copies of a fighter keep separate identities and selected loadouts",()=>{
  const state=prepareArena(fighters,teams);
  assert.equal(new Set([...state.player1Deck,...state.player2Deck].map(c=>c.deckid)).size,8);
  assert.deepEqual(state.player1Deck[0].character.selectedMoves.map(m=>m.id),teams[0].characters[0].moves.map(m=>m.id));
  assert.equal(state.player1Deck[1].maxHP,fighters.find(c=>c.id===6).stats.hp);
  const invalid=structuredClone(teams);
  invalid[0].characters[0].moves[0].id=999999;
  assert.throws(()=>prepareArena(fighters,invalid),/loadout/);
});
test("optional visuals leave engine damage, turn order, switches and messages unchanged",t=>{
  t.mock.method(Math,"random",()=>.36);
  const strip=data=>JSON.parse(JSON.stringify(data,(k,v)=>k==="arena"?undefined:v));
  function simulate(roster) {
    const state=triggerBattleStartSwitchIns(prepareArena(roster,teams)).newState;
    const [actor]=state.player1Deck, [enemy]=state.player2Deck;
    const attack={deckid:actor.deckid,moveMaker:actor.character,player:actor.player,
      move:actor.character.selectedMoves.find(m=>m.id===17),
      targets:[{deckid:enemy.deckid,character:enemy.character,targetIndex:0,player:enemy.player}]};
    const {newState,log}=processTurn(state,[attack,switchAction(state.player1Deck,1,0),...botActions(state)]);
    assert.equal(newState.player1Deck[1].deckid,"own-2");
    assert.ok(log.some(e=>e.hpUpdates?.length));
    return {log:log.map(e=>[e.message,e.hpUpdates,e.type]),field:newState.field,
      decks:[newState.player1Deck,newState.player2Deck].flat().map(d=>[d.deckid,d.currentStats,d.statStages,d.moveCooldowns])};
  }
  assert.deepEqual(simulate(fighters),simulate(strip(fighters)));
});
test("arena supports forced reserves and move restrictions",()=>{
  const state=triggerBattleStartSwitchIns(prepareArena(fighters,teams)).newState;
  const card=state.player1Deck[0],move=card.character.selectedMoves[0];
  assert.ok(moveBlock({...card,lockedMoveIds:[move.id]},move,true));
  assert.ok(moveBlock({...card,moveCooldowns:{[move.name]:1}},move,true));
  card.currentStats.hp=0;card.currentHP=0;state.phase="REPLACING";
  assert.deepEqual(replacementSlots(state.player1Deck),[0]);
  const result=replaceFainted(state,["own-3"],[]);
  assert.equal(result.newState.player1Deck[0].deckid,"own-3");
  assert.equal(result.newState.round,state.round);
});
test("bundled arena images exist and loadouts reference real definitions",()=>{
  for(const c of fighters){
    const paths=[c.arena?.modalImage,c.arena?.modelImage,...c.movePool.flatMap(m=>[m.arena?.background,...(m.arena?.poses??[])])];
    for(const path of paths)if(path?.startsWith("/"))assert.ok(existsSync("public"+path),path);
  }
});
