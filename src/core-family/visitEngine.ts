import { ResourceKey, Resources } from "./types";
import { DonationValidationResult, VisitPermissions } from "./visitTypes";

const RESOURCE_KEYS: ResourceKey[] = ["wood", "stone", "fiber"];

export const DEFAULT_VISIT_PERMISSIONS: VisitPermissions = {
  allowVisits: true,
  allowDonations: true,
  dailyResourceCap: 25,
};

function sanitizeNonNegInt(n: unknown): number {
  const num = Number(n ?? 0);
  if (!Number.isFinite(num) || num <= 0) return 0;
  return Math.floor(num);
}

export function computeResourceDonation(params: {
  donorKidId: string;
  recipientKidId: string;
  donorInventory: Resources;
  recipientInventory: Resources;
  requestedAmount: Partial<Resources>;
  alreadyDonatedToday: Partial<Resources>;
  permissions?: VisitPermissions;
}): DonationValidationResult {
  const {
    donorKidId,
    recipientKidId,
    donorInventory,
    recipientInventory,
    requestedAmount,
    alreadyDonatedToday,
    permissions = DEFAULT_VISIT_PERMISSIONS,
  } = params;

  const empty: Resources = { wood: 0, stone: 0, fiber: 0 };
  const fail = (reason: string): DonationValidationResult => ({
    ok: false,
    reason,
    sanitizedAmount: empty,
    donorNextInventory: { ...donorInventory },
    recipientNextInventory: { ...recipientInventory },
    bonusPointsForDonor: 0,
  });

  if (donorKidId === recipientKidId) return fail("Ya estás en tu propio campamento.");
  if (!permissions.allowVisits || !permissions.allowDonations) {
    return fail("Las donaciones están pausadas en este campamento.");
  }

  const sanitizedAmount: Resources = { wood: 0, stone: 0, fiber: 0 };
  const donorNextInventory: Resources = { ...donorInventory };
  const recipientNextInventory: Resources = { ...recipientInventory };
  let totalDonatedUnits = 0;

  for (const key of RESOURCE_KEYS) {
    const wanted = sanitizeNonNegInt(requestedAmount[key]);
    const available = sanitizeNonNegInt(donorInventory[key]);
    const sentToday = sanitizeNonNegInt(alreadyDonatedToday[key]);
    const remainingCap = Math.max(0, permissions.dailyResourceCap - sentToday);

    const allowed = Math.min(wanted, available, remainingCap);
    sanitizedAmount[key] = allowed;
    donorNextInventory[key] = available - allowed;
    recipientNextInventory[key] = sanitizeNonNegInt(recipientInventory[key]) + allowed;
    totalDonatedUnits += allowed;
  }

  if (totalDonatedUnits <= 0) {
    return fail("Revisá la cantidad: puede superar tu inventario o el tope diario de donación.");
  }

  const bonusPointsForDonor = Math.min(5, Math.max(1, Math.floor(totalDonatedUnits / 5)));

  return { ok: true, sanitizedAmount, donorNextInventory, recipientNextInventory, bonusPointsForDonor };
}
