"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { listFamilyProfiles } from "@/core-family/missionService";
import { ProfileRecord } from "@/core-family/types";
import { isDemoMode } from "@/lib/config";
import { isParentUnlocked, setParentUnlocked, verifyParentPin } from "@/core-family/pinAuth";

interface ProfileSelectorProps {
  familyId: string;
}

const AGE_TIER_LABELS: Record<string, string> = {
  "6_8": "6–8 años",
  "9_11": "9–11 años",
  "12_plus": "12+ años",
};

export function ProfileSelector({ familyId }: ProfileSelectorProps) {
  const router = useRouter();
  const [profiles, setProfiles] = useState<ProfileRecord[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [isPinModalOpen, setIsPinModalOpen] = useState<boolean>(false);
  const [pinInput, setPinInput] = useState<string>("");
  const [pinError, setPinError] = useState<string | null>(null);

  const loadProfiles = useCallback(async () => {
    if (!familyId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setErrorMsg(null);
    try {
      setProfiles(await listFamilyProfiles(familyId));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "No se pudieron cargar los perfiles.");
    } finally {
      setLoading(false);
    }
  }, [familyId]);

  useEffect(() => {
    loadProfiles();
  }, [loadProfiles]);

  const kids = profiles.filter((p) => p.role === "kid");

  function handleSelectKid(kidId: string) {
    router.push(`/play?familyId=${encodeURIComponent(familyId)}&kidId=${encodeURIComponent(kidId)}`);
  }

  function handleOpenParentMode() {
    if (isParentUnlocked(familyId)) {
      router.push("/parent");
      return;
    }
    setPinInput("");
    setPinError(null);
    setIsPinModalOpen(true);
  }

  function handlePinSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (verifyParentPin(pinInput)) {
      setParentUnlocked(familyId);
      setIsPinModalOpen(false);
      router.push("/parent");
      return;
    }
    setPinError("PIN incorrecto. Intentá de nuevo.");
    setPinInput("");
  }

  function appendDigit(digit: string) {
    setPinError(null);
    setPinInput((prev) => (prev.length < 6 ? `${prev}${digit}` : prev));
  }

  function backspaceDigit() {
    setPinError(null);
    setPinInput((prev) => prev.slice(0, -1));
  }

  if (!familyId) {
    return (
      <div className="mx-auto max-w-lg rounded-2xl bg-slate-900 border border-slate-800 p-6 text-slate-200 space-y-2">
        <h1 className="text-lg font-bold text-white">Taller de Mundos</h1>
        <p className="text-sm text-slate-400">
          Configurá <code className="text-amber-300">NEXT_PUBLIC_DEFAULT_FAMILY_ID</code> para cargar los perfiles de tu familia.
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 text-slate-100 space-y-6">
      {isDemoMode() && (
        <div className="rounded-xl bg-amber-950/70 border border-amber-700/60 px-4 py-2 text-xs text-amber-200">
          <strong>Modo demo:</strong> datos ficticios guardados solo en este navegador. PIN parental de prueba: <strong>1234</strong>.
        </div>
      )}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">¿Quién va a jugar?</h1>
          <p className="text-xs sm:text-sm text-slate-400">Elegí tu perfil para entrar a tu campamento y revisar tus misiones.</p>
        </div>

        <button type="button" onClick={handleOpenParentMode} className="rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 px-4 py-2.5 text-xs sm:text-sm font-semibold text-amber-300 transition">
          Modo Padre (PIN)
        </button>
      </div>

      {errorMsg && (
        <div className="rounded-xl bg-rose-950/90 border border-rose-700/60 px-4 py-3 text-sm text-rose-200">{errorMsg}</div>
      )}

      {loading ? (
        <p className="text-sm text-slate-400 animate-pulse">Cargando perfiles...</p>
      ) : kids.length === 0 ? (
        <div className="rounded-2xl bg-slate-900 border border-slate-800 p-6 text-sm text-slate-300 space-y-3">
          <p>Aún no hay perfiles de chicos creados en esta familia.</p>
          <button type="button" onClick={handleOpenParentMode} className="rounded-xl bg-amber-500 hover:bg-amber-400 px-4 py-2 text-xs font-semibold text-slate-950">
            Ir al Panel Parental con PIN
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {kids.map((kid) => {
            const isResting = kid.play_minutes_balance <= 0;
            const initial = kid.display_name.trim().charAt(0).toUpperCase() || "J";

            return (
              <button
                key={kid.id}
                type="button"
                onClick={() => handleSelectKid(kid.id)}
                className="group rounded-2xl bg-slate-900/90 hover:bg-slate-800/90 border border-slate-800 hover:border-amber-400/60 p-5 text-left transition flex items-center gap-4"
              >
                <div className="h-14 w-14 shrink-0 rounded-2xl bg-sky-500/20 border border-sky-400/40 flex items-center justify-center text-xl font-bold text-sky-300 group-hover:scale-105 transition">
                  {initial}
                </div>

                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-lg font-bold text-white truncate">{kid.display_name}</span>
                    {kid.age_tier && (
                      <span className="rounded-md bg-slate-800 px-2 py-0.5 text-[11px] text-slate-300 shrink-0">
                        {AGE_TIER_LABELS[kid.age_tier] ?? kid.age_tier}
                      </span>
                    )}
                  </div>

                  <p className="text-xs text-slate-400">
                    {isResting ? "En modo descanso · completá misiones para sumar minutos" : "Listo para construir y explorar"}
                  </p>

                  <div className="flex flex-wrap gap-2 pt-1 text-xs">
                    <span className="rounded-lg bg-sky-950/80 border border-sky-800/50 px-2 py-0.5 text-sky-200">Energía: <strong>{kid.energy_balance}</strong></span>
                    <span className="rounded-lg bg-indigo-950/80 border border-indigo-800/50 px-2 py-0.5 text-indigo-200">Min: <strong>{kid.play_minutes_balance}</strong></span>
                    <span className="rounded-lg bg-purple-950/80 border border-purple-800/50 px-2 py-0.5 text-purple-200">Pts: <strong>{kid.achievement_points}</strong></span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {isPinModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-xs rounded-2xl bg-slate-900 border border-slate-800 p-5 text-slate-100 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-white">Acceso Parental</h2>
              <button type="button" onClick={() => setIsPinModalOpen(false)} className="text-xs text-slate-400 hover:text-white">
                Cerrar
              </button>
            </div>

            <p className="text-xs text-slate-400">Ingresá el PIN familiar para aprobar misiones o configurar tareas.</p>

            <form onSubmit={handlePinSubmit} className="space-y-3">
              <input
                type="password"
                inputMode="numeric"
                autoFocus
                maxLength={6}
                value={pinInput}
                onChange={(e) => {
                  setPinError(null);
                  setPinInput(e.target.value.replace(/\D/g, ""));
                }}
                placeholder="••••"
                className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3 py-2.5 text-center text-lg tracking-[0.4em] text-white"
              />

              {pinError && <p className="text-xs text-rose-300 text-center">{pinError}</p>}

              <div className="grid grid-cols-3 gap-2">
                {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => (
                  <button key={d} type="button" onClick={() => appendDigit(d)} className="rounded-xl bg-slate-800 hover:bg-slate-700 py-2.5 text-sm font-semibold text-white">
                    {d}
                  </button>
                ))}
                <button type="button" onClick={backspaceDigit} className="rounded-xl bg-slate-800/70 hover:bg-slate-800 py-2.5 text-xs font-medium text-slate-300">
                  Borrar
                </button>
                <button type="button" onClick={() => appendDigit("0")} className="rounded-xl bg-slate-800 hover:bg-slate-700 py-2.5 text-sm font-semibold text-white">
                  0
                </button>
                <button type="submit" className="rounded-xl bg-amber-500 hover:bg-amber-400 py-2.5 text-xs font-bold text-slate-950">
                  Entrar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
