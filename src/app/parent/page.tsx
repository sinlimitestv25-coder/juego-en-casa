"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ParentDashboard } from "@/components/parent/ParentDashboard";
import { getDefaultFamilyId } from "@/lib/config";
import { isParentUnlocked } from "@/core-family/pinAuth";

export default function ParentPage() {
  const router = useRouter();
  const familyId = getDefaultFamilyId();
  const [allowed, setAllowed] = useState(false);

  useEffect(() => {
    if (!familyId) return;
    if (isParentUnlocked(familyId)) {
      setAllowed(true);
    } else {
      router.replace("/");
    }
  }, [familyId, router]);

  if (!familyId) {
    return (
      <main className="mx-auto max-w-xl px-4 py-10 text-slate-200">
        <p className="rounded-xl bg-slate-900 border border-slate-800 p-4 text-sm">
          Configurá el identificador de familia activo para abrir el Panel Parental.
        </p>
      </main>
    );
  }

  if (!allowed) return null;

  return (
    <main className="min-h-screen bg-slate-950">
      <ParentDashboard familyId={familyId} onBackHome={() => router.push("/")} />
    </main>
  );
}
