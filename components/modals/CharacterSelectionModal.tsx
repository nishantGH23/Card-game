"use client";

import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useRouter } from "next/navigation";
import CharacterCard from "@/components/CharacterCard/page";
import { usePreparation } from "@/context/Preparation";
import { Plus, X } from "lucide-react";

export default function CharacterSelectionModal() {
  const { roster, basePath, scroll, selected, setSelection, builds, edit, confirm, loadError } = usePreparation();
  const router = useRouter();

  function toggleSelect(id: number) {
    setSelection(prev => {
      if (!prev) return prev;
      if (prev.includes(id)) return prev.filter(pick => pick !== id);
      return prev.length < 4 ? [...prev, id] : prev;
    });
  }

  return (
    <Dialog open onOpenChange={open => { if (!open) setSelection(null); }}>
      <DialogContent
        className="fighter-picker !w-[95vw] !max-w-[1250px] max-h-[92vh] flex flex-col bg-gradient-to-b from-[#211b1b] via-[#171618] to-black border border-white/10 shadow-2xl rounded-3xl p-3 sm:p-6 overflow-hidden"
      >
        <DialogHeader className="shrink-0">
          <DialogTitle className="text-2xl sm:text-3xl font-extrabold text-center text-white tracking-tight">
            Choose <em>fighters</em>
          </DialogTitle>
          <p className="text-center text-white/55 mt-1 text-xs sm:text-sm">
            Pick four in order. Tap ! to customize a fighter.
          </p>
        </DialogHeader>

        {/* Scrollable Compact Card Grid */}
        <div className="fighter-grid" ref={node => { if (node) node.scrollTop = scroll.current; }} onScroll={e => { scroll.current = e.currentTarget.scrollTop; }}>
          {loadError && <p role="alert">Could not load fighters. <a href="">Try again</a></p>}
          {!loadError && !roster.length && <p role="status">Loading fighters…</p>}
          {roster.map((char) => {
            const idx = selected.findIndex((c) => c.id === char.id);
            return (
              <CharacterCard
                key={char.id}
                character={char}
                selected={idx !== -1}
                selectionOrder={idx !== -1 ? idx + 1 : undefined}
                equippedMoves={builds[char.id].moves}
                onSelect={toggleSelect}
                onInspect={id => router.push(basePath + "/studio?id=" + id)}
                onSelectionChange={(id, data) => edit(char, { ...builds[id], moves: data.moves })}
              />
            );
          })}
        </div>

        {/* Bottom Dock: Selected Team (X/4) + Confirm Team */}
        <div className="squad-dock shrink-0 flex flex-wrap items-center justify-between gap-4 bg-white/[0.04] border border-white/10 rounded-2xl px-5 py-3">
          <div className="flex items-center gap-4 flex-wrap">
            <span className="text-xs sm:text-sm font-bold tracking-wider uppercase text-white/80">
              Squad {selected.length}/4
            </span>

            <div className="flex items-center gap-2.5">
              {[0, 1, 2, 3].map((slotIdx) => {
                const picked = selected[slotIdx];
                if (!picked) {
                  return (
                    <div
                      key={`slot-${slotIdx}`}
                      className="w-12 h-12 rounded-xl border border-dashed border-white/20 bg-white/[0.02] flex items-center justify-center text-white/30"
                    >
                      <Plus className="w-4 h-4" />
                    </div>
                  );
                }

                return (
                  <button type="button"
                    key={`slot-${slotIdx}`}
                    onClick={() => toggleSelect(picked.id)}
                    title={`Click to remove ${picked.name}`}
                    className="relative group w-12 h-12 rounded-xl overflow-hidden border-2 border-white shadow-[0_0_12px_rgba(255,255,255,0.45)] cursor-pointer"
                  >
                    <img
                      src={picked.image || "/images/landing-bg.png"}
                      alt={picked.name}
                      className="w-full h-full object-cover object-top"
                    />
                    <span className="absolute top-0.5 right-0.5 w-4 h-4 rounded-full bg-white text-black text-[10px] font-extrabold flex items-center justify-center">
                      {slotIdx + 1}
                    </span>
                    <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 flex items-center justify-center transition">
                      <X className="w-4 h-4 text-white" />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <Button
            onClick={confirm}
            disabled={selected.length !== 4}
            className={`px-7 py-5 text-sm sm:text-base font-extrabold tracking-wide uppercase rounded-xl transition-all duration-300 ${
              selected.length === 4
                ? "arena-action shadow-[0_0_24px_rgba(210,72,55,0.65)] hover:scale-105"
                : "bg-white/10 text-white/40 cursor-not-allowed"
            }`}
          >
            Confirm <span className="hidden sm:inline">Team</span>
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
