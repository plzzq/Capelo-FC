"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Trophy,
  Plus,
  KeyRound,
  Lock,
  Globe,
  Copy,
  Check,
  Users,
  Crown,
  Loader2,
  LogOut,
} from "lucide-react";
import { UserCrestSvg } from "@/components/BrandMark";
import { useApp } from "@/components/AppProvider";
import { cn, formatPoints } from "@/lib/utils";
import type { CrestConfig } from "@/db/schema";

interface LeagueRow {
  id: number;
  name: string;
  description: string;
  type: "public" | "private";
  inviteCode: string;
  badgeColor: string;
  isOfficial: boolean;
  memberCount: number;
  isMember: boolean;
}

interface RankRow {
  rank: number;
  id: string;
  name: string;
  clubName: string;
  crestConfig: CrestConfig;
  activeTitle: string;
  level: number;
  totalPoints: number;
  bestRound: number;
  avgPoints: number;
}

interface ChampionRow {
  id: number;
  leagueName: string;
  season: number;
  winnerName: string;
  winnerClub: string;
  totalPoints: number;
  badgeLabel: string;
}

export default function LeaguesPage() {
  const { user, toast } = useApp();
  const [scope, setScope] = useState<"overall" | "monthly" | "round" | "friends" | "league">("overall");
  const [month, setMonth] = useState("Maio");
  const [roundId, setRoundId] = useState<string>("");
  const [selectedLeagueId, setSelectedLeagueId] = useState<number | null>(null);

  const [leagues, setLeagues] = useState<LeagueRow[]>([]);
  const [ranking, setRanking] = useState<RankRow[]>([]);
  const [rounds, setRounds] = useState<Array<{ id: number; number: number; name: string; status: string }>>([]);
  const [months, setMonths] = useState<string[]>(["Abril", "Maio", "Junho"]);
  const [champions, setChampions] = useState<ChampionRow[]>([]);
  const [loading, setLoading] = useState(true);

  // Forms
  const [createOpen, setCreateOpen] = useState(false);
  const [leagueName, setLeagueName] = useState("");
  const [leagueDesc, setLeagueDesc] = useState("");
  const [leagueType, setLeagueType] = useState<"public" | "private">("private");
  const [badgeColor, setBadgeColor] = useState("#00e676");
  const [joinCode, setJoinCode] = useState("");
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const loadLeagues = useCallback(async () => {
    const qs = new URLSearchParams({ scope, month });
    if (roundId) qs.set("roundId", roundId);
    if (selectedLeagueId && scope === "league") qs.set("leagueId", String(selectedLeagueId));
    const res = await fetch(`/api/leagues?${qs.toString()}`, { cache: "no-store" });
    if (res.ok) {
      const d = await res.json();
      setLeagues(d.leagues ?? []);
      setRanking(d.ranking ?? []);
      setRounds(d.rounds ?? []);
      setMonths(d.months ?? ["Maio"]);
      if (!roundId && d.selectedRoundId) setRoundId(String(d.selectedRoundId));
      setChampions(d.champions ?? []);
    }
    setLoading(false);
  }, [scope, month, roundId, selectedLeagueId]);

  useEffect(() => {
    void loadLeagues();
  }, [loadLeagues]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return toast.info("Faça login para criar uma liga.");
    const res = await fetch("/api/leagues", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "create",
        name: leagueName,
        description: leagueDesc,
        type: leagueType,
        badgeColor,
      }),
    });
    const d = await res.json();
    if (!res.ok) return toast.error(d.error || "Erro ao criar liga.");
    toast.success(`Liga "${d.league.name}" criada! Código: ${d.league.inviteCode}`);
    setLeagueName("");
    setLeagueDesc("");
    setCreateOpen(false);
    setSelectedLeagueId(d.league.id);
    setScope("league");
    await loadLeagues();
  };

  const handleJoinCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return toast.info("Faça login para entrar em uma liga.");
    const res = await fetch("/api/leagues", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "join_code", inviteCode: joinCode }),
    });
    const d = await res.json();
    if (!res.ok) return toast.error(d.error || "Código inválido.");
    toast.success(d.message);
    setJoinCode("");
    setSelectedLeagueId(d.league.id);
    setScope("league");
    await loadLeagues();
  };

  const handleJoinPublic = async (leagueId: number) => {
    if (!user) return toast.info("Faça login para participar.");
    const res = await fetch("/api/leagues", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "join_public", leagueId }),
    });
    const d = await res.json();
    if (!res.ok) return toast.error(d.error);
    toast.success(d.message);
    await loadLeagues();
  };

  const handleLeave = async (leagueId: number) => {
    const res = await fetch("/api/leagues", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "leave", leagueId }),
    });
    const d = await res.json();
    if (res.ok) {
      toast.info(d.message);
      await loadLeagues();
    }
  };

  const copyCode = (code: string) => {
    navigator.clipboard?.writeText(code);
    setCopiedCode(code);
    toast.info(`Código ${code} copiado!`);
    setTimeout(() => setCopiedCode(null), 2000);
  };

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-emerald-400" />
      </div>
    );
  }

  const activeLeague = leagues.find((l) => l.id === selectedLeagueId);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-white sm:text-3xl">
            Ligas & Rankings
          </h1>
          <p className="text-xs text-slate-400">
            Crie ligas privadas por convite, participe de ligas públicas e acompanhe classificações geral, mensal, por rodada e entre amigos
          </p>
        </div>
        <button
          type="button"
          onClick={() => setCreateOpen((v) => !v)}
          className="fp-btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs"
        >
          <Plus className="h-4 w-4" />
          Nova Liga
        </button>
      </div>

      {/* Create League Inline Card */}
      {createOpen && (
        <form onSubmit={handleCreate} className="fp-card grid grid-cols-1 gap-4 p-5 sm:grid-cols-12">
          <div className="sm:col-span-4">
            <label className="mb-1 block text-xs font-semibold text-slate-300">Nome da Liga</label>
            <input
              type="text"
              required
              minLength={3}
              value={leagueName}
              onChange={(e) => setLeagueName(e.target.value)}
              placeholder="Ex.: Liga do Escritório"
              className="w-full rounded-xl border border-slate-700 bg-slate-950/70 px-3 py-2 text-xs text-white focus:border-[#00e676] focus:outline-none"
            />
          </div>
          <div className="sm:col-span-4">
            <label className="mb-1 block text-xs font-semibold text-slate-300">Descrição</label>
            <input
              type="text"
              value={leagueDesc}
              onChange={(e) => setLeagueDesc(e.target.value)}
              placeholder="Regras rápidas da resenha"
              className="w-full rounded-xl border border-slate-700 bg-slate-950/70 px-3 py-2 text-xs text-white focus:border-[#00e676] focus:outline-none"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-slate-300">Privacidade</label>
            <select
              value={leagueType}
              onChange={(e) => setLeagueType(e.target.value as "public" | "private")}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
            >
              <option value="private">Privada (Convite)</option>
              <option value="public">Pública</option>
            </select>
          </div>
          <div className="flex items-end gap-2 sm:col-span-2">
            <input
              type="color"
              value={badgeColor}
              onChange={(e) => setBadgeColor(e.target.value)}
              className="h-9 w-11 cursor-pointer rounded-lg border border-slate-700 bg-transparent"
              title="Cor da liga"
            />
            <button type="submit" className="fp-btn-primary flex-1 rounded-xl py-2 text-xs">
              Criar
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Left: Leagues Directory & Invite Join */}
        <div className="space-y-4 xl:col-span-4">
          <form onSubmit={handleJoinCode} className="fp-card flex gap-2 p-3.5">
            <div className="relative flex-1">
              <KeyRound className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <input
                type="text"
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                placeholder="Código (ex.: ESMER25)"
                className="w-full rounded-xl border border-slate-700 bg-slate-950/70 py-2 pr-3 pl-9 font-mono text-xs uppercase text-white focus:border-[#00e676] focus:outline-none"
              />
            </div>
            <button type="submit" className="fp-btn-primary rounded-xl px-4 py-2 text-xs">
              Entrar
            </button>
          </form>

          <div className="space-y-2.5">
            {leagues.map((l) => (
              <div
                key={l.id}
                className={cn(
                  "fp-card p-4 transition",
                  scope === "league" && selectedLeagueId === l.id && "border-[#00e676]"
                )}
              >
                <div className="flex items-start justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedLeagueId(l.id);
                      setScope("league");
                    }}
                    className="flex min-w-0 items-center gap-3 text-left"
                  >
                    <span
                      style={{ backgroundColor: `${l.badgeColor}25`, borderColor: `${l.badgeColor}70`, color: l.badgeColor }}
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border"
                    >
                      <Trophy className="h-5 w-5" />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate font-display text-sm font-extrabold text-white">
                        {l.name}
                      </p>
                      <div className="flex items-center gap-2 text-[10px] text-slate-400">
                        <span className="inline-flex items-center gap-0.5">
                          {l.type === "private" ? <Lock className="h-3 w-3" /> : <Globe className="h-3 w-3" />}
                          {l.type === "private" ? "Privada" : "Pública"}
                        </span>
                        <span className="inline-flex items-center gap-0.5">
                          <Users className="h-3 w-3" />
                          {l.memberCount}
                        </span>
                      </div>
                    </div>
                  </button>
                  {l.isMember ? (
                    !l.isOfficial && (
                      <button
                        type="button"
                        onClick={() => handleLeave(l.id)}
                        title="Sair da liga"
                        className="rounded-lg p-1.5 text-slate-500 hover:bg-red-500/10 hover:text-red-300"
                      >
                        <LogOut className="h-3.5 w-3.5" />
                      </button>
                    )
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleJoinPublic(l.id)}
                      className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-bold text-emerald-300 hover:bg-emerald-500/20"
                    >
                      Participar
                    </button>
                  )}
                </div>
                {l.description && (
                  <p className="mt-2 text-xs text-slate-400">{l.description}</p>
                )}
                <div className="mt-3 flex items-center justify-between border-t border-slate-800/80 pt-2.5 text-[11px]">
                  <span className="font-mono text-slate-300">
                    Código: <strong className="text-emerald-300">{l.inviteCode}</strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => copyCode(l.inviteCode)}
                    className="inline-flex items-center gap-1 text-slate-400 hover:text-white"
                  >
                    {copiedCode === l.inviteCode ? (
                      <Check className="h-3.5 w-3.5 text-emerald-400" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                    Copiar
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Champions History */}
          <div className="fp-card p-5">
            <div className="mb-3 flex items-center gap-2">
              <Crown className="h-4 w-4 text-amber-400" />
              <h3 className="font-display text-base font-bold text-white">Histórico de Campeões</h3>
              <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[9px] text-amber-300">DEMO</span>
            </div>
            <div className="space-y-2.5">
              {champions.map((c) => (
                <div key={c.id} className="rounded-xl border border-amber-500/20 bg-amber-500/5 p-3 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-amber-300">{c.season} • {c.leagueName}</span>
                    <span className="font-mono font-bold text-white">{formatPoints(c.totalPoints)}</span>
                  </div>
                  <p className="mt-0.5 text-slate-200">
                    {c.winnerClub} <span className="text-slate-400">({c.winnerName})</span>
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right: Multi-Scope Ranking Leaderboard */}
        <div className="fp-card p-5 xl:col-span-8">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5">
              {[
                { id: "overall", label: "Geral" },
                { id: "monthly", label: "Mensal" },
                { id: "round", label: "Por Rodada" },
                { id: "friends", label: "Entre Amigos" },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setScope(t.id as typeof scope)}
                  className={cn(
                    "rounded-xl border px-3.5 py-1.5 text-xs font-bold transition",
                    scope === t.id
                      ? "border-[#00e676] bg-[#00e676] text-slate-950"
                      : "border-slate-800 bg-slate-900 text-slate-300 hover:border-slate-600"
                  )}
                >
                  {t.label}
                </button>
              ))}
              {scope === "league" && activeLeague && (
                <span className="inline-flex items-center gap-1 rounded-xl border border-emerald-400 bg-emerald-500/15 px-3 py-1.5 text-xs font-bold text-emerald-200">
                  <Trophy className="h-3.5 w-3.5" />
                  {activeLeague.name}
                </span>
              )}
            </div>

            {scope === "monthly" && (
              <select
                value={month}
                onChange={(e) => setMonth(e.target.value)}
                className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-white"
              >
                {months.map((m) => (
                  <option key={m} value={m}>
                    {m} 2025
                  </option>
                ))}
              </select>
            )}
            {scope === "round" && (
              <select
                value={roundId}
                onChange={(e) => setRoundId(e.target.value)}
                className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-white"
              >
                {rounds.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name} ({r.status})
                  </option>
                ))}
              </select>
            )}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-800 text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                <tr>
                  <th className="px-3 py-3">Pos.</th>
                  <th className="px-3 py-3">Clube / Técnico</th>
                  <th className="px-3 py-3">Título</th>
                  <th className="px-3 py-3 text-right">Melhor</th>
                  <th className="px-3 py-3 text-right">Média</th>
                  <th className="px-3 py-3 text-right">Pontos</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {ranking.map((r) => (
                  <tr
                    key={r.id}
                    className={cn(
                      "transition hover:bg-slate-800/30",
                      user?.id === r.id && "bg-emerald-500/10"
                    )}
                  >
                    <td className="px-3 py-3">
                      <span
                        className={cn(
                          "inline-flex h-7 w-7 items-center justify-center rounded-full font-mono text-xs font-black",
                          r.rank === 1
                            ? "bg-amber-400 text-slate-950"
                            : r.rank === 2
                            ? "bg-slate-300 text-slate-950"
                            : r.rank === 3
                            ? "bg-amber-700 text-white"
                            : "bg-slate-800 text-slate-400"
                        )}
                      >
                        {r.rank}
                      </span>
                    </td>
                    <td className="px-3 py-3">
                      <div className="flex items-center gap-2.5">
                        <UserCrestSvg config={r.crestConfig} size={34} />
                        <div>
                          <p className="font-bold text-white">{r.clubName}</p>
                          <p className="text-[11px] text-slate-400">{r.name} • Nv. {r.level}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-3 text-slate-300">{r.activeTitle}</td>
                    <td className="px-3 py-3 text-right font-mono text-slate-300 tabular-nums">
                      {formatPoints(r.bestRound)}
                    </td>
                    <td className="px-3 py-3 text-right font-mono text-sky-300 tabular-nums">
                      {formatPoints(r.avgPoints)}
                    </td>
                    <td className="px-3 py-3 text-right font-mono text-base font-extrabold text-emerald-400 tabular-nums">
                      {formatPoints(r.totalPoints)}
                    </td>
                  </tr>
                ))}
                {ranking.length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-slate-400">
                      Nenhum técnico encontrado neste filtro. Siga amigos na Rede Social para montar seu ranking entre amigos!
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
