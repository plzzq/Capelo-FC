"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Calendar, Clock, CheckCircle2, Radio, Shield, Loader2, BookOpen, ArrowDown, ArrowUp } from "lucide-react";
import { ClubBadge } from "@/components/BrandMark";
import { SCORING_RULES_TABLE } from "@/lib/scoring";
import { cn, formatDateTimeBr, formatPoints } from "@/lib/utils";

interface RoundItem {
  id: number;
  number: number;
  name: string;
  monthLabel: string;
  status: string;
  marketClosesAt: string;
  autoCloseEnabled: boolean;
  matches: Array<{
    id: number;
    homeScore: number;
    awayScore: number;
    kickoffAt: string;
    stadium: string;
    status: string;
    minute: number;
    lineupConfirmed: boolean;
    homeClub: { name: string; shortName: string; primaryColor: string; secondaryColor: string; logoUrl?: string | null };
    awayClub: { name: string; shortName: string; primaryColor: string; secondaryColor: string; logoUrl?: string | null };
  }>;
}

interface ClubStanding {
  id: number;
  name: string;
  shortName: string;
  primaryColor: string;
  secondaryColor: string;
  logoUrl?: string | null;
  wins: number;
  draws: number;
  losses: number;
  goalsFor: number;
  goalsAgainst: number;
  leagueId?: number | null;
}

