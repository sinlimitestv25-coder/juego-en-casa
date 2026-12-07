import {
  MissionCategory,
  MissionLogWithDetails,
  MissionRecord,
  MissionRecurrence,
  PlacedTile,
  ProfileRecord,
  Resources,
  WorldStateRecord,
} from "@/core-family/types";
import { DEMO_FAMILY_ID } from "@/lib/config";

const STORAGE_KEY = "taller_mundos_demo_db_v1";

interface DemoLog {
  id: string;
  family_id: string;
  mission_id: string;
  kid_id: string;
  status: "pending" | "approved" | "rejected";
  kid_note: string | null;
  parent_note: string | null;
  submitted_at: string;
  reviewed_at: string | null;
  rewards_granted: boolean;
}

interface DemoDb {
  profiles: ProfileRecord[];
  missions: MissionRecord[];
  logs: DemoLog[];
  worlds: Record<string, WorldStateRecord>;
}

const PARENT = "22222222-2222-4222-8222-222222222201";
const KID1 = "22222222-2222-4222-8222-222222222202";
const KID2 = "22222222-2222-4222-8222-222222222203";
const KID3 = "22222222-2222-4222-8222-222222222204";

function mission(
  n: number,
  kid: string | null,
  title: string,
  description: string,
  category: MissionCategory,
  recurrence: MissionRecurrence,
  res: Resources,
  energy: number,
  minutes: number,
  points: number
): MissionRecord {
  return {
    id: `33333333-3333-4333-8333-3333333333${String(n).padStart(2, "0")}`,
    family_id: DEMO_FAMILY_ID,
    assigned_kid_id: kid,
    title,
    description,
    category,
    recurrence,
    daily_cap: category === "special" ? 1 : 2,
    reward_resources: res,
    reward_energy: energy,
    reward_minutes: minutes,
    reward_points: points,
    is_active: true,
  };
}

function profile(
  id: string,
  name: string,
  role: "parent" | "kid",
  tier: ProfileRecord["age_tier"],
  energy: number,
  minutes: number,
  points: number
): ProfileRecord {
  return {
    id,
    family_id: DEMO_FAMILY_ID,
    display_name: name,
    role,
    age_tier: tier,
    energy_balance: energy,
    play_minutes_balance: minutes,
    achievement_points: points,
  };
}

function world(kid: string, inv: Resources): WorldStateRecord {
  return {
    id: `world_${kid}`,
    family_id: DEMO_FAMILY_ID,
    kid_id: kid,
    current_zone: "camp",
    inventory: inv,
    tiles: [],
    updated_at: new Date().toISOString(),
  };
}

function seed(): DemoDb {
  const z = { wood: 0, stone: 0, fiber: 0 };
  return {
    profiles: [
      profile(PARENT, "Administración Familiar", "parent", null, 0, 0, 0),
      profile(KID1, "Explorador (6-8)", "kid", "6_8", 25, 15, 10),
      profile(KID2, "Constructor (9-11)", "kid", "9_11", 30, 20, 15),
      profile(KID3, "Arquitecto (12+)", "kid", "12_plus", 35, 25, 20),
    ],
    missions: [
      mission(1, KID1, "Guardar juguetes y dejar el piso despejado", "Dejar juguetes y piezas en su lugar al terminar de jugar.", "home", "daily", { wood: 8, stone: 0, fiber: 4 }, 0, 0, 5),
      mission(2, KID1, "Ayudar a poner o levantar la mesa", "Llevar platos, vasos o servilletas con cuidado.", "home", "daily", { wood: 10, stone: 4, fiber: 4 }, 0, 0, 6),
      mission(3, KID1, "Lectura corta o práctica de letras/números (15 min)", "Leer en voz alta o practicar sumas/letras sencillas.", "study", "daily", z, 20, 10, 8),
      mission(4, KID2, "Ordenar habitación y hacer la cama completa", "Ropa guardada, escritorio limpio y cama armada.", "home", "daily", { wood: 15, stone: 10, fiber: 6 }, 0, 0, 12),
      mission(5, KID2, "Sacar residuos o ayudar en la cocina", "Colaborar en una tarea doméstica completa del día.", "home", "daily", { wood: 12, stone: 12, fiber: 8 }, 0, 0, 10),
      mission(6, KID2, "Completar tarea escolar o bloque de estudio (25 min)", "Resolver actividad escolar o repaso concentrado.", "study", "daily", z, 35, 15, 14),
      mission(7, KID3, "Mantener espacio personal y colaborar en limpieza general", "Ordenar su sector y apoyar en una tarea compartida.", "home", "daily", { wood: 20, stone: 18, fiber: 10 }, 0, 0, 16),
      mission(8, KID3, "Estudio profundo o avance de proyecto escolar (35 min)", "Avanzar en temas, resúmenes, práctica o entrega.", "study", "daily", z, 45, 20, 18),
      mission(9, null, "Proyecto extra o ayuda especial de la semana", "Meta puntual acordada en familia por un esfuerzo adicional.", "special", "weekly", { wood: 20, stone: 20, fiber: 15 }, 30, 15, 25),
    ],
    logs: [],
    worlds: {
      [KID1]: world(KID1, { wood: 15, stone: 10, fiber: 8 }),
      [KID2]: world(KID2, { wood: 15, stone: 12, fiber: 6 }),
      [KID3]: world(KID3, { wood: 18, stone: 15, fiber: 8 }),
    },
  };
}

