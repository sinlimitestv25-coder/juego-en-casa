"use client";

import React, { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { GameHud } from "@/components/game/GameHud";
import { WorldCanvas } from "@/components/game/WorldCanvas";
import { KidMissionsDrawer } from "@/components/missions/KidMissionsDrawer";
import { listActiveMissions, listFamilyProfiles } from "@/core-family/missionService";
import { MissionRecord, PlacedTile, ProfileRecord, Resources, WorldStateRecord } from "@/core-family/types";
import { getDefaultFamilyId } from "@/lib/config";
import { loadKidWorldState, loadLocalWorldBackup, saveKidWorldProgress } from "@/world-state/worldService";

function PlayContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const familyId = searchParams.get("familyId") ?? getDefaultFamilyId();
  const requestedKidId = searchParams.get("kidId") ?? "";

  const [profile, setProfile] = useState<ProfileRecord | null>(null);
  const [inventory, setInventory] = useState<Resources>({ wood: 0, stone: 0, fiber: 0 });
  const [tiles, setTiles] = useState<PlacedTile[]>([]);
  const [energyBalance, setEnergyBalance] = useState<number>(0);
  const [missions, setMissions] = useState<MissionRecord[]>([]);
  const [isMissionsOpen, setIsMissionsOpen] = useState<boolean>(false);

  const [loading, setLoading] = useState<boolean>(true);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [bannerMsg, setBannerMsg] = useState<string | null>(null);

  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latestProgressRef = useRef<{ inventory: Resources; tiles: PlacedTile[]; energyBalance: number } | null>(null);

  const loadSession = useCallback(async () => {
    if (!familyId) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setBannerMsg(null);

    try {
      const profiles = await listFamilyProfiles(familyId);
      const kids = profiles.filter((p) => p.role === "kid");
      const activeKid = kids.find((k) => k.id === requestedKidId) ?? kids[0] ?? null;

      if (!activeKid) {
        setBannerMsg("No se encontró un perfil de jugador activo en esta familia.");
        setLoading(false);
        return;
      }

      setProfile(activeKid);
      setEnergyBalance(activeKid.energy_balance);

      let world: WorldStateRecord | null = null;
      try {
        world = await loadKidWorldState(familyId, activeKid.id);
      } catch {
        world = loadLocalWorldBackup(activeKid.id);
        if (world) setBannerMsg("Sin conexión al servidor: cargando respaldo local del mundo.");
      }

      if (world) {
        setInventory(world.inventory);
        setTiles(world.tiles);
        latestProgressRef.current = {
          inventory: world.inventory,
          tiles: world.tiles,
          energyBalance: activeKid.energy_balance,
        };
      }

      setMissions(await listActiveMissions(familyId, activeKid.id));
    } catch (err) {
      setBannerMsg(err instanceof Error ? err.message : "Error cargando la partida.");
    } finally {
      setLoading(false);
    }
  }, [familyId, requestedKidId]);

  useEffect(() => {
    loadSession();
  }, [loadSession]);

  const flushSave = useCallback(async () => {
    if (!profile || !familyId || !latestProgressRef.current) return;
    const snap = latestProgressRef.current;
    setSaveState("saving");
    try {
      await saveKidWorldProgress({
        familyId,
        kidId: profile.id,
        inventory: snap.inventory,
        tiles: snap.tiles,
        energyBalance: snap.energyBalance,
      });
      setSaveState("saved");
    } catch {
      setSaveState("error");
    }
  }, [familyId, profile]);

  const scheduleDebouncedSave = useCallback(
    (nextInv: Resources, nextTiles: PlacedTile[], nextEnergy: number) => {
      latestProgressRef.current = { inventory: nextInv, tiles: nextTiles, energyBalance: nextEnergy };
      setSaveState("saving");

      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      saveTimerRef.current = setTimeout(() => {
        void flushSave();
      }, 1200);
    },
    [flushSave]
  );

  useEffect(() => {
    return () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      void flushSave();
    };
  }, [flushSave]);

  function handleTilePlaced(tile: PlacedTile, nextInventory: Resources, nextEnergy: number) {
    const nextTiles = [...tiles, tile];
    setTiles(nextTiles);
    setInventory(nextInventory);
    setEnergyBalance(nextEnergy);
    scheduleDebouncedSave(nextInventory, nextTiles, nextEnergy);
  }

  function handleMissionSubmitted(missionTitle: string) {
    setBannerMsg(`Enviaste "${missionTitle}" para validación.`);
  }

  async function handleCloseMissionsDrawer() {
    setIsMissionsOpen(false);
    if (familyId && profile) {
      try {
        // Guardar lo pendiente antes de recargar, para no pisar construcciones recientes
        if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
        await flushSave();

        const updatedProfiles = await listFamilyProfiles(familyId);
        const updatedKid = updatedProfiles.find((p) => p.id === profile.id);
        if (updatedKid) {
          setProfile(updatedKid);
          setEnergyBalance(updatedKid.energy_balance);
        }
        const updatedWorld = await loadKidWorldState(familyId, profile.id);
        setInventory(updatedWorld.inventory);
        setTiles(updatedWorld.tiles);
        latestProgressRef.current = {
          inventory: updatedWorld.inventory,
          tiles: updatedWorld.tiles,
          energyBalance: updatedKid?.energy_balance ?? energyBalance,
        };
      } catch {
        // Mantener estado actual si falla la recarga rápida
      }
    }
  }

  if (!familyId) {
    return (
      <main className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-4">
        <div className="max-w-md rounded-2xl bg-slate-900 border border-slate-800 p-5 text-sm space-y-3">
          <p>Falta el identificador de familia (<code>familyId</code>) para iniciar el juego.</p>
          <button type="button" onClick={() => router.push("/")} className="rounded-xl bg-amber-500 px-4 py-2 text-xs font-semibold text-slate-950">
            Ir al inicio
          </button>
        </div>
      </main>
    );
  }

  if (loading) {
    return (
      <main className="min-h-screen bg-slate-950 text-slate-300 flex items-center justify-center p-4">
        <p className="text-sm animate-pulse">Cargando campamento y misiones...</p>
      </main>
    );
  }

  if (!profile) {
    return (
      <main className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-4">
        <div className="max-w-md rounded-2xl bg-slate-900 border border-slate-800 p-5 text-sm space-y-3">
          <p>{bannerMsg ?? "Perfil no disponible."}</p>
          <button type="button" onClick={() => router.push("/")} className="rounded-xl bg-amber-500 px-4 py-2 text-xs font-semibold text-slate-950">
            Volver a perfiles
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100">
      <div className="mx-auto max-w-5xl px-3 sm:px-5 py-4 space-y-3">
        <GameHud
          kidName={profile.display_name}
          inventory={inventory}
          energyBalance={energyBalance}
          playMinutesBalance={profile.play_minutes_balance}
          achievementPoints={profile.achievement_points}
          onOpenMissions={() => setIsMissionsOpen(true)}
          onSwitchProfile={() => {
            void flushSave();
            router.push("/");
          }}
        />

        <div className="flex items-center justify-between px-1 text-[11px] text-slate-400">
          <span>
            {saveState === "saving"
              ? "Guardando cambios..."
              : saveState === "saved"
              ? "Progreso guardado"
              : saveState === "error"
              ? "Guardado local activo (reintentando)"
              : "Listo"}
          </span>
          <button type="button" onClick={() => void flushSave()} className="underline hover:text-slate-200">
            Guardar ahora
          </button>
        </div>

        {bannerMsg && (
          <div className="rounded-xl bg-slate-900 border border-sky-700/60 px-4 py-2.5 text-xs sm:text-sm text-sky-200 flex items-center justify-between gap-2">
            <span>{bannerMsg}</span>
            <button type="button" onClick={() => setBannerMsg(null)} className="text-xs text-slate-400 hover:text-white">
              ✕
            </button>
          </div>
        )}

        <WorldCanvas
          inventory={inventory}
          energyBalance={energyBalance}
          playMinutesBalance={profile.play_minutes_balance}
          tiles={tiles}
          onTilePlaced={handleTilePlaced}
        />

        <KidMissionsDrawer
          isOpen={isMissionsOpen}
          onClose={handleCloseMissionsDrawer}
          familyId={familyId}
          kidId={profile.id}
          kidName={profile.display_name}
          missions={missions}
          onMissionSubmitted={handleMissionSubmitted}
        />
      </div>
    </main>
  );
}

export default function PlayPage() {
  return (
    <Suspense
      fallback={
        <main className="min-h-screen bg-slate-950 text-slate-300 flex items-center justify-center p-4">
          <p className="text-sm animate-pulse">Cargando partida...</p>
        </main>
      }
    >
      <PlayContent />
    </Suspense>
  );
}
