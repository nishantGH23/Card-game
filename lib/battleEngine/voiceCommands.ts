import type { Deck, Move, SelectedMove, TargetDetails } from "../../app/types";
import { cloneActive, hpMoveFailure, needsNeutralAttack, targetsFaintedFighter } from "./engine";

const clean = (s: string) => s.toLowerCase().replace(/['’]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
const key = (s: string) => clean(s).replaceAll(" ", "");
const aliases: Record<string, string[]> = {
  malevonentshrine: ["malevolentshrine", "melovenentshrine"],
  satorugojo: ["gojoe"],
  sungjinwoo: ["jinwoo", "sung", "jinwu"],
  frieren: ["freeran", "frieran", "freiren"],
  zoltraak: ["zoltrack", "zoltrak"],
  judradjim: ["juradjim"],
  hollowpurple: ["holopurple", "hollowpurpel"],
};

// Allow one transcription error on longer names, never on confirmation words.
function near(a: string, b: string) {
  if (a === b) return true;
  if (Math.min(a.length, b.length) < 5 || Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (a[i] === b[i]) i++;
  return a.slice(i + Number(a.length >= b.length)) === b.slice(i + Number(b.length >= a.length));
}

function match<T>(text: string, items: T[], name: (item: T) => string, fighter = false) {
  const input = key(text);
  const hits = items.filter(item => {
    const full = key(name(item));
    const names = [full, ...(aliases[full] ?? [])];
    if (fighter) names.push(...clean(name(item)).split(" ").filter(s => s.length >= 3));
    return names.some(n => near(input, n));
  });
  return hits.length === 1 ? hits[0] : undefined;
}

export function parseCommand(raw: string) {
  const text = clean(raw).replace(/^listen /, "");
  if (["go", "confirm", "confirm moves", "attack"].includes(text)) return { kind: "confirm" } as const;
  if (text === "listen") return { kind: "listen" } as const;
  if (text === "stop listening") return { kind: "stop" } as const;
  if (text === "cancel") return { kind: "cancel" } as const;
  if (text === "open deck") return { kind: "deck" } as const;
  const change = text.match(/^change (.+?) move$/);
  if (change) return { kind: "change", actor: change[1].replace(/s$/, "") } as const;
  const swap = text.match(/^switch (.+?) (?:with|for|to) (.+)$/);
  if (swap) return { kind: "swap", actor: swap[1], reserve: swap[2] } as const;
  const use = text.match(/^(.+?) (?:use|cast) (.+?)(?: (?:on|against|at) (.+))?$/);
  if (use) return { kind: "use", actor: use[1], move: use[2], target: use[3] } as const;
  return { kind: "target", target: text.replace(/^(on|target|against) /, "") } as const;
}

export const spokenFighter = (text: string, cards: Deck[]) =>
  match(text, cards.filter(c => c.currentStats.hp > 0), c => c.character.name, true);

export function spokenMove(text: string, actor: Deck) {
  const equipped: Move[] = actor.character.selectedMoves?.length
    ? actor.character.selectedMoves : actor.character.movePool.slice(0, 4);
  return match(text, equipped, m => m.name);
}

export function unavailable(card: Deck & { moveCooldowns?: Record<string, number> }, move: Move) {
  if (card.lockedMoveIds?.includes(move.id)) return "Already used this battle.";
  if (card.moveCooldowns?.[move.name]) return "That move is on cooldown.";
  if (needsNeutralAttack(move, card.statStages?.attack)) return "Attack is too low.";
  if (cloneActive(move, card.crystalClone)) return "A clone is already waiting.";
  return hpMoveFailure(move, card.currentStats.hp, card.maxHP, card.substituteHP);
}

export function readyToConfirm(active: Deck[], selected: SelectedMove[]) {
  const alive = active.filter(c => c.currentStats.hp > 0);
  return alive.length > 0 && alive.every(c => selected.some(m => m.deckid === c.deckid && m.player === c.player));
}

export function spokenTargets(text: string, actor: Deck, move: Move, own: Deck[], foes: Deck[]): TargetDetails[] {
  const revive = targetsFaintedFighter(move);
  const slots = (deck: Deck[]) => deck.map((card, targetIndex) => ({ card, targetIndex }))
    .filter(({card, targetIndex}) => card.deckid !== actor.deckid &&
      (revive ? card.currentStats.hp === 0 : targetIndex < 2 && card.currentStats.hp > 0));
  const enemies = slots(foes), allies = slots(own);
  const query = clean(text);
  const multi = move.targetTypes?.some(t => t === "double" || t === "select");
  const choices = /^(my|ally|our) /.test(query) ? allies : /^(enemy|opponent) /.test(query)
    ? enemies : [...enemies, ...allies];
  const name = query.replace(/^(my|ally|our|enemy|opponent) /, "").replace(/^the /, "");
  const chosen = name === "left" || name === "right"
    ? choices.find(s => (choices === allies || s.card.player !== actor.player) && s.targetIndex === Number(name === "right"))
    : name === "ally" && allies.length === 1 ? allies[0]
    : match(name, choices, s => s.card.character.name, true);
  const result = multi && /^(both|both enemies|all enemies)$/.test(query) ? enemies : chosen ? [chosen] : [];
  return result.map(({card, targetIndex}) => ({
    player: card.player, character: card.character, deckid: card.deckid, targetIndex,
  }));
}
