"use client";

import { useEffect, useRef, useState, type PointerEvent, type MouseEvent } from "react";
import { Sparkles, Swords, X } from "lucide-react";
import { TypeBadge } from "@/components/CombatType";
import { getAbilityDefinition, resolveAbilityId } from "@/lib/constants/abilities";
import type { Move } from "@/app/types";

type Skill = Pick<Move, "name" | "description" | "combatType" | "cooldown"> & {
  power?: number;
  accuracy?: number;
};
type Ability = { id?: string; name: string; description?: string };
type Detail = { item: Skill; ability: boolean; note?: string };

export function useEffectReader(inspectOnly = false) {
  const [detail, setDetail] = useState<Detail | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const press = useRef<{ x: number; y: number; timer: number } | null>(null);
  const held = useRef(false);

  function cancel() {
    if (press.current) window.clearTimeout(press.current.timer);
    press.current = null;
  }

  useEffect(() => {
    window.addEventListener("blur", cancel);
    return () => {
      cancel();
      window.removeEventListener("blur", cancel);
    };
  }, []);

  // Mobile browsers may send the release click to the original row, the
  // backdrop or even the close button that appeared under the finger.
  function suppressRelease(e: MouseEvent) {
    if (held.current && e.detail !== 0) {
      e.preventDefault();
      e.stopPropagation();
      held.current = false;
    }
  }

  function bind(data: Detail) {
    function open() {
      setDetail(data);
      dialog.current?.showModal();
    }
    return {
      ...(inspectOnly && {
        role: "button", tabIndex: 0,
        onKeyDown(e: React.KeyboardEvent) {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            open();
          }
        },
      }),
      "data-effect-reader": true,
      onPointerDown(e: PointerEvent<HTMLElement>) {
        cancel();
        if (!e.isPrimary || e.button !== 0) return;
        held.current = false;
        const timer = window.setTimeout(() => {
          press.current = null;
          held.current = true;
          open();
        }, 500);
        press.current = { x: e.clientX, y: e.clientY, timer };
      },
      onPointerMove(e: PointerEvent<HTMLElement>) {
        const p = press.current;
        if (p && Math.hypot(e.clientX - p.x, e.clientY - p.y) > 10) cancel();
      },
      onPointerUp: cancel,
      onPointerCancel: cancel,
      onPointerLeave: cancel,
      onContextMenu(e: MouseEvent) { e.preventDefault(); },
      onClickCapture(e: MouseEvent) {
        suppressRelease(e);
        if (inspectOnly && !e.defaultPrevented) {
          e.stopPropagation();
          open();
        }
      },
    };
  }

  const item = detail?.item;
  const Icon = detail?.ability ? Sparkles : Swords;
  const panel = (
    <dialog ref={dialog} aria-label={item?.name} onClose={() => setDetail(null)}
      onPointerDown={() => { held.current = false; }}
      onClickCapture={suppressRelease}
      onClick={e => {
        e.stopPropagation();
        if (e.target === e.currentTarget) e.currentTarget.close();
      }}
      className="fixed inset-0 m-auto w-[min(90vw,23rem)] max-h-[85dvh] overflow-auto overscroll-contain rounded-xl border border-white/15 bg-[#19171c] p-0 text-left text-white shadow-2xl backdrop:bg-black/70 pointer-events-auto">
      {item && <div className="relative border-t-2 p-5" style={{borderColor: detail.ability ? "#ffc65c" : "#ff604b"}}>
        <button type="button" aria-label="Close details" onClick={() => dialog.current?.close()}
          className="absolute right-1 top-1 grid size-11 place-items-center text-white/80"><X size={20}/></button>
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest">
          <Icon size={16} color={detail.ability ? "#ffc65c" : "#ff604b"}/>
          {detail.ability ? "Ability" : "Move"} <TypeBadge value={item.combatType}/>
        </div>
        <h2 className="mt-3 text-xl font-black leading-tight">{item.name}</h2>
        <p className="mt-2 text-base font-normal leading-relaxed text-white/90">{item.description || "No description available."}</p>
        {!detail.ability && <div className="mt-4 flex flex-wrap gap-3 border-t border-white/15 pt-3 text-sm font-semibold">
          {!!item.power && <span>Power {item.power}</span>}
          {item.accuracy !== undefined && <span>{item.accuracy ? `Accuracy ${item.accuracy}%` : "Always hits"}</span>}
          <span>{item.cooldown ? `Cooldown ${item.cooldown}t` : "No cooldown"}</span>
        </div>}
        {detail.note && <p className="mt-3 text-sm text-amber-300">{detail.note}</p>}
      </div>}
    </dialog>
  );
  return {
    panel,
    move: (item: Skill, note?: string) => bind({ item, ability: false, note }),
    ability: (a: Ability) => bind({ ability: true, item: {
      name: a.name, description: a.description?.trim() || getAbilityDefinition(resolveAbilityId(a))?.description,
    }}),
  };
}
