const PARENT_UNLOCK_PREFIX = "taller_mundos_parent_pin_ok_";
const UNLOCK_TTL_MS = 1000 * 60 * 30;

export function getExpectedParentPin(): string {
  return process.env.NEXT_PUBLIC_PARENT_PIN ?? "1234";
}

export function verifyParentPin(enteredPin: string): boolean {
  const cleanEntered = enteredPin.trim();
  const expected = getExpectedParentPin().trim();
  return cleanEntered.length >= 4 && cleanEntered === expected;
}

export function setParentUnlocked(familyId: string): void {
  if (typeof window === "undefined" || !familyId) return;
  try {
    window.sessionStorage.setItem(
      `${PARENT_UNLOCK_PREFIX}${familyId}`,
      String(Date.now() + UNLOCK_TTL_MS)
    );
  } catch {
    // Ignorar errores de sessionStorage
  }
}

export function isParentUnlocked(familyId: string): boolean {
  if (typeof window === "undefined" || !familyId) return false;
  try {
    const raw = window.sessionStorage.getItem(`${PARENT_UNLOCK_PREFIX}${familyId}`);
    if (!raw) return false;
    const expiresAt = Number(raw);
    if (!Number.isFinite(expiresAt) || Date.now() > expiresAt) {
      window.sessionStorage.removeItem(`${PARENT_UNLOCK_PREFIX}${familyId}`);
      return false;
    }
    return true;
  } catch {
    return false;
  }
}
