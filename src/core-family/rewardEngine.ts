import { RedemptionValidationResult, RewardItem } from "./rewardTypes";

export function evaluateRewardRedemption(params: {
  currentPoints: number;
  reward: RewardItem;
  alreadyUnlocked?: boolean;
}): RedemptionValidationResult {
  const { currentPoints, reward, alreadyUnlocked = false } = params;

  const cleanPoints = Math.max(0, Math.floor(Number(currentPoints ?? 0)));
  const cost = Math.max(1, Math.floor(Number(reward.points_cost ?? 0)));

  if (!reward.is_active) {
    return { ok: false, reason: "Esta recompensa no está disponible en este momento.", nextPoints: cleanPoints, pointsSpent: 0 };
  }
  if (reward.reward_type === "in_game" && alreadyUnlocked) {
    return { ok: false, reason: "Ya desbloqueaste este premio dentro del juego.", nextPoints: cleanPoints, pointsSpent: 0 };
  }
  if (cleanPoints < cost) {
    return { ok: false, reason: `Te faltan ${cost - cleanPoints} pts para canjear "${reward.title}".`, nextPoints: cleanPoints, pointsSpent: 0 };
  }
  return { ok: true, nextPoints: cleanPoints - cost, pointsSpent: cost };
}
