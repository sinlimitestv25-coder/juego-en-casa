import { Resources } from "./types";

export interface VisitPermissions {
  allowVisits: boolean;
  allowDonations: boolean;
  dailyResourceCap: number;
}

export interface DonationValidationResult {
  ok: boolean;
  reason?: string;
  sanitizedAmount: Resources;
  donorNextInventory: Resources;
  recipientNextInventory: Resources;
  bonusPointsForDonor: number;
}
