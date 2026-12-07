import React from "react";
import { getDefaultFamilyId } from "@/lib/config";
import { ProfileSelector } from "@/components/profile/ProfileSelector";

export default function HomePage() {
  const familyId = getDefaultFamilyId();

  return (
    <main className="min-h-screen bg-slate-950">
      <ProfileSelector familyId={familyId} />
    </main>
  );
}
