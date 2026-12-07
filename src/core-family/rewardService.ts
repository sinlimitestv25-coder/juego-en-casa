import { createClient } from "@/lib/supabase/client";
import { RedemptionStatus, RewardItem, RewardRedemptionRecord } from "./rewardTypes";

export async function listFamilyRewards(familyId: string): Promise<RewardItem[]> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("rewards")
    .select("*")
    .eq("family_id", familyId)
    .eq("is_active", true)
    .order("points_cost", { ascending: true });

  if (error) throw new Error(`Error al cargar recompensas: ${error.message}`);
  return (data ?? []) as RewardItem[];
}

export async function listKidRedemptions(
  familyId: string,
  kidId: string
): Promise<RewardRedemptionRecord[]> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("reward_redemptions")
    .select(
      `
      id,
      family_id,
      reward_id,
      kid_id,
      points_spent,
      status,
      requested_at,
      resolved_at,
      reward:rewards!reward_redemptions_reward_id_fkey(title, reward_type)
    `
    )
    .eq("family_id", familyId)
    .eq("kid_id", kidId)
    .order("requested_at", { ascending: false });

  if (error) throw new Error(`Error al cargar canjes: ${error.message}`);

  return (data ?? []).map((row: Record<string, unknown>) => {
    const reward = (row.reward ?? {}) as { title?: string; reward_type?: RewardItem["reward_type"] };
    return {
      id: String(row.id),
      family_id: String(row.family_id),
      reward_id: String(row.reward_id),
      kid_id: String(row.kid_id),
      points_spent: Number(row.points_spent ?? 0),
      status: row.status as RedemptionStatus,
      requested_at: String(row.requested_at),
      resolved_at: (row.resolved_at as string | null) ?? null,
      reward_title: reward.title ?? "Recompensa",
      reward_type: reward.reward_type ?? "real_life",
    };
  });
}

export async function redeemRewardForKid(params: {
  familyId: string;
  kidId: string;
  reward: RewardItem;
  currentPoints: number;
  currentUnlockedItems?: string[];
}): Promise<{
  nextPoints: number;
  nextUnlockedItems: string[];
  redemptionStatus: RedemptionStatus;
}> {
  const { familyId, kidId, reward, currentPoints, currentUnlockedItems = [] } = params;

  const cost = Math.max(1, Math.floor(Number(reward.points_cost ?? 0)));
  if (currentPoints < cost) {
    throw new Error("No tenés suficientes Puntos de Logro para este canje.");
  }

  const nextPoints = currentPoints - cost;
  const isInGame = reward.reward_type === "in_game";
  const initialStatus: RedemptionStatus = isInGame ? "fulfilled" : "requested";

  const nextUnlockedItems =
    isInGame && reward.unlock_item_id && !currentUnlockedItems.includes(reward.unlock_item_id)
      ? [...currentUnlockedItems, reward.unlock_item_id]
      : currentUnlockedItems;

  const supabase = createClient();

  const { error: redemptionError } = await supabase.from("reward_redemptions").insert({
    family_id: familyId,
    reward_id: reward.id,
    kid_id: kidId,
    points_spent: cost,
    status: initialStatus,
    resolved_at: isInGame ? new Date().toISOString() : null,
  } as never);

  if (redemptionError) throw new Error(`No se pudo registrar el canje: ${redemptionError.message}`);

  const { error: profileError } = await supabase
    .from("profiles")
    .update({ achievement_points: nextPoints } as never)
    .eq("id", kidId)
    .eq("family_id", familyId);

  if (profileError) throw new Error(`No se pudo actualizar el saldo de puntos: ${profileError.message}`);

  if (isInGame && nextUnlockedItems.length !== currentUnlockedItems.length) {
    const { error: worldError } = await supabase
      .from("world_states")
      .update({ unlocked_items: nextUnlockedItems } as never)
      .eq("kid_id", kidId)
      .eq("family_id", familyId);

    if (worldError) throw new Error(`No se pudo desbloquear el ítem en el mundo: ${worldError.message}`);
  }

  return { nextPoints, nextUnlockedItems, redemptionStatus: initialStatus };
}
