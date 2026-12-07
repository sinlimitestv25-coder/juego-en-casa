import { BuildItemDef, BuildItemId, Resources } from "@/core-family/types";

export const BUILD_CATALOG: Record<BuildItemId, BuildItemDef> = {
  path: { id: "path", label: "Camino", cost: { wood: 4 }, energyCost: 1, color: "#c8a26b", accentColor: "#9e7742" },
  fence: { id: "fence", label: "Cerca", cost: { wood: 6 }, energyCost: 2, color: "#8d5b32", accentColor: "#5c381b" },
  tree: { id: "tree", label: "Árbol", cost: { fiber: 8, wood: 4 }, energyCost: 2, color: "#3b8c4a", accentColor: "#245e2e" },
  workbench: { id: "workbench", label: "Mesa", cost: { wood: 10, stone: 8 }, energyCost: 3, color: "#7c8794", accentColor: "#4f5863" },
  shelter: { id: "shelter", label: "Refugio", cost: { wood: 25, stone: 15, fiber: 8 }, energyCost: 5, color: "#b85d3b", accentColor: "#7a3820" },
};

export const BUILD_ITEMS_LIST = Object.values(BUILD_CATALOG);

export function canAffordBuild(
  item: BuildItemDef,
  inventory: Resources,
  energyBalance: number,
  playMinutesBalance: number,
  isResting: boolean
): { ok: boolean; reason?: string } {
  if (isResting || playMinutesBalance <= 0) {
    return { ok: false, reason: "Modo descanso: completá misiones para sumar minutos." };
  }
  if (energyBalance < item.energyCost) {
    return { ok: false, reason: `Falta energía (necesitás ${item.energyCost}).` };
  }
  const keys: (keyof Resources)[] = ["wood", "stone", "fiber"];
  for (const key of keys) {
    const needed = item.cost[key] ?? 0;
    if ((inventory[key] ?? 0) < needed) {
      return { ok: false, reason: `Faltan recursos para ${item.label}.` };
    }
  }
  return { ok: true };
}
