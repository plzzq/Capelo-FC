"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Brain,
  CheckCircle2,
  ArrowRightLeft,
  TrendingUp,
  Coins,
  Sparkles,
  Loader2,
  Crown,
} from "lucide-react";
import { PitchView, type PitchPlayerData } from "@/components/PitchView";
import { PlayerAvatar } from "@/components/PlayerAvatar";
import { useApp } from "@/components/AppProvider";
import { FORMATION_LIST } from "@/lib/scoring";
import { cn, formatCoins, formatPoints } from "@/lib/utils";
import type { EvaluatedPlayer, AiStrategy } from "@/lib/ai-assistant";

interface AiResponse {
  round: { name: string; number: number; status: string } | null;
  formation: string;
  strategy: AiStrategy;
  maxBudget: number;
  suggestedLineup: {
    formation: string;
    totalCost: number;
    remainingBudget: number;
    projectedPoints: number;
    summary: string;
    captain: EvaluatedPlayer | null;
    slots: Array<{ slotKey: string; player: EvaluatedPlayer }>;
  };
  swaps: Array<{
    slotKey: string;
    out: EvaluatedPlayer;
    in: EvaluatedPlayer;
    costDiff: number;
    scoreGain: number;
    reason: string;
  }>;
  bargains: EvaluatedPlayer[];
  profitPicks: EvaluatedPlayer[];
  differentials: EvaluatedPlayer[];
  matchupInsights: Array<{
    label: string;
    favorite: string;
    expectedGoals: number;
    cleanSheetLean: string;
  }>;
}

const STRATEGIES: Array<{ id: AiStrategy; label: string; desc: string }> = [
  { id: "equilibrada", label: "Equilibrada", desc: "Balanceia média, confronto e preço" },
  { id: "pontuacao", label: "Pontuação", desc: "Prioriza teto alto e mando de campo" },
  { id: "valorizacao", label: "Valorização", desc: "Foco em multiplicar cartoletas (F$)" },
  { id: "ousada", label: "Ousada", desc: "Apostas acessíveis em jogos favoráveis" },
];

