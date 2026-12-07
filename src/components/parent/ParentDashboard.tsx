"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  approveMissionLog,
  createQuickMission,
  listFamilyProfiles,
  listPendingMissionLogs,
  rejectMissionLog,
} from "@/core-family/missionService";
import { isDemoMode } from "@/lib/config";
import { demoReset } from "@/lib/demo/demoStore";
import { MissionCategory, MissionLogWithDetails, ProfileRecord } from "@/core-family/types";

interface ParentDashboardProps {
  familyId: string;
  reviewerProfileId?: string;
  onBackHome?: () => void;
}

const inputCls = "w-full rounded-xl bg-slate-950 border border-slate-700 px-2.5 py-1.5 text-sm text-white";

function NumField({ label, value, onChange }: { label: string; value: number; onChange: (n: number) => void }) {
  return (
    <div>
      <label className="block text-xs text-slate-400 mb-1">{label}</label>
      <input type="number" min={0} value={value} onChange={(e) => onChange(Number(e.target.value))} className={inputCls} />
    </div>
  );
}

export function ParentDashboard({ familyId, reviewerProfileId, onBackHome }: ParentDashboardProps) {
  const [profiles, setProfiles] = useState<ProfileRecord[]>([]);
  const [pendingLogs, setPendingLogs] = useState<MissionLogWithDetails[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<MissionCategory>("home");
  const [assignedKidId, setAssignedKidId] = useState<string>("all");
  const [wood, setWood] = useState(12);
  const [stone, setStone] = useState(6);
  const [fiber, setFiber] = useState(4);
  const [energy, setEnergy] = useState(20);
  const [minutes, setMinutes] = useState(10);
  const [points, setPoints] = useState(10);

  const kids = profiles.filter((p) => p.role === "kid");
  const effectiveReviewerId =
    reviewerProfileId ?? profiles.find((p) => p.role === "parent")?.id ?? profiles[0]?.id ?? "";

  const refreshData = useCallback(async () => {
    setLoading(true);
    try {
      const [loadedProfiles, loadedLogs] = await Promise.all([
        listFamilyProfiles(familyId),
        listPendingMissionLogs(familyId),
      ]);
      setProfiles(loadedProfiles);
      setPendingLogs(loadedLogs);
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : "Error cargando datos del panel.");
    } finally {
      setLoading(false);
    }
  }, [familyId]);

  useEffect(() => {
    refreshData();
  }, [refreshData]);

  async function handleApprove(logId: string) {
    setBusyId(logId);
    setStatusMessage(null);
    try {
      await approveMissionLog({ logId, reviewerProfileId: effectiveReviewerId });
      setStatusMessage("Misión aprobada y recompensas acreditadas.");
      await refreshData();
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : "No se pudo aprobar la misión.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleReject(logId: string) {
    setBusyId(logId);
    setStatusMessage(null);
    try {
      await rejectMissionLog({
        logId,
        reviewerProfileId: effectiveReviewerId,
        parentNote: "Completá el detalle pendiente y volvé a marcarla lista.",
      });
      setStatusMessage("Misión devuelta para revisar.");
      await refreshData();
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : "No se pudo devolver la misión.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleCreateMission(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    setBusyId("create-mission");
    setStatusMessage(null);
    try {
      await createQuickMission({
        familyId,
        createdByProfileId: effectiveReviewerId || null,
        assignedKidId: assignedKidId === "all" ? null : assignedKidId,
        title,
        category,
        rewardResources: { wood, stone, fiber },
        rewardEnergy: energy,
        rewardMinutes: minutes,
        rewardPoints: points,
      });
      setTitle("");
      setStatusMessage("Misión creada y disponible.");
      await refreshData();
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : "Error al crear la misión.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 text-slate-100 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-white">Panel Parental</h1>
          <p className="text-xs text-slate-400">Validá misiones, asigná tareas rápidas y revisá el estado de cada chico.</p>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={refreshData} className="rounded-xl bg-slate-800 hover:bg-slate-700 px-3.5 py-2 text-xs font-medium">
            Actualizar
          </button>
          {isDemoMode() && (
            <button
              type="button"
              onClick={() => {
                if (window.confirm("¿Reiniciar todos los datos de la demo?")) {
                  demoReset();
                  setStatusMessage("Demo reiniciada.");
                  void refreshData();
                }
              }}
              className="rounded-xl bg-rose-900/70 hover:bg-rose-800 px-3.5 py-2 text-xs font-medium text-rose-100"
            >
              Reiniciar demo
            </button>
          )}
          {onBackHome && (
            <button type="button" onClick={onBackHome} className="rounded-xl bg-amber-500 hover:bg-amber-400 px-3.5 py-2 text-xs font-semibold text-slate-950">
              Volver a Perfiles
            </button>
          )}
        </div>
      </div>

      {statusMessage && (
        <div className="rounded-xl bg-slate-900 border border-sky-700/60 px-4 py-3 text-sm text-sky-200">{statusMessage}</div>
      )}

      <section className="rounded-2xl bg-slate-900/90 border border-slate-800 p-4 space-y-3">
        <h2 className="text-base font-semibold text-white">Pendientes de aprobación ({pendingLogs.length})</h2>

        {loading ? (
          <p className="text-sm text-slate-400">Cargando pendientes...</p>
        ) : pendingLogs.length === 0 ? (
          <p className="text-sm text-slate-400">No hay misiones pendientes por aprobar en este momento.</p>
        ) : (
          <div className="space-y-3">
            {pendingLogs.map((log) => (
              <div key={log.id} className="rounded-xl bg-slate-950/80 border border-slate-800 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="rounded-md bg-amber-500/20 text-amber-300 px-2 py-0.5 text-xs font-semibold">{log.kid_name}</span>
                    <span className="text-xs uppercase tracking-wide text-slate-400">
                      {log.mission_category === "home" ? "Hogar" : log.mission_category === "study" ? "Estudio" : "Especial"}
                    </span>
                  </div>
                  <p className="text-sm font-semibold text-white">{log.mission_title}</p>
                  {log.kid_note && <p className="text-xs text-slate-300">Nota: {log.kid_note}</p>}
                  <p className="text-xs text-emerald-300">
                    Premio: +{log.reward_resources.wood}M +{log.reward_resources.stone}P +{log.reward_resources.fiber}F · +{log.reward_energy}E · +{log.reward_minutes} min · +{log.reward_points} pts
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={busyId === log.id}
                    onClick={() => handleReject(log.id)}
                    className="rounded-xl bg-slate-800 hover:bg-rose-950 text-slate-200 hover:text-rose-200 border border-slate-700 px-3.5 py-2 text-xs font-medium transition disabled:opacity-50"
                  >
                    Devolver
                  </button>
                  <button
                    type="button"
                    disabled={busyId === log.id}
                    onClick={() => handleApprove(log.id)}
                    className="rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 px-4 py-2 text-xs font-semibold transition disabled:opacity-50"
                  >
                    {busyId === log.id ? "Aprobando..." : "Aprobar"}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <form onSubmit={handleCreateMission} className="rounded-2xl bg-slate-900/90 border border-slate-800 p-4 space-y-3">
          <h2 className="text-base font-semibold text-white">Crear misión rápida</h2>

          <div>
            <label className="block text-xs text-slate-400 mb-1">Título de la tarea o estudio</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ej: Ordenar dormitorio o 20 min de lectura"
              className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3 py-2 text-sm text-white"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-slate-400 mb-1">Categoría</label>
              <select value={category} onChange={(e) => setCategory(e.target.value as MissionCategory)} className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3 py-2 text-sm text-white">
                <option value="home">Hogar (Materiales)</option>
                <option value="study">Estudio (Energía/Min)</option>
                <option value="special">Meta Especial</option>
              </select>
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Asignar a</label>
              <select value={assignedKidId} onChange={(e) => setAssignedKidId(e.target.value)} className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3 py-2 text-sm text-white">
                <option value="all">Todos los chicos</option>
                {kids.map((kid) => (
                  <option key={kid.id} value={kid.id}>{kid.display_name}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <NumField label="Madera" value={wood} onChange={setWood} />
            <NumField label="Piedra" value={stone} onChange={setStone} />
            <NumField label="Fibra" value={fiber} onChange={setFiber} />
          </div>
          <div className="grid grid-cols-3 gap-2">
            <NumField label="Energía" value={energy} onChange={setEnergy} />
            <NumField label="Minutos" value={minutes} onChange={setMinutes} />
            <NumField label="Puntos" value={points} onChange={setPoints} />
          </div>

          <button type="submit" disabled={busyId === "create-mission"} className="w-full rounded-xl bg-amber-500 hover:bg-amber-400 py-2.5 text-sm font-semibold text-slate-950 transition disabled:opacity-50">
            {busyId === "create-mission" ? "Guardando..." : "Guardar misión"}
          </button>
        </form>

        <section className="rounded-2xl bg-slate-900/90 border border-slate-800 p-4 space-y-3">
          <h2 className="text-base font-semibold text-white">Estado por chico</h2>
          <div className="space-y-2.5">
            {kids.map((kid) => (
              <div key={kid.id} className="rounded-xl bg-slate-950/80 border border-slate-800 p-3 flex items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-semibold text-white">{kid.display_name}</p>
                  <p className="text-xs text-slate-400">Franja: {kid.age_tier ?? "general"}</p>
                </div>
                <div className="text-right text-xs space-y-0.5">
                  <p className="text-sky-300 font-medium">Energía: {kid.energy_balance} · {kid.play_minutes_balance} min</p>
                  <p className="text-purple-300">Puntos: {kid.achievement_points}</p>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