function loadDb(): DemoDb {
  if (typeof window === "undefined") return seed();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw) as DemoDb;
  } catch {
    // datos corruptos: se regenera
  }
  const fresh = seed();
  saveDb(fresh);
  return fresh;
}

function saveDb(db: DemoDb) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  } catch {
    // cuota llena: se ignora
  }
}

export function demoReset(): void {
  saveDb(seed());
}

export function demoListProfiles(): ProfileRecord[] {
  return loadDb().profiles;
}

export function demoListActiveMissions(kidId?: string): MissionRecord[] {
  const list = loadDb().missions.filter((m) => m.is_active);
  const filtered = kidId ? list.filter((m) => m.assigned_kid_id === null || m.assigned_kid_id === kidId) : list;
  return [...filtered].reverse();
}

export function demoSubmitMission(missionId: string, kidId: string, kidNote?: string): void {
  const db = loadDb();
  if (db.logs.some((l) => l.mission_id === missionId && l.kid_id === kidId && l.status === "pending")) {
    throw new Error("Esa misión ya está enviada y espera aprobación.");
  }
  db.logs.push({
    id: `log_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    family_id: DEMO_FAMILY_ID,
    mission_id: missionId,
    kid_id: kidId,
    status: "pending",
    kid_note: kidNote?.trim() || null,
    parent_note: null,
    submitted_at: new Date().toISOString(),
    reviewed_at: null,
    rewards_granted: false,
  });
  saveDb(db);
}

export function demoListPendingLogs(): MissionLogWithDetails[] {
  const db = loadDb();
  return db.logs
    .filter((l) => l.status === "pending")
    .map((l) => {
      const m = db.missions.find((x) => x.id === l.mission_id);
      const k = db.profiles.find((p) => p.id === l.kid_id);
      return {
        ...l,
        kid_name: k?.display_name ?? "Jugador",
        mission_title: m?.title ?? "Misión",
        mission_category: m?.category ?? "home",
        reward_resources: m?.reward_resources ?? { wood: 0, stone: 0, fiber: 0 },
        reward_energy: m?.reward_energy ?? 0,
        reward_minutes: m?.reward_minutes ?? 0,
        reward_points: m?.reward_points ?? 0,
      };
    });
}

export function demoApproveLog(logId: string, parentNote?: string): void {
  const db = loadDb();
  const log = db.logs.find((l) => l.id === logId);
  if (!log) throw new Error("Mission log not found");
  if (log.rewards_granted) return;
  const m = db.missions.find((x) => x.id === log.mission_id);
  const kid = db.profiles.find((p) => p.id === log.kid_id);
  if (m && kid) {
    kid.energy_balance += m.reward_energy;
    kid.play_minutes_balance += m.reward_minutes;
    kid.achievement_points += m.reward_points;
    const w = db.worlds[kid.id] ?? world(kid.id, { wood: 0, stone: 0, fiber: 0 });
    w.inventory = {
      wood: w.inventory.wood + m.reward_resources.wood,
      stone: w.inventory.stone + m.reward_resources.stone,
      fiber: w.inventory.fiber + m.reward_resources.fiber,
    };
    db.worlds[kid.id] = w;
  }
  log.status = "approved";
  log.reviewed_at = new Date().toISOString();
  log.parent_note = parentNote?.trim() || log.parent_note;
  log.rewards_granted = true;
  saveDb(db);
}

export function demoRejectLog(logId: string, parentNote?: string): void {
  const db = loadDb();
  const log = db.logs.find((l) => l.id === logId && l.status === "pending");
  if (!log) return;
  log.status = "rejected";
  log.reviewed_at = new Date().toISOString();
  log.parent_note = parentNote?.trim() || "Revisar y completar de nuevo.";
  saveDb(db);
}

export function demoCreateMission(params: {
  assignedKidId: string | null;
  title: string;
  category: MissionCategory;
  recurrence?: MissionRecurrence;
  rewardResources: Resources;
  rewardEnergy: number;
  rewardMinutes: number;
  rewardPoints: number;
}): void {
  const db = loadDb();
  db.missions.push({
    id: `mission_${Date.now()}`,
    family_id: DEMO_FAMILY_ID,
    assigned_kid_id: params.assignedKidId,
    title: params.title.trim(),
    description: null,
    category: params.category,
    recurrence: params.recurrence ?? "daily",
    daily_cap: 2,
    reward_resources: params.rewardResources,
    reward_energy: params.rewardEnergy,
    reward_minutes: params.rewardMinutes,
    reward_points: params.rewardPoints,
    is_active: true,
  });
  saveDb(db);
}

export function demoLoadWorld(kidId: string): WorldStateRecord {
  const db = loadDb();
  if (!db.worlds[kidId]) {
    db.worlds[kidId] = world(kidId, { wood: 15, stone: 10, fiber: 5 });
    saveDb(db);
  }
  return db.worlds[kidId];
}

export function demoSaveWorld(kidId: string, inventory: Resources, tiles: PlacedTile[], energy: number): void {
  const db = loadDb();
  const w = db.worlds[kidId] ?? world(kidId, inventory);
  w.inventory = inventory;
  w.tiles = tiles;
  w.updated_at = new Date().toISOString();
  db.worlds[kidId] = w;
  const kid = db.profiles.find((p) => p.id === kidId);
  if (kid) kid.energy_balance = Math.max(0, Math.floor(energy));
  saveDb(db);
}
