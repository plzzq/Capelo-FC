"use client";

import React, { useEffect, useState } from "react";
import { Crown, Trophy, Flame, Loader2, Award } from "lucide-react";
import { UserCrestSvg } from "@/components/BrandMark";
import { formatPoints } from "@/lib/utils";
import type { CrestConfig } from "@/db/schema";

interface HallData {
  seasonChampions: Array<{
    id: number;
    leagueName: string;
    season: number;
    winnerName: string;
    winnerClub: string;
    totalPoints: number;
    badgeLabel: string;
  }>;
  records: Array<{
    id: number;
    leagueName: string;
    season: number;
    winnerName: string;
    winnerClub: string;
    totalPoints: number;
    badgeLabel: string;
  }>;
  highestRounds: Array<{
    rank: number;
    roundNumber: number;
    formation: string;
    totalPoints: number;
    user?: { name: string; clubName: string; crestConfig: CrestConfig };
  }>;
  managerProfiles: Array<{
    id: string;
    name: string;
    clubName: string;
    crestConfig: CrestConfig;
    activeTitle: string;
    activeFrame: string;
    level: number;
    x1Wins: number;
    x1Losses: number;
    predictionPoints: number;
    totalPoints: number;
    bestRound: number;
    avgRound: number;
    titlesCount: number;
  }>;
}

