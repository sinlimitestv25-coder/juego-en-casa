import { RewardKind } from "./rewardTypes";

export interface StarterRewardSeed {
  title: string;
  description: string;
  reward_type: RewardKind;
  points_cost: number;
  unlock_item_id?: string;
}

export const STARTER_REWARDS: StarterRewardSeed[] = [
  { title: "Farol Dorado para el Campamento", description: "Desbloquea un ítem decorativo especial para iluminar tu base.", reward_type: "in_game", points_cost: 35, unlock_item_id: "golden_lantern" },
  { title: "Elegir merienda o postre del día", description: "Canje real: elegís la merienda o el postre dentro de lo acordado en casa.", reward_type: "real_life", points_cost: 45 },
  { title: "Elegir película o juego familiar", description: "Canje real: elegís la película o el juego grupal del fin de semana.", reward_type: "real_life", points_cost: 90 },
  { title: "Paseo o salida especial", description: "Canje real: plan o salida especial coordinada con mamá y papá.", reward_type: "real_life", points_cost: 200 },
];
