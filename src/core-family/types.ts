export type ResourceKey = "wood" | "stone" | "fiber";
export type Resources = Record<ResourceKey, number>;
export type BuildItemId = "path" | "fence" | "tree" | "workbench" | "shelter";
export type FamilyRole = "parent" | "kid";
export type AgeTier = "6_8" | "9_11" | "12_plus";
export type MissionCategory = "home" | "study" | "special";
export type MissionRecurrence = "once" | "daily" | "weekly";
export type MissionLogStatus = "pending" | "approved" | "rejected";

export interface BuildItemDef {
  id: BuildItemId;
  label: string;
  cost: Partial<Resources>;
  energyCost: number;
  color: string;
  accentColor: string;
}

export interface PlacedTile {
  x: number;
  y: number;
  itemId: BuildItemId;
  placedAt: string;
}

export interface ProfileRecord {
  id: string;
  family_id: string;
  display_name: string;
  role: FamilyRole;
  age_tier: AgeTier | null;
  energy_balance: number;
  play_minutes_balance: number;
  achievement_points: number;
}

export interface MissionRecord {
  id: string;
  family_id: string;
  assigned_kid_id: string | null;
  title: string;
  description: string | null;
  category: MissionCategory;
  recurrence: MissionRecurrence;
  daily_cap: number;
  reward_resources: Resources;
  reward_energy: number;
  reward_minutes: number;
  reward_points: number;
  is_active: boolean;
}

export interface MissionLogWithDetails {
  id: string;
  family_id: string;
  mission_id: string;
  kid_id: string;
  status: MissionLogStatus;
  kid_note: string | null;
  parent_note: string | null;
  submitted_at: string;
  reviewed_at: string | null;
  rewards_granted: boolean;
  kid_name: string;
  mission_title: string;
  mission_category: MissionCategory;
  reward_resources: Resources;
  reward_energy: number;
  reward_minutes: number;
  reward_points: number;
}

export interface WorldStateRecord {
  id: string;
  family_id: string;
  kid_id: string;
  current_zone: "camp" | "expedition";
  inventory: Resources;
  tiles: PlacedTile[];
  updated_at: string;
}
