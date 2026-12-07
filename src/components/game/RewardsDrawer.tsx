"use client";

import React, { useState } from "react";
import { RedemptionStatus, RewardItem, RewardKind, RewardRedemptionRecord } from "@/core-family/rewardTypes";
import { evaluateRewardRedemption } from "@/core-family/rewardEngine";
import { redeemRewardForKid } from "@/core-family/rewardService";

interface RewardsDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  familyId: string;
  kidId: string;
  kidName: string;
  achievementPoints: number;
  unlockedItems: string[];
  rewards: RewardItem[];
  redemptions: RewardRedemptionRecord[];
  onRedeemed: (payload: {
    nextPoints: number;
    nextUnlockedItems: string[];
    newRecord: RewardRedemptionRecord;
  }) => void;
}

const STATUS_LABELS: Record<RedemptionStatus, string> = {
  requested: "Solicitado",
  fulfilled: "Entregado / Activo",
  cancelled: "Cancelado",
};

export function RewardsDrawer({
  isOpen,
  onClose,
  familyId,
  kidId,
  kidName,
  achievementPoints,
  unlockedItems,
  rewards,
  redemptions,
  onRedeemed,
}: RewardsDrawerProps) {
  const [filterType, setFilterType] = useState<"all" | RewardKind>("all");
  const [redeemingId, setRedeemingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  if (!isOpen) return null;

  const visibleRewards = filterType === "all" ? rewards : rewards.filter((r) => r.reward_type === filterType);

  async function handleRedeem(reward: RewardItem) {
    const alreadyUnlocked = Boolean(reward.unlock_item_id && unlockedItems.includes(reward.unlock_item_id));

    const check = evaluateRewardRedemption({ currentPoints: achievementPoints, reward, alreadyUnlocked });

    if (!check.ok) {
      setFeedback({ type: "err", text: check.reason ?? "No se puede canjear este premio." });
      return;
    }

    setRedeemingId(reward.id);
    setFeedback(null);

    try {
      const result = await redeemRewardForKid({
        familyId,
        kidId,
        reward,
        currentPoints: achievementPoints,
        currentUnlockedItems: unlockedItems,
      });

      const newRecord: RewardRedemptionRecord = {
        id: `local_${Date.now()}`,
        family_id: familyId,
        reward_id: reward.id,
        kid_id: kidId,
        points_spent: check.pointsSpent,
        status: result.redemptionStatus,
        requested_at: new Date().toISOString(),
        resolved_at: result.redemptionStatus === "fulfilled" ? new Date().toISOString() : null,
        reward_title: reward.title,
        reward_type: reward.reward_type,
      };

      onRedeemed({ nextPoints: result.nextPoints, nextUnlockedItems: result.nextUnlockedItems, newRecord });

      setFeedback({
        type: "ok",
        text:
          reward.reward_type === "in_game"
            ? `¡Canjeaste "${reward.title}" y ya está disponible en tu juego!`
            : `¡Canjeaste "${reward.title}"! Quedó marcado para coordinar en familia.`,
      });
    } catch (err) {
      setFeedback({ type: "err", text: err instanceof Error ? err.message : "No se pudo completar el canje." });
    } finally {
      setRedeemingId(null);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/75 backdrop-blur-sm">
      <aside className="relative h-full w-full max-w-md overflow-y-auto bg-slate-900 border-l border-slate-800 p-4 sm:p-5 text-slate-100 flex flex-col gap-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold text-white">Tienda de Premios</h2>
            <p className="text-xs text-slate-400">
              {kidName} · Tenés <strong className="text-purple-300">{achievementPoints} pts</strong>
            </p>
          </div>
          <button type="button" onClick={onClose} className="rounded-xl bg-slate-800 hover:bg-slate-700 px-3 py-2 text-xs font-semibold text-slate-200">
            Cerrar
          </button>
        </div>

        <div className="flex flex-wrap gap-2">
          {([
            { id: "all", label: "Todos" },
            { id: "in_game", label: "En el juego" },
            { id: "real_life", label: "Premios reales" },
          ] as const).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setFeedback(null);
                setFilterType(tab.id);
              }}
              className={`rounded-xl px-3 py-1.5 text-xs font-semibold border transition ${
                filterType === tab.id ? "bg-purple-400 text-slate-950 border-purple-300" : "bg-slate-800 text-slate-300 border-slate-700"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {feedback && (
          <div
            className={`rounded-xl border px-3.5 py-2.5 text-xs ${
              feedback.type === "ok"
                ? "bg-emerald-950/80 border-emerald-700/60 text-emerald-200"
                : "bg-rose-950/80 border-rose-700/60 text-rose-200"
            }`}
          >
            {feedback.text}
          </div>
        )}

        <div className="space-y-3">
          {visibleRewards.length === 0 ? (
            <p className="rounded-xl bg-slate-950/70 border border-slate-800 p-4 text-xs text-slate-400">
              No hay recompensas disponibles en esta categoría.
            </p>
          ) : (
            visibleRewards.map((reward) => {
              const alreadyUnlocked = Boolean(reward.unlock_item_id && unlockedItems.includes(reward.unlock_item_id));
              const check = evaluateRewardRedemption({ currentPoints: achievementPoints, reward, alreadyUnlocked });
              const isBusy = redeemingId === reward.id;

              return (
                <div key={reward.id} className="rounded-2xl bg-slate-950/85 border border-slate-800 p-3.5 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span
                        className={`inline-block rounded-md border px-2 py-0.5 text-[11px] font-semibold ${
                          reward.reward_type === "in_game"
                            ? "bg-sky-950/80 text-sky-200 border-sky-800/60"
                            : "bg-amber-950/80 text-amber-200 border-amber-800/60"
                        }`}
                      >
                        {reward.reward_type === "in_game" ? "En el juego" : "Premio real"}
                      </span>
                      <h3 className="mt-1 text-sm font-bold text-white">{reward.title}</h3>
                      {reward.description && <p className="text-xs text-slate-400 mt-0.5">{reward.description}</p>}
                    </div>
                    <span className="shrink-0 rounded-lg bg-purple-950/90 border border-purple-700/60 px-2.5 py-1 text-xs font-bold text-purple-200">
                      {reward.points_cost} pts
                    </span>
                  </div>

                  <button
                    type="button"
                    disabled={!check.ok || isBusy}
                    onClick={() => void handleRedeem(reward)}
                    className={`w-full rounded-xl py-2 text-xs font-semibold transition ${
                      alreadyUnlocked
                        ? "bg-slate-800 text-emerald-300 border border-emerald-800/60"
                        : check.ok
                        ? "bg-purple-500 hover:bg-purple-400 text-slate-950"
                        : "bg-slate-800/60 text-slate-500 cursor-not-allowed"
                    }`}
                  >
                    {alreadyUnlocked
                      ? "Desbloqueado ✓"
                      : isBusy
                      ? "Canjeando..."
                      : check.ok
                      ? "Canjear puntos"
                      : `Faltan ${Math.max(0, reward.points_cost - achievementPoints)} pts`}
                  </button>
                </div>
              );
            })
          )}
        </div>

        <div className="space-y-2 pt-2 border-t border-slate-800">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-400">Mis canjes recientes</h3>
          {redemptions.length === 0 ? (
            <p className="text-xs text-slate-500">Todavía no hiciste canjes.</p>
          ) : (
            <div className="space-y-2">
              {redemptions.slice(0, 6).map((item) => (
                <div key={item.id} className="rounded-xl bg-slate-950/70 border border-slate-800 px-3 py-2 flex items-center justify-between gap-2 text-xs">
                  <div>
                    <p className="font-semibold text-slate-200">{item.reward_title ?? "Recompensa"}</p>
                    <p className="text-[11px] text-slate-400">-{item.points_spent} pts</p>
                  </div>
                  <span className="rounded-md bg-slate-800 px-2 py-0.5 text-[11px] text-slate-300">{STATUS_LABELS[item.status]}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
