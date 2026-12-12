"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Target, Trophy, CheckCircle2, Info, Minus, Plus, Loader2 } from "lucide-react";
import { ClubBadge, UserCrestSvg } from "@/components/BrandMark";
import { useApp } from "@/components/AppProvider";
import { formatDateTimeBr } from "@/lib/utils";
import type { CrestConfig } from "@/db/schema";

interface PredMatch {
  id: number;
  stadium: string;
  kickoffAt: string;
  status: string;
  homeScore: number;
  awayScore: number;
  homeClub: { name: string; shortName: string; primaryColor: string; secondaryColor: string; logoUrl?: string | null };
  awayClub: { name: string; shortName: string; primaryColor: string; secondaryColor: string; logoUrl?: string | null };
  myPrediction: {
    predictedHome: number;
    predictedAway: number;
    predictedWinner: string;
    predictedTotalGoals: "under_2_5" | "over_2_5";
    pointsEarned: number;
    isScored: boolean;
  } | null;
}

export default function PredictionsPage() {
  const { user, toast } = useApp();
  const [roundName, setRoundName] = useState("Rodada 12");
  const [matches, setMatches] = useState<PredMatch[]>([]);
  const [drafts, setDrafts] = useState<
    Record<number, { home: number; away: number; line: "under_2_5" | "over_2_5" }>
  >({});
  const [leaderboard, setLeaderboard] = useState<
    Array<{ rank: number; id: string; name: string; clubName: string; crestConfig: CrestConfig; predictionPoints: number }>
  >([]);
  const [savingId, setSavingId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    const res = await fetch("/api/predictions", { cache: "no-store" });
    if (res.ok) {
      const d = await res.json();
      setMatches(d.matches ?? []);
      setLeaderboard(d.leaderboard ?? []);
      if (d.activeRound) setRoundName(d.activeRound.name);
      const nextDrafts: Record<number, { home: number; away: number; line: "under_2_5" | "over_2_5" }> = {};
      for (const m of (d.matches ?? []) as PredMatch[]) {
        const h = m.myPrediction?.predictedHome ?? 1;
        const a = m.myPrediction?.predictedAway ?? 1;
        nextDrafts[m.id] = {
          home: h,
          away: a,
          line: m.myPrediction?.predictedTotalGoals ?? (h + a >= 3 ? "over_2_5" : "under_2_5"),
        };
      }
      setDrafts(nextDrafts);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load, user?.id]);

  const updateScore = (matchId: number, side: "home" | "away", delta: number) => {
    setDrafts((prev) => {
      const cur = prev[matchId] ?? { home: 1, away: 1, line: "under_2_5" };
      const nextH = side === "home" ? Math.max(0, Math.min(12, cur.home + delta)) : cur.home;
      const nextA = side === "away" ? Math.max(0, Math.min(12, cur.away + delta)) : cur.away;
      return {
        ...prev,
        [matchId]: { home: nextH, away: nextA, line: nextH + nextA >= 3 ? "over_2_5" : "under_2_5" },
      };
    });
  };

  const savePrediction = async (matchId: number) => {
    if (!user) return toast.info("Faça login para registrar seus palpites.");
    const d = drafts[matchId];
    if (!d) return;
    setSavingId(matchId);
    try {
      const res = await fetch("/api/predictions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          matchId,
          predictedHome: d.home,
          predictedAway: d.away,
          predictedTotalGoals: d.line,
        }),
      });
      const json = await res.json();
      if (!res.ok) return toast.error(json.error);
      toast.success("Palpite salvo! Pontuação será apurada ao encerrar a rodada.");
      await load();
    } finally {
      setSavingId(null);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-emerald-400" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <div className="mb-1 inline-flex items-center gap-1.5 rounded-full border border-sky-500/35 bg-sky-500/12 px-2.5 py-0.5 text-[11px] font-bold text-sky-300">
          <Target className="h-3.5 w-3.5" />
          ORÁCULO • {roundName}
        </div>
        <h1 className="font-display text-2xl font-extrabold text-white sm:text-3xl">
          Modo Palpites
        </h1>
        <p className="text-xs text-slate-400">
          Crave placares, vencedores e total de gols. Placar exato: <strong className="text-emerald-300">+10 pts</strong> • Vencedor: <strong className="text-sky-300">+4 pts</strong> • Linha de gols: <strong className="text-amber-300">+3 pts</strong>
        </p>
      </div>

      <div className="flex items-center gap-2 rounded-2xl border border-sky-500/25 bg-sky-500/8 px-4 py-3 text-xs text-sky-100">
        <Info className="h-4 w-4 shrink-0 text-sky-400" />
        <span>
          <strong>Modo 100% recreativo:</strong> Utiliza apenas pontos de ranking e bônus simbólicos em moedas virtuais (F$) sem valor monetário real.
        </span>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:col-span-8">
          {matches.map((m) => {
            const dr = drafts[m.id] ?? { home: 1, away: 1, line: "under_2_5" };
            const locked = m.status !== "scheduled";
            const winnerText =
              dr.home > dr.away
                ? `Vitória ${m.homeClub.shortName}`
                : dr.away > dr.home
                ? `Vitória ${m.awayClub.shortName}`
                : "Empate";

            return (
              <div key={m.id} className="fp-card flex flex-col justify-between gap-4 p-4">
                <div className="flex items-center justify-between text-[11px] text-slate-400">
                  <span className="truncate">{m.stadium}</span>
                  <span className="font-mono">{formatDateTimeBr(m.kickoffAt)}</span>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <div className="flex flex-col items-center gap-1.5 flex-1">
                    <ClubBadge shortName={m.homeClub.shortName} primaryColor={m.homeClub.primaryColor} logoUrl={m.homeClub.logoUrl} size={40} />
                    <span className="text-xs font-bold text-white">{m.homeClub.name}</span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={locked}
                        onClick={() => updateScore(m.id, "home", -1)}
                        className="rounded-lg border border-slate-700 bg-slate-900 p-1 text-slate-300 hover:text-white disabled:opacity-40"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="w-7 text-center font-mono text-xl font-black text-white tabular-nums">
                        {dr.home}
                      </span>
                      <button
                        type="button"
                        disabled={locked}
                        onClick={() => updateScore(m.id, "home", 1)}
                        className="rounded-lg border border-slate-700 bg-slate-900 p-1 text-slate-300 hover:text-white disabled:opacity-40"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  <span className="font-mono text-sm font-black text-slate-500">×</span>

                  <div className="flex flex-col items-center gap-1.5 flex-1">
                    <ClubBadge shortName={m.awayClub.shortName} primaryColor={m.awayClub.primaryColor} logoUrl={m.awayClub.logoUrl} size={40} />
                    <span className="text-xs font-bold text-white">{m.awayClub.name}</span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={locked}
                        onClick={() => updateScore(m.id, "away", -1)}
                        className="rounded-lg border border-slate-700 bg-slate-900 p-1 text-slate-300 hover:text-white disabled:opacity-40"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="w-7 text-center font-mono text-xl font-black text-white tabular-nums">
                        {dr.away}
                      </span>
                      <button
                        type="button"
                        disabled={locked}
                        onClick={() => updateScore(m.id, "away", 1)}
                        className="rounded-lg border border-slate-700 bg-slate-900 p-1 text-slate-300 hover:text-white disabled:opacity-40"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="rounded-md bg-slate-900 px-2 py-1 font-semibold text-emerald-300 border border-slate-800">
                    {winnerText}
                  </span>
                  <div className="flex gap-1">
                    {(["under_2_5", "over_2_5"] as const).map((line) => (
                      <button
                        key={line}
                        type="button"
                        disabled={locked}
                        onClick={() =>
                          setDrafts((p) => ({ ...p, [m.id]: { ...dr, line } }))
                        }
                        className={`rounded-md border px-2 py-1 text-[10px] font-bold ${
                          dr.line === line
                            ? "border-amber-400 bg-amber-400/15 text-amber-200"
                            : "border-slate-800 text-slate-400"
                        }`}
                      >
                        {line === "over_2_5" ? "+2,5 gols" : "-2,5 gols"}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center justify-between border-t border-slate-800/80 pt-3">
                  {m.myPrediction ? (
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-400">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Salvo: {m.myPrediction.predictedHome}×{m.myPrediction.predictedAway}
                      {m.myPrediction.isScored ? ` (+${m.myPrediction.pointsEarned} pts)` : ""}
                    </span>
                  ) : (
                    <span className="text-[11px] text-slate-500">Sem palpite salvo</span>
                  )}
                  <button
                    type="button"
                    disabled={locked || savingId === m.id}
                    onClick={() => savePrediction(m.id)}
                    className="fp-btn-primary rounded-xl px-4 py-1.5 text-xs"
                  >
                    {locked ? "Encerrado" : m.myPrediction ? "Atualizar" : "Salvar Palpite"}
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Oracle Leaderboard */}
        <div className="fp-card h-fit p-5 xl:col-span-4">
          <div className="mb-3 flex items-center gap-2">
            <Trophy className="h-4 w-4 text-sky-400" />
            <h2 className="font-display text-base font-bold text-white">Ranking de Previsores</h2>
          </div>
          <div className="space-y-2">
            {leaderboard.map((u) => (
              <div
                key={u.id}
                className="flex items-center justify-between rounded-xl border border-slate-800/80 bg-slate-900/50 px-3 py-2.5 text-xs"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="w-5 font-mono font-black text-slate-400">#{u.rank}</span>
                  <UserCrestSvg config={u.crestConfig} size={30} />
                  <div className="min-w-0">
                    <p className="truncate font-bold text-white">{u.clubName}</p>
                    <p className="truncate text-[10px] text-slate-400">{u.name}</p>
                  </div>
                </div>
                <span className="font-mono text-sm font-extrabold text-sky-300 tabular-nums">
                  {u.predictionPoints} pts
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
