import test from "node:test";
import assert from "node:assert/strict";
import { getLocalCharacters } from "../lib/localDb.ts";
import { parseCommand, readyToConfirm, spokenFighter, spokenMove, spokenTargets, unavailable } from "../lib/battleEngine/voiceCommands.ts";

const roster = getLocalCharacters();
function fighter(id, player = "Player 1") {
  const c = roster.find(c => c.id === id);
  return { player, deckid: player + id, character: { ...c, selectedMoves: c.movePool.slice(0,4) },
    currentStats: { ...c.stats }, maxHP: c.stats.hp };
}

test("voice matches active names and equipped moves, including likely transcriptions", () => {
  const team = [fighter(1), fighter(2)];
  const cmd = parseCommand("Listen, Go Joe use Hollow Purple on the left!");
  assert.equal(cmd.kind, "use");
  assert.equal(cmd.target, "the left");
  const gojo = spokenFighter(cmd.actor, team);
  assert.equal(spokenMove(cmd.move, gojo).id, 17);
  assert.equal(spokenMove("Malevolent Shrine", team[1]).id, 5);
  assert.equal(spokenMove("Melovenent Shrine", team[1]).id, 5);
  assert.equal(spokenMove("Cleave", team[1]), undefined);
  assert.equal(spokenFighter("Akaza", team), undefined);
  assert.equal(parseCommand("Change Gojo's move").actor, "gojo");
  assert.equal(parseCommand("Switch Gojo with Akaza").reserve, "akaza");
});

test("explicit confirmations require all living actions, including swaps", () => {
  const active = [fighter(1),fighter(2)];
  const selected = [{...active[0], actionType:"swap"}];
  assert.equal(readyToConfirm(active, selected), false);
  assert.equal(readyToConfirm(active, [...selected, active[1]]), true);
  active[1].currentStats.hp = 0;
  assert.equal(readyToConfirm(active, selected), true);
  assert.equal(parseCommand("Go!").kind,"confirm");
  for (const text of ["Gojo", "don't go", "go ahead", "Gojo use hollow purple go"]) {
    assert.notEqual(parseCommand(text).kind, "confirm");
  }
});

test("voice targets respect sides, fainted reserves, cooldowns and locks", () => {
  const own = [fighter(8),fighter(2),fighter(6)];
  const foes = [fighter(2,"Player 2"), fighter(7,"Player 2")];
  const [jin, sukuna, naruto] = own;
  const shrine = spokenMove("Malevolent Shrine", sukuna);
  const target = text => spokenTargets(text,sukuna,shrine,own,foes);
  assert.deepEqual(target("both").map(t => t.targetIndex), [0,1]);
  assert.equal(target("right")[0].character.id, 7);
  assert.equal(target("Naruto").length,0);
  assert.equal(unavailable({...sukuna,moveCooldowns:{[shrine.name]:2}},shrine), "That move is on cooldown.");
  const revive = spokenMove("Shadow Extraction", jin);
  naruto.currentStats.hp = 0;
  assert.equal(spokenTargets("Naruto",jin,revive,own,foes)[0].targetIndex,2);
  assert.ok(unavailable({...jin,lockedMoveIds:[21]},revive));
  const dagger = spokenMove("Dagger Rush", jin);
  assert.deepEqual(spokenTargets("Sukuna",jin,dagger,own,foes),[]);
  assert.equal(spokenTargets("enemy Sukuna",jin,dagger,own,foes)[0].player,"Player 2");
});
