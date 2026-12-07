import { AgeTier, Resources } from "./types";

export type ProjectBlueprintId = "greenhouse" | "river_bridge" | "observatory";

export interface ProjectStageDef {
  stage: number;
  label: string;
  cost: Partial<Resources>;
  bonusPoints: number;
}

export interface ProjectBlueprintDef {
  id: ProjectBlueprintId;
  title: string;
  description: string;
  recommendedTier: AgeTier;
  width: number;
  height: number;
  color: string;
  stages: ProjectStageDef[];
}

export interface ActiveProjectInstance {
  instanceId: string;
  blueprintId: ProjectBlueprintId;
  x: number;
  y: number;
  currentStage: number;
  contributedInStage: Resources;
  completed: boolean;
  updatedAt: string;
}
