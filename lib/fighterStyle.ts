import type { BaseStats, Character, Move } from "../app/types";

export type RosterFighter = Omit<Character, "baseStats" | "stats" | "movePool"> & {
  description?: string;
  stats: Required<BaseStats>;
  movePool: RosterMove[];
};
export type RosterMove = Move & { type: string };
export type Look = { designId?: string; auraId?: string };
export type Build = Look & { moves: RosterMove[] };

export const auras = [
  { id: "ember", name: "Ember", color: "#ff5346" },
  { id: "solar", name: "Solar", color: "#ffbf46" },
  { id: "jade", name: "Jade", color: "#45ffc2" },
  { id: "frost", name: "Frost", color: "#56d5ff" },
  { id: "nova", name: "Nova", color: "#c479ff" },
];

// Only accept IDs from a saved profile or a remote squad. The roster owns the art.
export function resolveLook(arena: Character["arena"], look: Look) {
  const design = arena?.designs?.find(d => d.id === look.designId);
  const aura = auras.find(a => a.id === look.auraId);
  const art = design ? { ...arena, modelImage: design.modelImage, facing: design.facing ?? arena?.facing } : arena;
  return { design, aura, art: aura ? { ...art, color: aura.color, customAura: true } : art };
}

export function resolveBuild(fighter: RosterFighter, saved?: Look & { moveIds?: number[] }): Build {
  const { design, aura } = resolveLook(fighter.arena, saved ?? {});
  const moves: RosterMove[] = [];
  if (Array.isArray(saved?.moveIds)) {
    for (const id of saved.moveIds.slice(0, 4)) {
      const move = fighter.movePool.find(m => m.id === id);
      if (move && !moves.includes(move)) moves.push(move);
    }
  }
  for (const move of fighter.movePool) {
    if (moves.length === 4) break;
    if (!moves.includes(move)) moves.push(move);
  }
  return { moves, designId: design?.id, auraId: aura?.id };
}

export function equipMove(build: Build, slot: number, move: RosterMove): Build {
  const moves = [...build.moves];
  const previous = moves.findIndex(m => m.id === move.id);
  if (previous !== -1) moves[previous] = moves[slot];
  moves[slot] = move;
  return { ...build, moves };
}

const key = (id: number) => "anime-clash:studio:v1:" + id;

export function readBuild(fighter: RosterFighter): Build {
  try {
    const saved = JSON.parse(localStorage.getItem(key(fighter.id)) ?? "null");
    if (saved?.name === fighter.name) return resolveBuild(fighter, saved);
  } catch { /* Storage may be unavailable or contain an old, unreadable value. */ }
  return resolveBuild(fighter);
}

export function saveBuild(fighter: RosterFighter, build: Build) {
  try {
    localStorage.setItem(key(fighter.id), JSON.stringify({
      name: fighter.name, moveIds: build.moves.map(m => m.id),
      designId: build.designId, auraId: build.auraId,
    }));
    return true;
  } catch {
    return false;
  }
}
