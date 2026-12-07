import { PROJECT_BLUEPRINTS } from "@/game-engine/projectCatalog";
import { ActiveProjectInstance, ProjectStageDef } from "./projectTypes";
import { ResourceKey, Resources } from "./types";

const RESOURCE_KEYS: ResourceKey[] = ["wood", "stone", "fiber"];

export function getCurrentProjectStage(
  project: ActiveProjectInstance
): ProjectStageDef | null {
  const blueprint = PROJECT_BLUEPRINTS[project.blueprintId];
  if (!blueprint || project.completed) return null;
  return blueprint.stages[project.currentStage] ?? null;
}

export function getRemainingForCurrentStage(project: ActiveProjectInstance): Resources {
  const stage = getCurrentProjectStage(project);
  if (!stage) return { wood: 0, stone: 0, fiber: 0 };

  return {
    wood: Math.max(0, (stage.cost.wood ?? 0) - (project.contributedInStage.wood ?? 0)),
    stone: Math.max(0, (stage.cost.stone ?? 0) - (project.contributedInStage.stone ?? 0)),
    fiber: Math.max(0, (stage.cost.fiber ?? 0) - (project.contributedInStage.fiber ?? 0)),
  };
}

export interface ContributeResult {
  updatedProject: ActiveProjectInstance;
  nextInventory: Resources;
  stageCompleted: boolean;
  projectCompleted: boolean;
  earnedPoints: number;
}

export function contributeResourcesToProject(
  project: ActiveProjectInstance,
  inventory: Resources
): ContributeResult | null {
  const blueprint = PROJECT_BLUEPRINTS[project.blueprintId];
  const stage = getCurrentProjectStage(project);
  if (!blueprint || !stage || project.completed) return null;

  const nextInventory: Resources = { ...inventory };
  const nextContributed: Resources = {
    wood: project.contributedInStage.wood ?? 0,
    stone: project.contributedInStage.stone ?? 0,
    fiber: project.contributedInStage.fiber ?? 0,
  };

  let movedAny = false;

  for (const key of RESOURCE_KEYS) {
    const neededTotal = stage.cost[key] ?? 0;
    const alreadyInStage = nextContributed[key] ?? 0;
    const missing = Math.max(0, neededTotal - alreadyInStage);
    const available = Math.max(0, nextInventory[key] ?? 0);

    if (missing > 0 && available > 0) {
      const transfer = Math.min(missing, available);
      nextContributed[key] = alreadyInStage + transfer;
      nextInventory[key] = available - transfer;
      movedAny = true;
    }
  }

  if (!movedAny) return null;

  const isStageComplete = RESOURCE_KEYS.every(
    (key) => (nextContributed[key] ?? 0) >= (stage.cost[key] ?? 0)
  );

  if (!isStageComplete) {
    return {
      updatedProject: {
        ...project,
        contributedInStage: nextContributed,
        updatedAt: new Date().toISOString(),
      },
      nextInventory,
      stageCompleted: false,
      projectCompleted: false,
      earnedPoints: 0,
    };
  }

  const nextStageNumber = project.currentStage + 1;
  const isAllStagesDone = nextStageNumber >= blueprint.stages.length;

  return {
    updatedProject: {
      ...project,
      currentStage: nextStageNumber,
      contributedInStage: { wood: 0, stone: 0, fiber: 0 },
      completed: isAllStagesDone,
      updatedAt: new Date().toISOString(),
    },
    nextInventory,
    stageCompleted: true,
    projectCompleted: isAllStagesDone,
    earnedPoints: stage.bonusPoints,
  };
}