export default function HallOfFamePage() {
  const [data, setData] = useState<HallData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/hall-of-fame", { cache: "no-store" })
      .then((r) => r.json())
      .then(setData)
      .finally(() => setLoading(false));
  }, []);

  if (loading || !data) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-emerald-400" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Golden Trophy Hero */}
      <section className="relative flex flex-col items-center justify-between gap-6 overflow-hidden rounded-3xl border border-amber-400/35 bg-gradient-to-r from-[#171206] via-[#101822] to-[#081a12] p-6 sm:flex-row sm:p-8">
        <div className="space-y-2 max-w-xl">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/40 bg-amber-400/15 px-3 py-0.5 text-[11px] font-bold text-amber-300">
            <Crown className="h-3.5 w-3.5" />
            GALERIA DOS IMORTAIS • DADOS DEMO
          </span>
          <h1 className="font-display text-3xl font-extrabold text-white sm:text-4xl">
            Hall da Fama Capelo FC
          </h1>
          <p className="text-sm leading-relaxed text-slate-300">
            Celebrando os campeões de cada temporada, maiores pontuações individuais, recordistas do
            Modo X1 e os grandes oráculos dos palpites.
          </p>
        </div>
        <div className="h-40 w-40 shrink-0 overflow-hidden rounded-2xl border border-amber-400/35 bg-black/50 shadow-[0_0_40px_rgba(251,191,36,0.2)]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/images/trophy-hall.png"
            alt="Troféu oficial Capelo FC"
            className="h-full w-full object-cover"
          />
        </div>
      </section>

      {/* Season Champions */}
      <section className="space-y-3">
        <h2 className="flex items-center gap-2 font-display text-lg font-bold text-white">
          <Trophy className="h-5 w-5 text-amber-400" />
          Campeões por Temporada & Liga
        </h2>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {data.seasonChampions.map((c) => (
            <div
              key={c.id}
              className="rounded-2xl border border-amber-400/30 bg-gradient-to-b from-amber-950/35 to-[#101722] p-5 space-y-2"
            >
              <div className="flex items-center justify-between text-xs">
                <span className="rounded-full bg-amber-400/20 px-2.5 py-0.5 font-mono font-bold text-amber-300">
                  {c.season}
                </span>
                <span className="text-[10px] font-bold text-emerald-300">{c.badgeLabel}</span>
              </div>
              <p className="font-display text-xl font-extrabold text-white">{c.winnerClub}</p>
              <p className="text-xs text-slate-400">{c.winnerName} • {c.leagueName}</p>
              <p className="pt-1 font-mono text-2xl font-black text-amber-300 tabular-nums">
                {formatPoints(c.totalPoints)} <span className="text-xs font-normal text-slate-400">pts</span>
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Records + Highest Single Rounds */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="fp-card space-y-3 p-5">
          <h2 className="flex items-center gap-2 font-display text-base font-bold text-white">
            <Award className="h-4 w-4 text-emerald-400" />
            Recordes Individuais
          </h2>
          {data.records.map((r) => (
            <div key={r.id} className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-900/55 p-3.5">
              <div>
                <p className="text-[11px] font-bold text-amber-300">{r.leagueName}</p>
                <p className="font-display text-base font-extrabold text-white">{r.winnerClub}</p>
                <p className="text-xs text-slate-400">{r.winnerName} ({r.season})</p>
              </div>
              <span className="rounded-xl border border-emerald-500/35 bg-emerald-500/12 px-3 py-1.5 font-mono text-sm font-black text-emerald-300">
                {r.badgeLabel}
              </span>
            </div>
          ))}
        </div>

        <div className="fp-card space-y-3 p-5">
          <h2 className="flex items-center gap-2 font-display text-base font-bold text-white">
            <Flame className="h-4 w-4 text-orange-400" />
            Maiores Mitadas da Temporada Atual
          </h2>
          {data.highestRounds.map((hr) => (
            <div key={`${hr.rank}-${hr.roundNumber}`} className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-900/55 px-3.5 py-2.5 text-xs">
              <div className="flex items-center gap-2.5">
                <span className="w-5 font-mono font-black text-slate-400">#{hr.rank}</span>
                <UserCrestSvg config={hr.user?.crestConfig} size={30} />
                <div>
                  <p className="font-bold text-white">{hr.user?.clubName}</p>
                  <p className="text-[10px] text-slate-400">
                    Rodada {hr.roundNumber} • {hr.formation}
                  </p>
                </div>
              </div>
              <span className="font-mono text-base font-extrabold text-emerald-400 tabular-nums">
                {formatPoints(hr.totalPoints)}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Manager Statistical Profiles */}
      <div className="fp-card overflow-hidden p-5">
        <h2 className="mb-3 font-display text-base font-bold text-white">
          Perfil Estatístico dos Técnicos
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-xs tabular-nums">
            <thead className="border-b border-slate-800 text-[10px] text-slate-400 uppercase">
              <tr>
                <th className="py-2.5">Clube</th>
                <th className="py-2.5 text-center">Títulos/Rec.</th>
                <th className="py-2.5 text-right">Total</th>
                <th className="py-2.5 text-right">Média/Rod.</th>
                <th className="py-2.5 text-right">Melhor</th>
                <th className="py-2.5 text-center">X1</th>
                <th className="py-2.5 text-right">Palpites</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {data.managerProfiles.map((m) => (
                <tr key={m.id}>
                  <td className="py-3">
                    <div className="flex items-center gap-2.5">
                      <UserCrestSvg config={m.crestConfig} size={32} frame={m.activeFrame} />
                      <div>
                        <p className="font-bold text-white">{m.clubName}</p>
                        <p className="text-[10px] text-slate-400">{m.name} • {m.activeTitle}</p>
                      </div>
                    </div>
                  </td>
                  <td className="py-3 text-center font-mono font-bold text-amber-300">
                    {m.titlesCount}
                  </td>
                  <td className="py-3 text-right font-mono font-bold text-emerald-400">
                    {formatPoints(m.totalPoints)}
                  </td>
                  <td className="py-3 text-right font-mono text-slate-200">
                    {formatPoints(m.avgRound)}
                  </td>
                  <td className="py-3 text-right font-mono text-sky-300">
                    {formatPoints(m.bestRound)}
                  </td>
                  <td className="py-3 text-center font-mono text-orange-300">
                    {m.x1Wins}V-{m.x1Losses}D
                  </td>
                  <td className="py-3 text-right font-mono text-white">{m.predictionPoints}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
