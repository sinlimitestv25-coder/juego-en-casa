export type RewardKind = "real_life" | "in_game";
export type RedemptionStatus = "requested" | "fulfilled" | "cancelled";

export interface RewardItem {
  id: string;
  family_id: string;
  title: string;
  description: string | null;
  reward_type: RewardKind;
  points_cost: number;
  unlock_item_id?: string | null;
  is_active: boolean;
}

export interface RewardRedemptionRecord {
  id: string;
  family_id: string;
  reward_id: string;
  kid_id: string;
  points_spent: number;
  status: RedemptionStatus;
  requested_at: string;
  resolved_at: string | null;
  reward_title?: string;
  reward_type?: RewardKind;
  kid_name?: string;
}

export interface RedemptionValidationResult {
  ok: boolean;
  reason?: string;
  nextPoints: number;
  pointsSpent: number;
}
