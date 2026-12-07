import React from "react";
import { ProfileSelector } from "@/components/profile/ProfileSelector";

export default function HomePage() {
  const familyId = process.env.NEXT_PUBLIC_DEFAULT_FAMILY_ID ?? "";

  return (
    <main className="min-h-screen bg-slate-950">
      <ProfileSelector familyId={familyId} />
    </main>
  );
}