export default function AiAssistantPage() {
  const router = useRouter();
  const { user, patrimony, refreshSession, toast } = useApp();
  const [formation, setFormation] = useState("4-3-3");
  const [strategy, setStrategy] = useState<AiStrategy>("equilibrada");
  const [data, setData] = useState<AiResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [applying, setApplying] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ formation, strategy });
      if (patrimony?.patrimony) qs.set("budget", String(patrimony.patrimony));
      const res = await fetch(`/api/ai-assistant?${qs.toString()}`, { cache: "no-store" });
      if (res.ok) setData(await res.json());
    } finally {
      setLoading(false);
    }
  }, [formation, strategy, patrimony?.patrimony]);

  useEffect(() => {
    void load();
  }, [load]);

  const applyLineup = async () => {
    if (!user) return toast.info("Faça login para aplicar esta escalação ao seu time.");
    if (!data) return;
    setApplying(true);
    try {
      const slots: Record<string, number> = {};
      for (const s of data.suggestedLineup.slots) {
        slots[s.slotKey] = s.player.id;
      }
      const res = await fetch("/api/lineup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          formation: data.suggestedLineup.formation,
          captainPlayerId: data.suggestedLineup.captain?.id ?? null,
          slots,
        }),
      });
      const json = await res.json();
      if (!res.ok) return toast.error(json.error);
      await refreshSession();
      toast.success("Escalação da IA aplicada e salva com sucesso!");
      router.push("/escalacao");
    } finally {
      setApplying(false);
    }
  };

  const pitchSlots: Record<string, PitchPlayerData> = {};
  for (const s of data?.suggestedLineup.slots ?? []) {
    pitchSlots[s.slotKey] = {
      id: s.player.id,
      nickname: s.player.nickname,
      position: s.player.position,
      status: s.player.status,
      price: s.player.price,
      avgPoints: s.player.avgPoints,
      photoUrl: s.player.photoUrl,
      clubShort: s.player.clubShort,
      clubColor: s.player.clubColor,
    };
  }

  const fdrBadge = (fdr: number) => {
    if (fdr <= 2) return "bg-emerald-500/20 text-emerald-300 border-emerald-500/35";
    if (fdr === 3) return "bg-amber-500/15 text-amber-300 border-amber-500/35";
    return "bg-rose-500/15 text-rose-300 border-rose-500/35";
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="mb-1 inline-flex items-center gap-1.5 rounded-full border border-emerald-500/40 bg-emerald-500/12 px-2.5 py-0.5 text-[11px] font-bold text-emerald-300">
            <Brain className="h-3.5 w-3.5" />
            MOTOR ANALÍTICO • {data?.round?.name ?? "Rodada"}
          </div>
          <h1 className="font-display text-2xl font-extrabold text-white sm:text-3xl">
            Assistente Inteligente de Escalação
          </h1>
          <p className="text-xs text-slate-400">
            Analisa dificuldade dos confrontos (FDR), mando de campo, scouts, expectativa de valorização e otimiza dentro do seu patrimônio exato
          </p>
        </div>
        {data && data.round?.status === "open" && (
          <button
            type="button"
            disabled={applying}
            onClick={applyLineup}
            className="fp-btn-primary inline-flex items-center gap-2 rounded-xl px-5 py-3 text-xs sm:text-sm"
          >
            {applying ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
            Aplicar Escalação no Meu Time
          </button>
        )}
      </div>

      {/* Controls */}
      <div className="fp-card space-y-4 p-4 sm:p-5">
        <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
          {STRATEGIES.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setStrategy(s.id)}
              className={cn(
                "rounded-xl border p-3 text-left transition",
                strategy === s.id
                  ? "border-[#00e676] bg-emerald-500/12"
                  : "border-slate-800 bg-slate-900/60 hover:border-slate-700"
              )}
            >
              <p className="font-display text-sm font-bold text-white">{s.label}</p>
              <p className="text-[11px] text-slate-400">{s.desc}</p>
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5">
            {FORMATION_LIST.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFormation(f.id)}
                className={cn(
                  "rounded-lg border px-3 py-1.5 text-xs font-bold",
                  formation === f.id
                    ? "border-[#00e676] bg-[#00e676] text-slate-950"
                    : "border-slate-800 bg-slate-900 text-slate-300"
                )}
              >
                {f.id}
              </button>
            ))}
          </div>
          {data && (
            <div className="flex items-center gap-4 font-mono text-xs tabular-nums">
              <span className="text-slate-400">
                Orçamento: <strong className="text-amber-300">{formatCoins(data.maxBudget)}</strong>
              </span>
              <span className="text-slate-400">
                Custo: <strong className="text-white">{formatCoins(data.suggestedLineup.totalCost)}</strong>
              </span>
              <span className="text-slate-400">
                Projeção: <strong className="text-emerald-400">{formatPoints(data.suggestedLineup.projectedPoints)} pts</strong>
              </span>
            </div>
          )}
        </div>
      </div>

      {loading || !data ? (
        <div className="flex h-64 items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-emerald-400" />
        </div>
      ) : (
        <>
          <div className="rounded-2xl border border-emerald-500/35 bg-emerald-500/10 p-4 text-sm leading-relaxed text-emerald-50">
            <strong className="text-emerald-300">Diagnóstico IA: </strong>
            {data.suggestedLineup.summary}
          </div>

          <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
            <div className="xl:col-span-5">
              <PitchView
                formation={data.suggestedLineup.formation}
                slots={pitchSlots}
                captainPlayerId={data.suggestedLineup.captain?.id ?? null}
                interactive={false}
              />
            </div>

            <div className="fp-card p-5 xl:col-span-7">
              <h2 className="mb-3 font-display text-lg font-bold text-white">
                Justificativa de Cada Recomendação
              </h2>
              <div className="max-h-[560px] space-y-2.5 overflow-y-auto pr-1">
                {data.suggestedLineup.slots.map(({ slotKey, player }) => (
                  <div
                    key={slotKey}
                    className="flex items-start justify-between gap-3 rounded-xl border border-slate-800/90 bg-slate-900/55 p-3"
                  >
                    <div className="flex items-start gap-3">
                      <PlayerAvatar
                        nickname={player.nickname}
                        position={player.position}
                        photoUrl={player.photoUrl}
                        clubShort={player.clubShort}
                        clubColor={player.clubColor}
                        status={player.status}
                        size={40}
                      />
                      <div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-sm font-bold text-white">{player.nickname}</span>
                          {data.suggestedLineup.captain?.id === player.id && (
                            <span className="inline-flex items-center gap-0.5 rounded bg-amber-400 px-1.5 py-0 text-[9px] font-black text-slate-950">
                              <Crown className="h-2.5 w-2.5" /> CAP
                            </span>
                          )}
                          <span className={`rounded border px-1.5 py-0 text-[9px] font-bold ${fdrBadge(player.fdr)}`}>
                            FDR {player.fdr}/5 • {player.matchLabel}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-slate-300 leading-snug">{player.reason}</p>
                      </div>
                    </div>
                    <div className="shrink-0 text-right font-mono text-xs tabular-nums">
                      <p className="font-bold text-amber-300">{formatCoins(player.price)}</p>
                      <p className="text-[10px] text-emerald-400">IA {player.aiScore.toFixed(1)}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Targeted Swaps for Current User's Saved Lineup */}
          {data.swaps.length > 0 && (
            <div className="fp-card p-5 space-y-3">
              <div className="flex items-center gap-2">
                <ArrowRightLeft className="h-4 w-4 text-amber-400" />
                <h2 className="font-display text-lg font-bold text-white">
                  Substituições Sugeridas para o Seu Time Atual
                </h2>
              </div>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {data.swaps.map((sw) => (
                  <div key={sw.slotKey} className="rounded-xl border border-slate-800 bg-slate-900/60 p-4 space-y-2 text-xs">
                    <div className="flex items-center justify-between font-bold">
                      <span className="text-rose-300">SAI: {sw.out.nickname} ({formatCoins(sw.out.price)})</span>
                      <span className="text-emerald-400">ENTRA: {sw.in.nickname} ({formatCoins(sw.in.price)})</span>
                    </div>
                    <p className="text-slate-300 leading-relaxed">{sw.reason}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Market Opportunity Buckets */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
            {[
              { title: "Bons e Baratos", icon: Coins, color: "text-amber-300", items: data.bargains },
              { title: "Potencial de Valorização", icon: TrendingUp, color: "text-emerald-400", items: data.profitPicks },
              { title: "Apostas / Diferenciais", icon: Sparkles, color: "text-sky-300", items: data.differentials },
            ].map((bucket) => {
              const Icon = bucket.icon;
              return (
                <div key={bucket.title} className="fp-card p-4 space-y-3">
                  <div className="flex items-center gap-2">
                    <Icon className={`h-4 w-4 ${bucket.color}`} />
                    <h3 className="font-display text-sm font-bold text-white">{bucket.title}</h3>
                  </div>
                  <div className="space-y-2">
                    {bucket.items.slice(0, 4).map((p) => (
                      <div key={p.id} className="flex items-center justify-between rounded-xl bg-slate-900/60 px-3 py-2 text-xs">
                        <div>
                          <p className="font-bold text-white">{p.nickname} <span className="text-[10px] text-slate-400">({p.position})</span></p>
                          <p className="text-[10px] text-slate-400">{p.matchLabel} • Méd. {formatPoints(p.avgPoints)}</p>
                        </div>
                        <span className="font-mono font-bold text-amber-300">{formatCoins(p.price)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
