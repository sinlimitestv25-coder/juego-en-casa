"use client";

import React, { useState } from "react";
import { ProfileRecord, Resources } from "@/core-family/types";
import { computeResourceDonation } from "@/core-family/visitEngine";

interface VisitBrotherModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentKid: ProfileRecord;
  siblings: ProfileRecord[];
  visitingKid: ProfileRecord | null;
  donorInventory: Resources;
  recipientInventory: Resources;
  alreadyDonatedToday: Resources;
  onStartVisit: (targetKidId: string) => void;
  onReturnOwnCamp: () => void;
  onConfirmDonation: (params: {
    recipientKidId: string;
    donatedAmount: Resources;
    donorNextInventory: Resources;
    recipientNextInventory: Resources;
    bonusPointsForDonor: number;
  }) => void;
}

export function VisitBrotherModal({
  isOpen,
  onClose,
  currentKid,
  siblings,
  visitingKid,
  donorInventory,
  recipientInventory,
  alreadyDonatedToday,
  onStartVisit,
  onReturnOwnCamp,
  onConfirmDonation,
}: VisitBrotherModalProps) {
  const [woodToSend, setWoodToSend] = useState<number>(5);
  const [stoneToSend, setStoneToSend] = useState<number>(0);
  const [fiberToSend, setFiberToSend] = useState<number>(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  const otherSiblings = siblings.filter((s) => s.id !== currentKid.id && s.role === "kid");

  function handleDonateSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!visitingKid) {
      setErrorMsg("Elegí primero el campamento de un hermano para donar.");
      return;
    }

    const result = computeResourceDonation({
      donorKidId: currentKid.id,
      recipientKidId: visitingKid.id,
      donorInventory,
      recipientInventory,
      requestedAmount: { wood: woodToSend, stone: stoneToSend, fiber: fiberToSend },
      alreadyDonatedToday,
    });

    if (!result.ok) {
      setErrorMsg(result.reason ?? "No se pudo realizar la donación.");
      return;
    }

    onConfirmDonation({
      recipientKidId: visitingKid.id,
      donatedAmount: result.sanitizedAmount,
      donorNextInventory: result.donorNextInventory,
      recipientNextInventory: result.recipientNextInventory,
      bonusPointsForDonor: result.bonusPointsForDonor,
    });

    setWoodToSend(0);
    setStoneToSend(0);
    setFiberToSend(0);
    setSuccessMsg(
      `Donaste ${result.sanitizedAmount.wood}M · ${result.sanitizedAmount.stone}P · ${result.sanitizedAmount.fiber}F a ${visitingKid.display_name} (+${result.bonusPointsForDonor} pts).`
    );
  }

  const qty = (label: string, value: number, max: number, set: (n: number) => void) => (
    <div>
      <label className="block text-[11px] text-slate-400 mb-1">{label}</label>
      <input
        type="number"
        min={0}
        max={max}
        value={value}
        onChange={(e) => set(Number(e.target.value))}
        className="w-full rounded-xl bg-slate-900 border border-slate-700 px-2.5 py-1.5 text-sm text-white"
      />
    </div>
  );

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/75 backdrop-blur-sm">
      <aside className="relative h-full w-full max-w-md overflow-y-auto bg-slate-900 border-l border-slate-800 p-4 sm:p-5 text-slate-100 flex flex-col gap-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold text-white">Mundos de Hermanos</h2>
            <p className="text-xs text-slate-400">Visitá otros campamentos y compartí recursos de tu inventario.</p>
          </div>
          <button type="button" onClick={onClose} className="rounded-xl bg-slate-800 hover:bg-slate-700 px-3 py-2 text-xs font-semibold text-slate-200">
            Cerrar
          </button>
        </div>

        <div className="rounded-2xl bg-slate-950/80 border border-slate-800 p-3.5 flex items-center justify-between gap-2">
          <div className="text-xs">
            {visitingKid ? (
              <p className="text-amber-300 font-semibold">Visitando a {visitingKid.display_name} (solo lectura de mapa)</p>
            ) : (
              <p className="text-slate-300">Estás en tu propio campamento ({currentKid.display_name}).</p>
            )}
            <p className="text-slate-400 mt-0.5">
              Tu inventario: <strong>{donorInventory.wood}M</strong> · <strong>{donorInventory.stone}P</strong> · <strong>{donorInventory.fiber}F</strong>
            </p>
          </div>

          {visitingKid && (
            <button
              type="button"
              onClick={() => {
                setErrorMsg(null);
                setSuccessMsg(null);
                onReturnOwnCamp();
              }}
              className="shrink-0 rounded-xl bg-sky-500 hover:bg-sky-400 px-3 py-2 text-xs font-semibold text-slate-950"
            >
              Mi base
            </button>
          )}
        </div>

        <div className="space-y-2">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-400">Elegir campamento</h3>
          {otherSiblings.length === 0 ? (
            <p className="text-xs text-slate-400">No hay otros perfiles de hermanos disponibles.</p>
          ) : (
            <div className="grid grid-cols-1 gap-2">
              {otherSiblings.map((sib) => {
                const isCurrentVisit = visitingKid?.id === sib.id;
                return (
                  <button
                    key={sib.id}
                    type="button"
                    onClick={() => {
                      setErrorMsg(null);
                      setSuccessMsg(null);
                      onStartVisit(sib.id);
                    }}
                    className={`rounded-xl border px-3.5 py-2.5 text-left flex items-center justify-between transition ${
                      isCurrentVisit
                        ? "bg-amber-500/20 border-amber-400 text-white"
                        : "bg-slate-950/70 border-slate-800 hover:bg-slate-800 text-slate-200"
                    }`}
                  >
                    <span className="text-sm font-semibold">{sib.display_name}</span>
                    <span className="text-xs text-amber-300">{isCurrentVisit ? "Visitando ✓" : "Visitar →"}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {visitingKid && (
          <form onSubmit={handleDonateSubmit} className="rounded-2xl bg-slate-950/85 border border-slate-800 p-4 space-y-3">
            <h3 className="text-sm font-bold text-white">Donar a {visitingKid.display_name}</h3>

            <div className="grid grid-cols-3 gap-2">
              {qty("Madera", woodToSend, donorInventory.wood, setWoodToSend)}
              {qty("Piedra", stoneToSend, donorInventory.stone, setStoneToSend)}
              {qty("Fibra", fiberToSend, donorInventory.fiber, setFiberToSend)}
            </div>

            {errorMsg && <p className="text-xs text-rose-300">{errorMsg}</p>}
            {successMsg && <p className="text-xs text-emerald-300">{successMsg}</p>}

            <button type="submit" className="w-full rounded-xl bg-emerald-500 hover:bg-emerald-400 py-2.5 text-xs font-semibold text-slate-950 transition">
              Enviar donación
            </button>
          </form>
        )}
      </aside>
    </div>
  );
}