export default function RoundsPage() {
  const [rounds, setRounds] = useState<RoundItem[]>([]);
  const [serieAClubs, setSerieAClubs] = useState<ClubStanding[]>([]);
  const [serieBClubs, setSerieBClubs] = useState<ClubStanding[]>([]);
  const [leagueTab, setLeagueTab] = useState<"A" | "B">("A");
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      fetch("/api/rounds", { cache: "no-store" }).then((r) => r.json()),
      fetch("/api/rounds?league=72", { cache: "no-store" }).then((r) => r.json()),
    ]).then(([dataA, dataB]) => {
      setRounds(dataA.rounds ?? []);
      setSerieAClubs(dataA.clubs ?? []);
      setSerieBClubs(dataB.clubs ?? []);
      setSelectedId(dataA.activeRoundId ?? dataA.rounds?.[0]?.id ?? null);
    }).finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-emerald-400" />
      </div>
    );
  }

  const clubs = leagueTab === "A" ? serieAClubs : serieBClubs;
  const current = rounds.find((r) => r.id === selectedId) ?? rounds[0];

  const statusBadge = (st: string) => {
    if (st === "live") return { label: "Ao Vivo", cls: "bg-red-500/20 text-red-300 border-red-500/40" };
    if (st === "open") return { label: "Mercado Aberto", cls: "bg-emerald-500/15 text-emerald-300 border-emerald-500/40" };
    if (st === "closed") return { label: "Mercado Fechado", cls: "bg-amber-500/15 text-amber-300 border-amber-500/40" };
    return { label: "Finalizada", cls: "bg-slate-800 text-slate-300 border-slate-700" };
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-white sm:text-3xl">
            Calendário de Rodadas & Pontuação
          </h1>
          <p className="text-xs text-slate-400">
            O mercado fecha automaticamente no horário limite da rodada
          </p>
        </div>
        <div className="flex gap-2">
          <Link
            href="/ao-vivo"
            className="inline-flex items-center gap-1.5 rounded-xl border border-red-500/35 bg-red-500/10 px-4 py-2 text-xs font-bold text-red-200 hover:bg-red-500/20"
          >
            <Radio className="h-3.5 w-3.5" />
            Central Ao Vivo
          </Link>
          <Link
            href="/escalacao"
            className="fp-btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs"
          >
            <Shield className="h-3.5 w-3.5" />
            Escalar Time
          </Link>
        </div>
      </div>

      {/* Round Strip */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        {rounds.map((r) => {
          const b = statusBadge(r.status);
          return (
            <button
              key={r.id}
              type="button"
              onClick={() => setSelectedId(r.id)}
              className={cn(
                "flex shrink-0 flex-col items-start gap-1 rounded-2xl border px-4 py-3 text-left transition min-w-[140px]",
                current?.id === r.id
                  ? "border-[#00e676] bg-emerald-500/12"
                  : "border-slate-800 bg-slate-900/60 hover:border-slate-700"
              )}
            >
              <span className="font-display text-sm font-extrabold text-white">{r.name}</span>
              <span className={`rounded-md border px-2 py-0.5 text-[10px] font-bold ${b.cls}`}>
                {b.label}
              </span>
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Matches List */}
        <div className="space-y-4 xl:col-span-7">
          {current && (
            <div className="fp-card flex flex-wrap items-center justify-between gap-3 p-4">
              <div className="flex items-center gap-2.5">
                <Calendar className="h-5 w-5 text-emerald-400" />
                <div>
                  <h2 className="font-display text-lg font-bold text-white">
                    {current.name} • {current.monthLabel} 2025
                  </h2>
                  <p className="flex items-center gap-1 text-xs text-slate-400">
                    <Clock className="h-3.5 w-3.5" />
                    Fechamento do mercado: {formatDateTimeBr(current.marketClosesAt)}
                    {current.autoCloseEnabled ? " (automático)" : " (manual)"}
                  </p>
                </div>
              </div>
              <span
                className={`rounded-full border px-3 py-1 text-xs font-bold ${statusBadge(current.status).cls}`}
              >
                {statusBadge(current.status).label}
              </span>
            </div>
          )}

          {current?.matches.length ? (
            <div className="space-y-3">
              {current.matches.map((m) => (
                <div key={m.id} className="fp-card p-4">
                  <div className="mb-2.5 flex items-center justify-between text-[11px] text-slate-400">
                    <span>{m.stadium}</span>
                    <span className="font-mono">
                      {m.status === "live"
                        ? `AO VIVO • ${m.minute}'`
                        : m.status === "finished"
                        ? "ENCERRADO"
                        : formatDateTimeBr(m.kickoffAt)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex flex-1 items-center gap-2.5">
                      <ClubBadge
                        shortName={m.homeClub.shortName}
                        primaryColor={m.homeClub.primaryColor}
                        secondaryColor={m.homeClub.secondaryColor}
                        logoUrl={m.homeClub.logoUrl}
                        size={36}
                      />
                      <span className="font-display text-sm font-bold text-white sm:text-base">
                        {m.homeClub.name}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 rounded-xl border border-slate-800 bg-slate-950 px-4 py-2 font-mono text-base font-black tabular-nums">
                      {m.status === "scheduled" ? (
                        <span className="text-slate-500">vs</span>
                      ) : (
                        <>
                          <span className="text-white">{m.homeScore}</span>
                          <span className="text-slate-600">-</span>
                          <span className="text-white">{m.awayScore}</span>
                        </>
                      )}
                    </div>
                    <div className="flex flex-1 items-center justify-end gap-2.5">
                      <span className="text-right font-display text-sm font-bold text-white sm:text-base">
                        {m.awayClub.name}
                      </span>
                      <ClubBadge
                        shortName={m.awayClub.shortName}
                        primaryColor={m.awayClub.primaryColor}
                        secondaryColor={m.awayClub.secondaryColor}
                        logoUrl={m.awayClub.logoUrl}
                        size={36}
                      />
                    </div>
                  </div>
                  <div className="mt-3 flex items-center justify-between border-t border-slate-800/80 pt-2 text-[11px]">
                    <span className="inline-flex items-center gap-1 text-slate-400">
                      <CheckCircle2
                        className={`h-3.5 w-3.5 ${
                          m.lineupConfirmed ? "text-emerald-400" : "text-slate-600"
                        }`}
                      />
                      {m.lineupConfirmed ? "Escalações confirmadas" : "Aguardando escalação"}
                    </span>
                    <span className="text-[10px] text-slate-500">Dados oficiais</span>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="fp-card p-8 text-center text-sm text-slate-400">
              Esta rodada foi consolidada no histórico de pontuação geral da temporada.
            </div>
          )}
        </div>

        {/* Side Column: Standings Table + Official Scoring Weights */}
        <div className="space-y-6 xl:col-span-5">
          <div className="fp-card p-5">
            <div className="mb-3 flex items-center gap-2">
              <BookOpen className="h-4 w-4 text-emerald-400" />
              <h3 className="font-display text-base font-bold text-white">
                Sistema Oficial de Pontuação
              </h3>
            </div>
            <div className="divide-y divide-slate-800/80 text-xs">
              {SCORING_RULES_TABLE.map((r) => (
                <div key={r.code} className="flex items-center justify-between py-2">
                  <div className="flex items-center gap-2.5">
                    <span
                      className={`inline-flex h-6 w-8 items-center justify-center rounded-md font-mono text-[10px] font-black ${
                        r.points > 0
                          ? "bg-emerald-500/15 text-emerald-300"
                          : "bg-rose-500/15 text-rose-300"
                      }`}
                    >
                      {r.code}
                    </span>
                    <div>
                      <p className="font-semibold text-white">{r.label}</p>
                      <p className="text-[10px] text-slate-500">{r.note}</p>
                    </div>
                  </div>
                  <span
                    className={`font-mono text-sm font-extrabold tabular-nums ${
                      r.points > 0 ? "text-emerald-400" : "text-rose-400"
                    }`}
                  >
                    {formatPoints(r.points, true)}
                  </span>
                </div>
              ))}
            </div>
            <div className="mt-3 rounded-xl border border-slate-800 bg-slate-900/60 p-3 text-[11px] leading-relaxed text-slate-300">
              <strong className="text-emerald-300">Algoritmo de Valorização:</strong> A cada rodada
              finalizada, o novo preço é calculado pela diferença entre a pontuação alcançada e a
              expectativa baseada no preço atual (<code className="text-amber-300">preço × 0,45</code>)
              ponderada pelo momento recente e número de jogos.
            </div>
          </div>

          <div className="fp-card p-5">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-white">
                Classificação dos Clubes
              </h3>
              <div className="flex gap-1">
                <button
                  type="button"
                  onClick={() => setLeagueTab("A")}
                  className={cn(
                    "rounded-lg px-3 py-1 text-xs font-bold transition",
                    leagueTab === "A"
                      ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
                      : "text-slate-400 hover:text-slate-200 border border-slate-700 bg-slate-800/50"
                  )}
                >
                  Série A
                </button>
                <button
                  type="button"
                  onClick={() => setLeagueTab("B")}
                  className={cn(
                    "rounded-lg px-3 py-1 text-xs font-bold transition",
                    leagueTab === "B"
                      ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
                      : "text-slate-400 hover:text-slate-200 border border-slate-700 bg-slate-800/50"
                  )}
                >
                  Série B
                </button>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs tabular-nums">
                <thead className="border-b border-slate-800 text-[10px] text-slate-400 uppercase">
                  <tr>
                    <th className="py-2 text-left">#</th>
                    <th className="py-2 text-left">Clube</th>
                    <th className="py-2 text-center">P</th>
                    <th className="py-2 text-center">V</th>
                    <th className="py-2 text-center">SG</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {clubs.map((c, idx) => {
                    const isRelegated = leagueTab === "A" && idx >= 16 && idx <= 19;
                    const isPromoted = leagueTab === "B" && idx >= 0 && idx <= 3;
                    return (
                      <tr
                        key={c.id}
                        className={cn(
                          isRelegated && "bg-red-500/10 border-l-2 border-red-500",
                          isPromoted && "bg-green-500/10 border-l-2 border-green-500"
                        )}
                      >
                        <td className="py-2 font-mono text-slate-500">
                          <span className="inline-flex items-center gap-0.5">
                            {idx + 1}
                            {isRelegated && <ArrowDown className="h-3 w-3 text-red-400" />}
                            {isPromoted && <ArrowUp className="h-3 w-3 text-green-400" />}
                          </span>
                        </td>
                        <td className="py-2">
                          <div className="flex items-center gap-2">
                            <ClubBadge shortName={c.shortName} primaryColor={c.primaryColor} logoUrl={c.logoUrl} size={22} />
                            <span className="font-semibold text-white">{c.name}</span>
                          </div>
                        </td>
                        <td className="py-2 text-center font-mono font-bold text-emerald-400">
                          {c.wins * 3 + c.draws}
                        </td>
                        <td className="py-2 text-center font-mono text-slate-300">{c.wins}</td>
                        <td className="py-2 text-center font-mono text-slate-300">
                          {c.goalsFor - c.goalsAgainst}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
