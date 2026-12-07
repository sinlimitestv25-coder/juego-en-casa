import { createClient } from "@/lib/supabase/client";
import { isDemoMode } from "@/lib/config";
import * as demo from "@/lib/demo/demoStore";
import {
  MissionCategory,
  MissionLogWithDetails,
  MissionRecord,
  MissionRecurrence,
  ProfileRecord,
  Resources,
} from "./types";

function normalizeResources(raw: unknown): Resources {
  const obj = (raw ?? {}) as Record<string, unknown>;
  return {
    wood: Number(obj.wood ?? 0),
    stone: Number(obj.stone ?? 0),
    fiber: Number(obj.fiber ?? 0),
  };
}

export async function listFamilyProfiles(familyId: string): Promise<ProfileRecord[]> {
  if (isDemoMode()) return demo.demoListProfiles();
  const supabase = createClient();
  const { data, error } = await supabase
    .from("profiles")
    .select("*")
    .eq("family_id", familyId)
    .eq("is_active", true)
    .order("created_at", { ascending: true });

  if (error) throw new Error(`Error cargando perfiles: ${error.message}`);
  return (data ?? []) as ProfileRecord[];
}

export async function listActiveMissions(
  familyId: string,
  kidId?: string
): Promise<MissionRecord[]> {
  if (isDemoMode()) return demo.demoListActiveMissions(kidId);
  const supabase = createClient();
  let query = supabase
    .from("missions")
    .select("*")
    .eq("family_id", familyId)
    .eq("is_active", true)
    .order("created_at", { ascending: false });

  if (kidId) {
    query = query.or(`assigned_kid_id.is.null,assigned_kid_id.eq.${kidId}`);
  }

  const { data, error } = await query;
  if (error) throw new Error(`Error cargando misiones: ${error.message}`);

  return (data ?? []).map((row: Record<string, unknown>) => ({
    ...(row as unknown as MissionRecord),
    reward_resources: normalizeResources(row.reward_resources),
  }));
}

export async function submitMissionForApproval(params: {
  familyId: string;
  missionId: string;
  kidId: string;
  kidNote?: string;
  proofUrl?: string | null;
}): Promise<void> {
  if (isDemoMode()) return demo.demoSubmitMission(params.missionId, params.kidId, params.kidNote);
  const supabase = createClient();
  const { error } = await supabase.from("mission_logs").insert({
    family_id: params.familyId,
    mission_id: params.missionId,
    kid_id: params.kidId,
    status: "pending",
    kid_note: params.kidNote?.trim() || null,
    proof_url: params.proofUrl ?? null,
  } as never);

  if (error) throw new Error(`No se pudo enviar la misión: ${error.message}`);
}

export async function listPendingMissionLogs(
  familyId: string
): Promise<MissionLogWithDetails[]> {
  if (isDemoMode()) return demo.demoListPendingLogs();
  const supabase = createClient();

  const { data, error } = await supabase
    .from("mission_logs")
    .select(
      `
      id,
      family_id,
      mission_id,
      kid_id,
      status,
      kid_note,
      parent_note,
      submitted_at,
      reviewed_at,
      rewards_granted,
      kid:profiles!mission_logs_kid_id_fkey(display_name),
      mission:missions!mission_logs_mission_id_fkey(
        title,
        category,
        reward_resources,
        reward_energy,
        reward_minutes,
        reward_points
      )
    `
    )
    .eq("family_id", familyId)
    .eq("status", "pending")
    .order("submitted_at", { ascending: true });

  if (error) throw new Error(`Error cargando misiones pendientes: ${error.message}`);

  return (data ?? []).map((row: Record<string, unknown>) => {
    const kid = (row.kid ?? {}) as { display_name?: string };
    const mission = (row.mission ?? {}) as {
      title?: string;
      category?: MissionCategory;
      reward_resources?: unknown;
      reward_energy?: number;
      reward_minutes?: number;
      reward_points?: number;
    };

    return {
      id: String(row.id),
      family_id: String(row.family_id),
      mission_id: String(row.mission_id),
      kid_id: String(row.kid_id),
      status: row.status as MissionLogWithDetails["status"],
      kid_note: (row.kid_note as string | null) ?? null,
      parent_note: (row.parent_note as string | null) ?? null,
      submitted_at: String(row.submitted_at),
      reviewed_at: (row.reviewed_at as string | null) ?? null,
      rewards_granted: Boolean(row.rewards_granted),
      kid_name: kid.display_name ?? "Jugador",
      mission_title: mission.title ?? "Misión",
      mission_category: mission.category ?? "home",
      reward_resources: normalizeResources(mission.reward_resources),
      reward_energy: Number(mission.reward_energy ?? 0),
      reward_minutes: Number(mission.reward_minutes ?? 0),
      reward_points: Number(mission.reward_points ?? 0),
    };
  });
}

export async function approveMissionLog(params: {
  logId: string;
  reviewerProfileId: string;
  parentNote?: string;
}): Promise<void> {
  if (isDemoMode()) return demo.demoApproveLog(params.logId, params.parentNote);
  const supabase = createClient();
  const { error } = await supabase.rpc("approve_mission_log", {
    p_log_id: params.logId,
    p_reviewer_profile_id: params.reviewerProfileId,
    p_parent_note: params.parentNote?.trim() || null,
  } as never);

  if (error) throw new Error(`Error al aprobar misión: ${error.message}`);
}

export async function rejectMissionLog(params: {
  logId: string;
  reviewerProfileId: string;
  parentNote?: string;
}): Promise<void> {
  if (isDemoMode()) return demo.demoRejectLog(params.logId, params.parentNote);
  const supabase = createClient();
  const { error } = await supabase
    .from("mission_logs")
    .update({
      status: "rejected",
      reviewed_at: new Date().toISOString(),
      reviewed_by: params.reviewerProfileId,
      parent_note: params.parentNote?.trim() || "Revisar y completar de nuevo.",
    } as never)
    .eq("id", params.logId)
    .eq("status", "pending");

  if (error) throw new Error(`Error al devolver misión: ${error.message}`);
}

export async function createQuickMission(params: {
  familyId: string;
  createdByProfileId: string | null;
  assignedKidId: string | null;
  title: string;
  category: MissionCategory;
  recurrence?: MissionRecurrence;
  rewardResources: Resources;
  rewardEnergy: number;
  rewardMinutes: number;
  rewardPoints: number;
}): Promise<void> {
  if (isDemoMode()) {
    return demo.demoCreateMission({
      assignedKidId: params.assignedKidId,
      title: params.title,
      category: params.category,
      recurrence: params.recurrence,
      rewardResources: params.rewardResources,
      rewardEnergy: params.rewardEnergy,
      rewardMinutes: params.rewardMinutes,
      rewardPoints: params.rewardPoints,
    });
  }
  const supabase = createClient();
  const { error } = await supabase.from("missions").insert({
    family_id: params.familyId,
    created_by: params.createdByProfileId,
    assigned_kid_id: params.assignedKidId,
    title: params.title.trim(),
    category: params.category,
    recurrence: params.recurrence ?? "daily",
    reward_resources: params.rewardResources,
    reward_energy: params.rewardEnergy,
    reward_minutes: params.rewardMinutes,
    reward_points: params.rewardPoints,
    is_active: true,
  } as never);

  if (error) throw new Error(`Error al crear misión: ${error.message}`);
}
