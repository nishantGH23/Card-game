// node --import tsx scripts/simulate-balance.mjs [matches] [seed]
import { createBotTeam, botActions, botReplacements } from "../lib/battleEngine/bot.ts";
import { processTurn, replaceFainted, triggerBattleStartSwitchIns } from "../lib/battleEngine/engine.ts";
import { getLocalCharacters } from "../lib/localDb.ts";

const matches = Number(process.argv[2] ?? 10000);
let seed = Number(process.argv[3] ?? 324);
if (!Number.isSafeInteger(matches) || matches < 1 || !Number.isInteger(seed) || seed < 1 || seed >= 2147483647) {
  throw new Error("Use a positive match count and a seed between 1 and 2147483646.");
}
const roster = getLocalCharacters();
const stats = new Map(roster.map(c => [c.id, { fighter: c.name, games: 0, wins: 0 }]));
function team(player) {
  return createBotTeam(roster).characters.map(({ id, moves }) => {
    const fighter = roster.find(c => c.id === id);
    const selectedMoves = moves.map(m => fighter.movePool.find(entry => entry.id === m.id));
    return { player, deckid: player + id, maxHP: fighter.stats.hp, currentStats: fighter.stats,
      character: { ...fighter, selectedMoves } };
  });
}

let draws = 0, capped = 0;
const random = Math.random;
try {
  // Seed both the bot and the engine in this standalone process.
  Math.random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  for (let i = 0; i < matches; i++) {
    const player1Deck = team("Player 1"), player2Deck = team("Player 2");
    let { newState: state } = triggerBattleStartSwitchIns({ player1Deck, player2Deck, round: 1 });
    while (state.phase !== "GAME_OVER" && state.round <= 150) {
      if (state.phase === "REPLACING") {
        state = replaceFainted(state, botReplacements(state.player1Deck), botReplacements(state.player2Deck)).newState;
        continue;
      }
      const first = botActions({ ...state, player1Deck: state.player2Deck, player2Deck: state.player1Deck });
      state = processTurn(state, [...first, ...botActions(state)]).newState;
    }
    if (state.phase !== "GAME_OVER") { capped++; continue; }
    if (!state.winner) { draws++; continue; }
    // Exclude mirrors so a fighter cannot earn a win and a loss in the same game.
    for (const card of [...player1Deck, ...player2Deck]) {
      const opponents = card.player === "Player 1" ? player2Deck : player1Deck;
      if (opponents.some(c => c.character.id === card.character.id)) continue;
      const row = stats.get(card.character.id);
      row.games++;
      if (card.player === state.winner) row.wins++;
    }
  }
} finally {
  Math.random = random;
}
console.log({ matches, draws, capped });
console.table([...stats.values()].map(row => ({ ...row,
  winRate: row.games ? (100 * row.wins / row.games).toFixed(1) + "%" : "—" })));
