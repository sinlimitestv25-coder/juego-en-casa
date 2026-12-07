import { createClient } from "@/lib/supabase/client";
import { isDemoMode } from "@/lib/config";
import * as demo from "@/lib/demo/demoStore";
import { PlacedTile, Resources, WorldStateRecord } from "@/core-family/types";

const DEFAULT_INVENTORY: Resources = { wood: 15, stone: 10, fiber: 5 };

interface SerializedGridData {
  tiles?: PlacedTile[];
  chunks?: Record<string, unknown>;
}

function getBackupKey(kidId: string) {
  return `taller_mundos_world_${kidId}`;
}

function normalizeResources(raw: unknown): Resources {
  const obj = (raw ?? {}) as Record<string, unknown>;
  return {
    wood: Number(obj.wood ?? 0),
    stone: Number(obj.stone ?? 0),
    fiber: Number(obj.fiber ?? 0),
  };
}

function parseTiles(gridData: unknown): PlacedTile[] {
  const parsed = (gridData ?? {}) as SerializedGridData;
  if (!Array.isArray(parsed.tiles)) return [];
  return parsed.tiles.filter(
    (t): t is PlacedTile =>
      typeof t?.x === "number" && typeof t?.y === "number" && typeof t?.itemId === "string"
  );
}

function toRecord(row: Record<string, unknown>, tiles: PlacedTile[]): WorldStateRecord {
  return {
    id: String(row.id),
    family_id: String(row.family_id),
    kid_id: String(row.kid_id),
    current_zone: row.current_zone === "expedition" ? "expedition" : "camp",
    inventory: normalizeResources(row.inventory),
    tiles,
    updated_at: String(row.updated_at ?? new Date().toISOString()),
  };
}

export async function loadKidWorldState(familyId: string, kidId: string): Promise<WorldStateRecord> {
  if (isDemoMode()) return demo.demoLoadWorld(kidId);
  const supabase = createClient();

  const { data, error } = await supabase
    .from("world_states")
    .select("*")
    .eq("family_id", familyId)
    .eq("kid_id", kidId)
    .maybeSingle();

  if (error) throw new Error(`Error al cargar el estado del mundo: ${error.message}`);

  if (data) {
    const row = data as Record<string, unknown>;
    const record = toRecord(row, parseTiles(row.grid_data));
    saveLocalBackup(kidId, record);
    return record;
  }

  const { data: inserted, error: insertError } = await supabase
    .from("world_states")
    .insert({
      family_id: familyId,
      kid_id: kidId,
      current_zone: "camp",
      inventory: DEFAULT_INVENTORY,
      grid_data: { tiles: [] },
    } as never)
    .select("*")
    .single();

  if (insertError) throw new Error(`Error al inicializar el mundo: ${insertError.message}`);

  const created = toRecord(inserted as Record<string, unknown>, []);
  saveLocalBackup(kidId, created);
  return created;
}

export async function saveKidWorldProgress(params: {
  familyId: string;
  kidId: string;
  inventory: Resources;
  tiles: PlacedTile[];
  energyBalance: number;
  currentZone?: "camp" | "expedition";
}): Promise<void> {
  const { familyId, kidId, inventory, tiles, energyBalance, currentZone = "camp" } = params;

  if (isDemoMode()) {
    demo.demoSaveWorld(kidId, inventory, tiles, energyBalance);
    return;
  }

  const cleanInventory: Resources = {
    wood: Math.max(0, Math.floor(inventory.wood)),
    stone: Math.max(0, Math.floor(inventory.stone)),
    fiber: Math.max(0, Math.floor(inventory.fiber)),
  };
  const cleanEnergy = Math.max(0, Math.floor(energyBalance));

  saveLocalBackup(kidId, {
    id: "",
    family_id: familyId,
    kid_id: kidId,
    current_zone: currentZone,
    inventory: cleanInventory,
    tiles,
    updated_at: new Date().toISOString(),
  });

  const supabase = createClient();

  const [{ error: worldError }, { error: profileError }] = await Promise.all([
    supabase
      .from("world_states")
      .update({ current_zone: currentZone, inventory: cleanInventory, grid_data: { tiles } } as never)
      .eq("family_id", familyId)
      .eq("kid_id", kidId),
    supabase
      .from("profiles")
      .update({ energy_balance: cleanEnergy } as never)
      .eq("id", kidId)
      .eq("family_id", familyId),
  ]);

  if (worldError) throw new Error(`Error guardando mundo: ${worldError.message}`);
  if (profileError) throw new Error(`Error actualizando energía: ${profileError.message}`);
}

function saveLocalBackup(kidId: string, state: WorldStateRecord) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(getBackupKey(kidId), JSON.stringify(state));
  } catch {
    // Ignorar errores de cuota
  }
}

export function loadLocalWorldBackup(kidId: string): WorldStateRecord | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(getBackupKey(kidId));
    if (!raw) return null;
    return JSON.parse(raw) as WorldStateRecord;
  } catch {
    return null;
  }
}
