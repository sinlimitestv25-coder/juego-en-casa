"use client";

import React, { useEffect, useRef, useState } from "react";
import { BUILD_ITEMS_LIST, canAffordBuild } from "@/game-engine/buildCatalog";
import { GridCampEngine } from "@/game-engine/gridEngine";
import { BuildItemId, PlacedTile, Resources } from "@/core-family/types";

interface WorldCanvasProps {
  gridSize?: number;
  inventory: Resources;
  energyBalance: number;
  playMinutesBalance: number;
  tiles: PlacedTile[];
  onTilePlaced: (tile: PlacedTile, nextInventory: Resources, nextEnergy: number) => void;
}

export function WorldCanvas({
  gridSize = 14,
  inventory,
  energyBalance,
  playMinutesBalance,
  tiles,
  onTilePlaced,
}: WorldCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<GridCampEngine | null>(null);
  const onTilePlacedRef = useRef(onTilePlaced);
  onTilePlacedRef.current = onTilePlaced;

  const [selectedItemId, setSelectedItemId] = useState<BuildItemId | null>("path");
  const [selectedCell, setSelectedCell] = useState<{ x: number; y: number }>({ x: 7, y: 7 });
  const [feedback, setFeedback] = useState<string | null>(null);

  const isResting = playMinutesBalance <= 0;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const engine = new GridCampEngine(
      canvas,
      { gridSize, selectedItemId, inventory, energyBalance, playMinutesBalance, tiles },
      {
        onSelectCell: (x, y) => {
          setSelectedCell({ x, y });
          setFeedback(null);
        },
        onPlaceTile: (tile, nextInventory, nextEnergy) => {
          setFeedback(null);
          onTilePlacedRef.current(tile, nextInventory, nextEnergy);
        },
        onFeedback: (msg) => setFeedback(msg),
      }
    );

    engineRef.current = engine;
    return () => {
      engine.destroy();
      engineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gridSize]);

  useEffect(() => {
    engineRef.current?.updateState({ selectedItemId, inventory, energyBalance, playMinutesBalance, tiles });
  }, [selectedItemId, inventory, energyBalance, playMinutesBalance, tiles]);

  return (
    <section className="w-full flex flex-col gap-3">
      <div className="relative w-full overflow-hidden rounded-2xl border border-slate-800 bg-slate-950">
        <canvas ref={canvasRef} className="block w-full touch-none select-none cursor-pointer" />

        {isResting && (
          <div className="mx-3 mb-3 rounded-xl bg-slate-900/95 border border-amber-500/40 px-4 py-3 text-xs sm:text-sm text-amber-200">
            <strong>Modo Descanso:</strong> se acabaron tus minutos activos. Completá tareas de hogar o estudio para sumar energía y minutos.
          </div>
        )}

        {feedback && !isResting && (
          <div className="mx-3 mb-3 rounded-xl bg-rose-950/90 border border-rose-700/60 px-4 py-2 text-xs sm:text-sm text-rose-200">
            {feedback}
          </div>
        )}
      </div>

      <div className="rounded-2xl bg-slate-900/95 border border-slate-800 p-3">
        <div className="mb-2 flex items-center justify-between text-xs text-slate-400">
          <span>Celda elegida: ({selectedCell.x}, {selectedCell.y})</span>
          <span>Tocá una celda para colocar o mover</span>
        </div>

        <div className="flex gap-2 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setSelectedItemId(null)}
            className={`shrink-0 rounded-xl px-3.5 py-2 text-xs sm:text-sm font-medium border transition ${
              selectedItemId === null ? "bg-sky-500 text-slate-950 border-sky-400" : "bg-slate-800 text-slate-200 border-slate-700 hover:bg-slate-700"
            }`}
          >
            Mover / Mirar
          </button>

          {BUILD_ITEMS_LIST.map((item) => {
            const check = canAffordBuild(item, inventory, energyBalance, playMinutesBalance, isResting);
            const isSelected = selectedItemId === item.id;

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setSelectedItemId(item.id);
                  setFeedback(check.ok ? null : check.reason ?? null);
                }}
                className={`shrink-0 rounded-xl px-3.5 py-2 text-left border transition ${
                  isSelected
                    ? "bg-amber-400 text-slate-950 border-amber-300"
                    : check.ok
                    ? "bg-slate-800 text-slate-100 border-slate-700 hover:bg-slate-700"
                    : "bg-slate-900/60 text-slate-500 border-slate-800"
                }`}
              >
                <div className="text-xs sm:text-sm font-semibold">{item.label}</div>
                <div className="text-[11px] opacity-85">
                  {[
                    item.cost.wood ? `${item.cost.wood}M` : null,
                    item.cost.stone ? `${item.cost.stone}P` : null,
                    item.cost.fiber ? `${item.cost.fiber}F` : null,
                    `${item.energyCost}E`,
                  ].filter(Boolean).join(" · ")}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
