import { test } from "node:test";
import assert from "node:assert/strict";
import { getRosterCharacters, getLocalCharacters } from "../lib/localDb.ts";
import { equipMove, resolveBuild, resolveLook } from "../lib/fighterStyle.ts";
import { prepareArena } from "../lib/soloArena.ts";

const fighter = getRosterCharacters().find(f => f.movePool.length > 4);

test("Studio swaps equipped slots and replaces a reserve without duplicates", () => {
  const original = resolveBuild(fighter);
  const [a,b,c,d,reserve] = fighter.movePool;
  const swapped = equipMove(original, 1, c);
  assert.deepEqual(swapped.moves, [a,c,b,d]);
  assert.deepEqual(equipMove(swapped, 3, reserve).moves, [a,c,b,reserve]);
  assert.deepEqual(original.moves, [a,b,c,d]);
});

test("Saved IDs use the current roster and recover from stale or duplicate choices", () => {
  const [a,b,c,d] = fighter.movePool;
  const saved = { moveIds: [c.id, -999, c.id, a.id], auraId: "retired", designId: "missing" };
  const build = resolveBuild(fighter, saved);
  assert.deepEqual(build.moves, [c,a,b,d]);
  assert.equal(build.moves[0], c);
  assert.equal(build.designId, undefined);
  assert.equal(build.auraId, undefined);
  assert.deepEqual(resolveBuild(fighter, { moveIds: "invalid" }), resolveBuild(fighter));
});

test("Arena applies a roster outfit and palette only to its owner, even in a mirror match", () => {
  const roster = getLocalCharacters();
  const outfit = { id: "winter", name: "Winter", modelImage: "/winter.webp", facing: "left" };
  roster[0].arena.designs = [outfit];
  const picks = roster.slice(0,4).map(({id,name,movePool}) => ({id,name,moves:movePool.slice(0,4)}));
  const own = structuredClone(picks);
  Object.assign(own[0], { designId: outfit.id, auraId: "jade", modelImage: "/untrusted.webp" });
  const game = prepareArena(roster, [
    {player:"Player 1",characters:own}, {player:"Player 2",characters:picks},
  ]);
  const first = game.player1Deck[0], rival = game.player2Deck[0];
  assert.equal(first.character.arena.modelImage, outfit.modelImage);
  assert.equal(first.character.arena.facing, outfit.facing);
  assert.equal(first.character.arena.color, "#45ffc2");
  assert.deepEqual(first.currentStats, rival.currentStats);
  assert.deepEqual(first.character.selectedMoves, rival.character.selectedMoves);
  assert.notEqual(rival.character.arena.modelImage, outfit.modelImage);
  assert.equal(resolveLook(roster[0].arena, {designId:"missing"}).art, roster[0].arena);
});
