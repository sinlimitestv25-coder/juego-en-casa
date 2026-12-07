"use client";

import React, { useState } from "react";
import { MissionCategory, MissionRecord } from "@/core-family/types";
import { submitMissionForApproval } from "@/core-family/missionService";

interface KidMissionsDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  familyId: string;
  kidId: string;
  kidName: string;
  missions: MissionRecord[];
  onMissionSubmitted?: (missionTitle: string) => void;
}

const CATEGORY_LABELS: Record<MissionCategory, string> = { home: "Hogar", study: "Estudio", special: "Especial" };

const CATEGORY_BADGES: Record<MissionCategory, string> = {
  home: "bg-amber-950/80 text-amber-200 border-amber-800/60",
  study: "bg-sky-950/80 text-sky-200 border-sky-800/60",
  special: "bg-purple-950/80 text-purple-200 border-purple-800/60",
};

export function KidMissionsDrawer({
  isOpen,
  onClose,
  familyId,
  kidId,
  kidName,
  missions,
  onMissionSubmitted,
}: KidMissionsDrawerProps) {
  const [selectedCategory, setSelectedCategory] = useState<"all" | MissionCategory>("all");
  const [notesByMission, setNotesByMission] = useState<Record<string, string>>({});
  const [submittedIds, setSubmittedIds] = useState<Record<string, boolean>>({});
  const [submittingId, setSubmittingId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  const filteredMissions =
    selectedCategory === "all" ? missions : missions.filter((m) => m.category === selectedCategory);

  async function handleMarkDone(mission: MissionRecord) {
    setSubmittingId(mission.id);
    setErrorMsg(null);
    try {
      await submitMissionForApproval({
        familyId,
        missionId: mission.id,
        kidId,
        kidNote: notesByMission[mission.id] ?? "",
      });
      setSubmittedIds((prev) => ({ ...prev, [mission.id]: true }));
      setNotesByMission((prev) => ({ ...prev, [mission.id]: "" }));
      onMissionSubmitted?.(mission.title);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "No se pudo enviar la misión.");
    } finally {
      setSubmittingId(null);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/75 backdrop-blur-sm">
      <aside className="relative h-full w-full max-w-md overflow-y-auto bg-slate-900 border-l border-slate-800 p-4 sm:p-5 text-slate-100 flex flex-col gap-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold text-white">Misiones de {kidName}</h2>
            <p className="text-xs text-slate-400">Completá tareas o estudio y marcalas para validación.</p>
          </div>
          <button type="button" onClick={onClose} className="rounded-xl bg-slate-800 hover:bg-slate-700 px-3 py-2 text-xs font-semibold text-slate-200">
            Cerrar
          </button>
        </div>

        <div className="flex flex-wrap gap-2">
          {(["all", "home", "study", "special"] as const).map((cat) => {
            const active = selectedCategory === cat;
            const label = cat === "all" ? "Todas" : CATEGORY_LABELS[cat];
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`rounded-xl px-3 py-1.5 text-xs font-medium border transition ${
                  active ? "bg-amber-400 text-slate-950 border-amber-300" : "bg-slate-800 text-slate-300 border-slate-700 hover:bg-slate-700"
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>

        {errorMsg && (
          <div className="rounded-xl bg-rose-950/90 border border-rose-700/60 px-3.5 py-2.5 text-xs text-rose-200">{errorMsg}</div>
        )}

        <div className="space-y-3 flex-1">
          {filteredMissions.length === 0 ? (
            <p className="rounded-xl bg-slate-950/70 border border-slate-800 p-4 text-sm text-slate-400">
              No hay misiones activas en esta categoría.
            </p>
          ) : (
            filteredMissions.map((mission) => {
              const isSent = Boolean(submittedIds[mission.id]);
              const isBusy = submittingId === mission.id;
              const rewardsSummary = [
                mission.reward_resources.wood ? `+${mission.reward_resources.wood} Madera` : null,
                mission.reward_resources.stone ? `+${mission.reward_resources.stone} Piedra` : null,
                mission.reward_resources.fiber ? `+${mission.reward_resources.fiber} Fibra` : null,
                mission.reward_energy ? `+${mission.reward_energy} Energía` : null,
                mission.reward_minutes ? `+${mission.reward_minutes} Min` : null,
                mission.reward_points ? `+${mission.reward_points} Pts` : null,
              ].filter(Boolean).join(" · ");

              return (
                <div key={mission.id} className="rounded-2xl bg-slate-950/85 border border-slate-800 p-3.5 space-y-2.5">
                  <div>
                    <span className={`inline-block rounded-md border px-2 py-0.5 text-[11px] font-semibold ${CATEGORY_BADGES[mission.category]}`}>
                      {CATEGORY_LABELS[mission.category]}
                    </span>
                    <h3 className="mt-1 text-sm font-semibold text-white">{mission.title}</h3>
                    {mission.description && <p className="text-xs text-slate-400 mt-0.5">{mission.description}</p>}
                  </div>

                  {rewardsSummary && <p className="text-xs font-medium text-emerald-300">Recompensa: {rewardsSummary}</p>}

                  <input
                    type="text"
                    value={notesByMission[mission.id] ?? ""}
                    onChange={(e) => setNotesByMission((prev) => ({ ...prev, [mission.id]: e.target.value }))}
                    placeholder="Nota opcional (ej: terminé 2 páginas)"
                    className="w-full rounded-xl bg-slate-900 border border-slate-800 px-3 py-2 text-xs text-slate-200 placeholder:text-slate-500"
                  />

                  <button
                    type="button"
                    disabled={isBusy || isSent}
                    onClick={() => handleMarkDone(mission)}
                    className={`w-full rounded-xl py-2.5 text-xs font-semibold transition ${
                      isSent
                        ? "bg-emerald-950 text-emerald-300 border border-emerald-800/70"
                        : "bg-amber-500 hover:bg-amber-400 text-slate-950 disabled:opacity-50"
                    }`}
                  >
                    {isSent ? "Enviada para aprobar ✓" : isBusy ? "Enviando..." : "¡Lista para revisar!"}
                  </button>
                </div>
              );
            })
          )}
        </div>
      </aside>
    </div>
  );
}
