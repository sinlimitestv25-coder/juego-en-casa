"use client";

import React from "react";
import { Resources } from "@/core-family/types";

interface GameHudProps {
  kidName: string;
  inventory: Resources;
  energyBalance: number;
  playMinutesBalance: number;
  achievementPoints: number;
  onOpenMissions: () => void;
  onSwitchProfile: () => void;
}

export function GameHud({
  kidName,
  inventory,
  energyBalance,
  playMinutesBalance,
  achievementPoints,
  onOpenMissions,
  onSwitchProfile,
}: GameHudProps) {
  const isResting = playMinutesBalance <= 0;

  return (
    <header className="w-full rounded-2xl bg-slate-900/95 border border-slate-800 px-4 py-3 text-slate-100 flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-3">
        <button type="button" onClick={onSwitchProfile} className="rounded-xl bg-slate-800 hover:bg-slate-700 px-3 py-2 text-xs font-medium text-slate-300 transition">
          ← Perfiles
        </button>
        <div>
          <p className="text-sm font-semibold text-white">{kidName}</p>
          <p className="text-xs text-slate-400">{isResting ? "Modo Descanso (sin minutos)" : "Campamento activo"}</p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm">
        <span className="rounded-lg bg-amber-950/80 border border-amber-800/60 px-2.5 py-1.5 text-amber-200">Madera: <strong>{inventory.wood}</strong></span>
        <span className="rounded-lg bg-stone-800 border border-stone-700 px-2.5 py-1.5 text-stone-200">Piedra: <strong>{inventory.stone}</strong></span>
        <span className="rounded-lg bg-emerald-950/80 border border-emerald-800/60 px-2.5 py-1.5 text-emerald-200">Fibra: <strong>{inventory.fiber}</strong></span>
        <span className="rounded-lg bg-sky-950/80 border border-sky-800/60 px-2.5 py-1.5 text-sky-200">Energía: <strong>{energyBalance}</strong></span>
        <span className={`rounded-lg px-2.5 py-1.5 border ${isResting ? "bg-rose-950/80 border-rose-800/60 text-rose-200" : "bg-indigo-950/80 border-indigo-800/60 text-indigo-200"}`}>
          Min: <strong>{playMinutesBalance}</strong>
        </span>
        <span className="rounded-lg bg-purple-950/80 border border-purple-800/60 px-2.5 py-1.5 text-purple-200">Pts: <strong>{achievementPoints}</strong></span>
      </div>

      <button type="button" onClick={onOpenMissions} className="rounded-xl bg-amber-500 hover:bg-amber-400 active:scale-[0.99] px-4 py-2 text-sm font-semibold text-slate-950 transition">
        Misiones
      </button>
    </header>
  );
}
