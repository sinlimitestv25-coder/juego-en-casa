export const DEMO_FAMILY_ID = "11111111-1111-4111-8111-111111111101";

/** Modo demo: datos ficticios guardados en el navegador, sin Supabase. */
export function isDemoMode(): boolean {
  return (
    process.env.NEXT_PUBLIC_DEMO_MODE === "true" ||
    !process.env.NEXT_PUBLIC_SUPABASE_URL ||
    !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  );
}

export function getDefaultFamilyId(): string {
  return process.env.NEXT_PUBLIC_DEFAULT_FAMILY_ID || (isDemoMode() ? DEMO_FAMILY_ID : "");
}
