import { ProjectBlueprintDef, ProjectBlueprintId } from "@/core-family/projectTypes";

export const PROJECT_BLUEPRINTS: Record<ProjectBlueprintId, ProjectBlueprintDef> = {
  greenhouse: {
    id: "greenhouse",
    title: "Invernadero Solar",
    description: "Estructura con cúpula de vidrio para cultivos y plantas especiales.",
    recommendedTier: "6_8",
    width: 2,
    height: 2,
    color: "#34d399",
    stages: [
      { stage: 1, label: "Cimientos y postes", cost: { wood: 12, stone: 8 }, bonusPoints: 10 },
      { stage: 2, label: "Estructura y cerco", cost: { wood: 13, fiber: 8 }, bonusPoints: 12 },
      { stage: 3, label: "Techo y cultivos", cost: { wood: 10, stone: 12, fiber: 7 }, bonusPoints: 18 },
    ],
  },
  river_bridge: {
    id: "river_bridge",
    title: "Puente del Río",
    description: "Cruza el sector norte para abrir paso a nuevas zonas de expedición.",
    recommendedTier: "9_11",
    width: 3,
    height: 1,
    color: "#f59e0b",
    stages: [
      { stage: 1, label: "Pilares de piedra", cost: { stone: 18 }, bonusPoints: 10 },
      { stage: 2, label: "Vigas principales", cost: { wood: 20, stone: 10 }, bonusPoints: 12 },
      { stage: 3, label: "Tablones del paso", cost: { wood: 22, fiber: 10 }, bonusPoints: 14 },
      { stage: 4, label: "Barandas y faroles", cost: { wood: 18, stone: 22, fiber: 15 }, bonusPoints: 24 },
    ],
  },
  observatory: {
    id: "observatory",
    title: "Observatorio Astronómico",
    description: "Torre elevada con telescopio para explorar mapas y constelaciones.",
    recommendedTier: "12_plus",
    width: 2,
    height: 2,
    color: "#60a5fa",
    stages: [
      { stage: 1, label: "Base de piedra", cost: { stone: 25, wood: 15 }, bonusPoints: 12 },
      { stage: 2, label: "Muros de la torre", cost: { stone: 25, wood: 20 }, bonusPoints: 14 },
      { stage: 3, label: "Plataforma y escalera", cost: { wood: 25, stone: 15, fiber: 10 }, bonusPoints: 16 },
      { stage: 4, label: "Cúpula giratoria", cost: { wood: 15, stone: 15, fiber: 15 }, bonusPoints: 18 },
      { stage: 5, label: "Lente y calibración", cost: { wood: 15, fiber: 15 }, bonusPoints: 30 },
    ],
  },
};

export const PROJECT_BLUEPRINTS_LIST = Object.values(PROJECT_BLUEPRINTS);
