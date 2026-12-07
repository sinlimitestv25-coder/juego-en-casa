"use client";

import React, { useState } from "react";
import { PROJECT_BLUEPRINTS, PROJECT_BLUEPRINTS_LIST } from "@/game-engine/projectCatalog";
import { ActiveProjectInstance, ProjectBlueprintId } from "@/core-family/projectTypes";
import {
  contributeResourcesToProject,
  getCurrentProjectStage,
  getRemainingForCurrentStage,
} from "@/core-family/projectEngine";
import { Resources } from "@/core-family/types";

interface ProjectsDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  selectedCell: { x: number; y: number };
  inventory: Resources;
  activeProjects: ActiveProjectInstance[];
  onPlaceBlueprint: (blueprintId: ProjectBlueprintId, x: number, y: number) => void;
  onContributeProject: (
    instanceId: string,
    nextProject: ActiveProjectInstance,
    nextInventory: Resources,
    earnedPoints: number,
    summaryText: string
  ) => void;
}

export function ProjectsDrawer({
  isOpen,
  onClose,
  selectedCell,
  inventory,
  activeProjects,
  onPlaceBlueprint,
  onContributeProject,
}: ProjectsDrawerProps) {
  const [tab, setTab] = useState<"active" | "blueprints">("active");
  const [notice, setNotice] = useState<string | null>(null);

  if (!isOpen) return null;

  function handleDeposit(project: ActiveProjectInstance) {
    const res = contributeResourcesToProject(project, inventory);
    if (!res) {
      setNotice("No tenés materiales que falten en la etapa actual de este proyecto.");
      return;
    }

    const title = PROJECT_BLUEPRINTS[project.blueprintId]?.title ?? "Proyecto";
    const msg = res.projectCompleted
      ? `¡Completaste "${title}"! Ganaste +${res.earnedPoints} pts.`
      : res.stageCompleted
      ? `¡Etapa lista en "${title}"! Ganaste +${res.earnedPoints} pts.`
      : `Aportaste materiales a "${title}".`;

    setNotice(msg);
    onContributeProject(project.instanceId, res.updatedProject, res.nextInventory, res.earnedPoints, msg);
  }

  const tabCls = (active: boolean) =>
    `rounded-xl px-3.5 py-2 text-xs font-semibold border transition ${
      active ? "bg-amber-400 text-slate-950 border-amber-300" : "bg-slate-800 text-slate-300 border-slate-700"
    }`;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/75 backdrop-blur-sm">
      <aside className="relative h-full w-full max-w-md overflow-y-auto bg-slate-900 border-l border-slate-800 p-4 sm:p-5 text-slate-100 flex flex-col gap-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold text-white">Planos y Proyectos</h2>
            <p className="text-xs text-slate-400">Elegí metas por etapas y depositá materiales cuando puedas.</p>
          </div>
          <button type="button" onClick={onClose} className="rounded-xl bg-slate-800 hover:bg-slate-700 px-3 py-2 text-xs font-semibold text-slate-200">
            Cerrar
          </button>
        </div>

        <div className="flex gap-2">
          <button type="button" onClick={() => { setNotice(null); setTab("active"); }} className={tabCls(tab === "active")}>
            En curso ({activeProjects.length})
          </button>
          <button type="button" onClick={() => { setNotice(null); setTab("blueprints"); }} className={tabCls(tab === "blueprints")}>
            Nuevos planos
          </button>
        </div>

        <div className="rounded-xl bg-slate-950/80 border border-slate-800 px-3 py-2 text-xs text-slate-300 flex flex-wrap gap-3">
          <span>
            Tu inventario: <strong>{inventory.wood}M</strong> · <strong>{inventory.stone}P</strong> · <strong>{inventory.fiber}F</strong>
          </span>
          <span className="text-slate-400">Celda: ({selectedCell.x}, {selectedCell.y})</span>
        </div>

        {notice && (
          <div className="rounded-xl bg-emerald-950/70 border border-emerald-700/60 px-3.5 py-2.5 text-xs text-emerald-200">{notice}</div>
        )}

        {tab === "active" ? (
          <div className="space-y-3 flex-1">
            {activeProjects.length === 0 ? (
              <div className="rounded-2xl bg-slate-950/70 border border-slate-800 p-4 text-sm text-slate-400 space-y-2">
                <p>Todavía no colocaste ningún plano en tu campamento.</p>
                <button type="button" onClick={() => setTab("blueprints")} className="rounded-xl bg-amber-500 hover:bg-amber-400 px-3.5 py-2 text-xs font-semibold text-slate-950">
                  Ver planos disponibles
                </button>
              </div>
            ) : (
              activeProjects.map((proj) => {
                const bp = PROJECT_BLUEPRINTS[proj.blueprintId];
                const totalStages = bp?.stages.length ?? 1;
                const currentStageDef = getCurrentProjectStage(proj);
                const remaining = getRemainingForCurrentStage(proj);
                const pct = proj.completed ? 100 : Math.round((proj.currentStage / totalStages) * 100);

                return (
                  <div key={proj.instanceId} className="rounded-2xl bg-slate-950/85 border border-slate-800 p-4 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-bold text-white">{bp?.title ?? proj.blueprintId}</h3>
                        <p className="text-xs text-slate-400">
                          Ubicación: ({proj.x}, {proj.y}) · Etapa{" "}
                          {proj.completed ? `${totalStages}/${totalStages}` : `${proj.currentStage + 1}/${totalStages}`}
                        </p>
                      </div>
                      <span className="rounded-lg bg-slate-800 px-2 py-1 text-xs font-semibold text-amber-300">{pct}%</span>
                    </div>

                    <div className="h-2 w-full rounded-full bg-slate-800 overflow-hidden">
                      <div className="h-full bg-amber-400 transition-all" style={{ width: `${pct}%` }} />
                    </div>

                    {proj.completed ? (
                      <p className="text-xs font-semibold text-emerald-300">Proyecto completado en el campamento.</p>
                    ) : (
                      <>
                        <div className="text-xs text-slate-300 space-y-1">
                          <p className="font-medium text-white">Etapa actual: {currentStageDef?.label}</p>
                          <p className="text-slate-400">
                            Falta aportar: {remaining.wood} Madera · {remaining.stone} Piedra · {remaining.fiber} Fibra
                          </p>
                        </div>
                        <button type="button" onClick={() => handleDeposit(proj)} className="w-full rounded-xl bg-amber-500 hover:bg-amber-400 py-2.5 text-xs font-semibold text-slate-950 transition">
                          Aportar materiales disponibles
                        </button>
                      </>
                    )}
                  </div>
                );
              })
            )}
          </div>
        ) : (
          <div className="space-y-3 flex-1">
            {PROJECT_BLUEPRINTS_LIST.map((bp) => {
              const firstStage = bp.stages[0];
              return (
                <div key={bp.id} className="rounded-2xl bg-slate-950/85 border border-slate-800 p-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-white">{bp.title}</h3>
                    <span className="rounded-md bg-slate-800 px-2 py-0.5 text-[11px] text-slate-300">
                      {bp.stages.length} etapas · {bp.width}x{bp.height}
                    </span>
                  </div>
                  <p className="text-xs text-slate-400">{bp.description}</p>
                  <p className="text-xs text-emerald-300">
                    Etapa 1 ({firstStage.label}):{" "}
                    {[
                      firstStage.cost.wood ? `${firstStage.cost.wood}M` : null,
                      firstStage.cost.stone ? `${firstStage.cost.stone}P` : null,
                      firstStage.cost.fiber ? `${firstStage.cost.fiber}F` : null,
                    ].filter(Boolean).join(" · ")}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      onPlaceBlueprint(bp.id, selectedCell.x, selectedCell.y);
                      setNotice(`Plano de "${bp.title}" colocado en (${selectedCell.x}, ${selectedCell.y}).`);
                      setTab("active");
                    }}
                    className="w-full rounded-xl bg-sky-500 hover:bg-sky-400 py-2 text-xs font-semibold text-slate-950 transition"
                  >
                    Colocar plano en ({selectedCell.x}, {selectedCell.y})
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </aside>
    </div>
  );
}
