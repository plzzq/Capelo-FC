"use client";

import React, { useCallback, useEffect, useState } from "react";
import { GitBranch, Plus, KeyRound, Play, Trophy, Users, Coins, Loader2 } from "lucide-react";
import { UserCrestSvg } from "@/components/BrandMark";
import { useApp } from "@/components/AppProvider";
import { cn, formatCoins, formatPoints } from "@/lib/utils";
import type { CrestConfig, TournamentRules } from "@/db/schema";

interface TournamentUser {
  id: string;
  name: string;
  clubName: string;
  crestConfig: CrestConfig;
}

interface TournamentRow {
  id: number;
  name: string;
  format: "knockout" | "groups" | "league_season";
  inviteCode: string;
  status: string;
  rules: TournamentRules;
  isMember: boolean;
  isOwner: boolean;
  participants: Array<{
    id: number;
    userId: string;
    groupName: string;
    points: number;
    fantasyScoreTotal: number;
    wins: number;
    draws: number;
    losses: number;
    user?: TournamentUser;
  }>;
  fixtures: Array<{
    id: number;
    stage: string;
    roundNumber: number;
    homeScore: number;
    awayScore: number;
    status: string;
    homeUser: TournamentUser | null;
    awayUser: TournamentUser | null;
    winnerUser: TournamentUser | null;
  }>;
}

export default function TournamentsPage() {
  const { user, toast } = useApp();
  const [items, setItems] = useState<TournamentRow[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [joinCode, setJoinCode] = useState("");
  const [loading, setLoading] = useState(true);

  // Create fields
  const [name, setName] = useState("");
  const [format, setFormat] = useState<"knockout" | "groups" | "league_season">("knockout");
  const [maxTeams, setMaxTeams] = useState(8);
  const [tiebreaker, setTiebreaker] = useState<"total_points" | "round_high" | "patrimony">("total_points");
  const [virtualPrizeCoins, setVirtualPrizeCoins] = useState(15);
  const [description, setDescription] = useState("Copa eliminatória entre amigos com regulamento justo.");

  const load = useCallback(async () => {
    const res = await fetch("/api/tournaments", { cache: "no-store" });
    if (res.ok) {
      const d = await res.json();
      setItems(d.tournaments ?? []);
      setSelectedId((prev) => prev ?? d.tournaments?.[0]?.id ?? null);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load, user?.id]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return toast.info("Faça login para criar um torneio.");
    const res = await fetch("/api/tournaments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "create",
        name,
        format,
        maxTeams,
        tiebreaker,
        virtualPrizeCoins,
        description,
      }),
    });
    const d = await res.json();
    if (!res.ok) return toast.error(d.error);
    toast.success(`Torneio "${d.tournament.name}" criado! Código: ${d.tournament.inviteCode}`);
    setName("");
    setCreateOpen(false);
    setSelectedId(d.tournament.id);
    await load();
  };

  const handleJoin = async (opts: { inviteCode?: string; tournamentId?: number }) => {
    if (!user) return toast.info("Faça login para participar.");
    const res = await fetch("/api/tournaments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "join", ...opts }),
    });
    const d = await res.json();
    if (!res.ok) return toast.error(d.error);
    toast.success(d.message);
    setJoinCode("");
    await load();
  };

  const handleGenerate = async (tournamentId: number) => {
    const res = await fetch("/api/tournaments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "generate_bracket", tournamentId }),
    });
    const d = await res.json();
    if (!res.ok) return toast.error(d.error);
    toast.success(d.message);
    await load();
  };

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-emerald-400" />
      </div>
    );
  }

  const active = items.find((t) => t.id === selectedId) ?? items[0];
  const formatLabel = (f: string) =>
    f === "knockout" ? "Copa Eliminatória" : f === "groups" ? "Fase de Grupos" : "Temporada Corrida";
  const stages = active ? Array.from(new Set(active.fixtures.map((f) => f.stage))) : [];
  const groups = active ? Array.from(new Set(active.participants.map((p) => p.groupName))) : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-white sm:text-3xl">
            Torneios & Copas Personalizadas
          </h1>
          <p className="text-xs text-slate-400">
            Configure copas mata-mata, torneios com grupos ou campeonatos por temporada com regulamentos e chaves automáticas
          </p>
        </div>
        <button
          type="button"
          onClick={() => setCreateOpen((v) => !v)}
          className="fp-btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs"
        >
          <Plus className="h-4 w-4" />
          Criar Torneio
        </button>
      </div>

      {createOpen && (
        <form onSubmit={handleCreate} className="fp-card grid grid-cols-1 gap-4 p-5 sm:grid-cols-12">
          <div className="sm:col-span-4">
            <label className="mb-1 block text-xs font-semibold text-slate-300">Nome do Torneio</label>
            <input
              type="text"
              required
              minLength={3}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ex.: Libertadores da Galera"
              className="w-full rounded-xl border border-slate-700 bg-slate-950/70 px-3 py-2 text-xs text-white"
            />
          </div>
          <div className="sm:col-span-3">
            <label className="mb-1 block text-xs font-semibold text-slate-300">Formato</label>
            <select
              value={format}
              onChange={(e) => setFormat(e.target.value as typeof format)}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
            >
              <option value="knockout">Copa Eliminatória</option>
              <option value="groups">Torneio com Grupos</option>
              <option value="league_season">Campeonato por Temporada</option>
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-slate-300">Máx. Clubes</label>
            <select
              value={maxTeams}
              onChange={(e) => setMaxTeams(Number(e.target.value))}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
            >
              {[4, 8, 16, 32].map((n) => (
                <option key={n} value={n}>{n} clubes</option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-3">
            <label className="mb-1 block text-xs font-semibold text-slate-300">Desempate</label>
            <select
              value={tiebreaker}
              onChange={(e) => setTiebreaker(e.target.value as typeof tiebreaker)}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
            >
              <option value="total_points">Pontuação total</option>
              <option value="round_high">Maior rodada</option>
              <option value="patrimony">Maior patrimônio</option>
            </select>
          </div>
          <div className="sm:col-span-7">
            <label className="mb-1 block text-xs font-semibold text-slate-300">Regulamento</label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-950/70 px-3 py-2 text-xs text-white"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-slate-300">Prêmio Virtual</label>
            <input
              type="number"
              min={0}
              max={50}
              value={virtualPrizeCoins}
              onChange={(e) => setVirtualPrizeCoins(Number(e.target.value))}
              className="w-full rounded-xl border border-slate-700 bg-slate-950/70 px-3 py-2 font-mono text-xs text-amber-300"
            />
          </div>
          <div className="flex items-end sm:col-span-3">
            <button type="submit" className="fp-btn-primary w-full rounded-xl py-2 text-xs">
              Criar Torneio
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div className="space-y-3 xl:col-span-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleJoin({ inviteCode: joinCode });
            }}
            className="fp-card flex gap-2 p-3"
          >
            <div className="relative flex-1">
              <KeyRound className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <input
                type="text"
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                placeholder="Código (COPA2025)"
                className="w-full rounded-xl border border-slate-700 bg-slate-950/70 py-2 pr-2 pl-9 font-mono text-xs uppercase text-white"
              />
            </div>
            <button type="submit" className="fp-btn-primary rounded-xl px-4 py-2 text-xs">
              Entrar
            </button>
          </form>

          {items.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSelectedId(t.id)}
              className={cn(
                "fp-card w-full p-4 text-left transition",
                active?.id === t.id && "border-[#00e676]"
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1 rounded bg-violet-500/15 px-2 py-0.5 text-[10px] font-bold text-violet-300">
                  <GitBranch className="h-3 w-3" />
                  {formatLabel(t.format)}
                </span>
                <span className="font-mono text-[10px] text-emerald-300">{t.inviteCode}</span>
              </div>
              <p className="mt-2 font-display text-base font-extrabold text-white">{t.name}</p>
              <div className="mt-2 flex items-center justify-between text-[11px] text-slate-400">
                <span className="inline-flex items-center gap-1">
                  <Users className="h-3.5 w-3.5" />
                  {t.participants.length}/{t.rules.maxTeams} clubes
                </span>
                <span className="inline-flex items-center gap-1 font-mono text-amber-300">
                  <Coins className="h-3.5 w-3.5" />
                  {formatCoins(t.rules.virtualPrizeCoins)}
                </span>
              </div>
            </button>
          ))}
        </div>

        <div className="space-y-5 xl:col-span-8">
          {active && (
            <div className="fp-card space-y-5 p-5 sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="font-display text-xl font-extrabold text-white">{active.name}</h2>
                  <p className="mt-1 text-xs text-slate-400">{active.rules.description}</p>
                  <div className="mt-2 flex flex-wrap gap-2 text-[10px]">
                    <span className="rounded-full border border-slate-700 px-2.5 py-0.5 text-slate-300">
                      Desempate: {active.rules.tiebreaker}
                    </span>
                    <span className="rounded-full border border-slate-700 px-2.5 py-0.5 text-slate-300">
                      Capitão: {active.rules.captainMultiplier}x
                    </span>
                    <span className="rounded-full border border-amber-500/35 bg-amber-500/10 px-2.5 py-0.5 text-amber-200">
                      Prêmio simbólico: {formatCoins(active.rules.virtualPrizeCoins)} (virtual)
                    </span>
                  </div>
                </div>
                <div className="flex gap-2">
                  {!active.isMember && (
                    <button
                      type="button"
                      onClick={() => handleJoin({ tournamentId: active.id })}
                      className="fp-btn-primary rounded-xl px-4 py-2 text-xs"
                    >
                      Inscrever Meu Clube
                    </button>
                  )}
                  {active.isOwner && (
                    <button
                      type="button"
                      onClick={() => handleGenerate(active.id)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3.5 py-2 text-xs font-bold text-emerald-300 hover:bg-emerald-500/20"
                    >
                      <Play className="h-3.5 w-3.5" />
                      Gerar Chaves
                    </button>
                  )}
                </div>
              </div>

              {/* Group Tables */}
              {active.format === "groups" && (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  {groups.map((grp) => (
                    <div key={grp} className="rounded-2xl border border-slate-800 bg-slate-900/50 p-4">
                      <h3 className="mb-2.5 font-display text-sm font-bold text-emerald-300">{grp}</h3>
                      <table className="w-full text-xs tabular-nums">
                        <thead className="border-b border-slate-800 text-[10px] text-slate-400">
                          <tr>
                            <th className="py-1.5 text-left">Clube</th>
                            <th className="py-1.5 text-center">P</th>
                            <th className="py-1.5 text-center">V</th>
                            <th className="py-1.5 text-right">Pts Fantasy</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800/60">
                          {active.participants
                            .filter((p) => p.groupName === grp)
                            .map((p) => (
                              <tr key={p.id}>
                                <td className="py-2 font-semibold text-white">
                                  {p.user?.clubName}
                                </td>
                                <td className="py-2 text-center font-mono font-bold text-emerald-400">
                                  {p.points}
                                </td>
                                <td className="py-2 text-center font-mono text-slate-300">{p.wins}</td>
                                <td className="py-2 text-right font-mono text-slate-300">
                                  {formatPoints(p.fantasyScoreTotal)}
                                </td>
                              </tr>
                            ))}
                        </tbody>
                      </table>
                    </div>
                  ))}
                </div>
              )}

              {/* Bracket / Fixtures */}
              {stages.length > 0 ? (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                  {stages.map((st) => (
                    <div key={st} className="space-y-2.5">
                      <h3 className="flex items-center gap-1.5 text-xs font-bold tracking-wider text-amber-300 uppercase">
                        <Trophy className="h-3.5 w-3.5" />
                        {st}
                      </h3>
                      {active.fixtures
                        .filter((f) => f.stage === st)
                        .map((f) => (
                          <div
                            key={f.id}
                            className="rounded-xl border border-slate-800 bg-slate-900/70 p-3 text-xs space-y-1.5"
                          >
                            <p className="text-[10px] text-slate-500">Rodada {f.roundNumber}</p>
                            <div
                              className={`flex items-center justify-between rounded-lg px-2 py-1 ${
                                f.winnerUser && f.winnerUser.id === f.homeUser?.id
                                  ? "bg-emerald-500/15 text-emerald-200 font-bold"
                                  : "text-slate-200"
                              }`}
                            >
                              <span className="flex items-center gap-1.5 truncate">
                                <UserCrestSvg config={f.homeUser?.crestConfig} size={20} />
                                {f.homeUser?.clubName ?? "A definir"}
                              </span>
                              <span className="font-mono">{f.status === "finished" ? formatPoints(f.homeScore) : "-"}</span>
                            </div>
                            <div
                              className={`flex items-center justify-between rounded-lg px-2 py-1 ${
                                f.winnerUser && f.winnerUser.id === f.awayUser?.id
                                  ? "bg-emerald-500/15 text-emerald-200 font-bold"
                                  : "text-slate-200"
                              }`}
                            >
                              <span className="flex items-center gap-1.5 truncate">
                                <UserCrestSvg config={f.awayUser?.crestConfig} size={20} />
                                {f.awayUser?.clubName ?? "A definir"}
                              </span>
                              <span className="font-mono">{f.status === "finished" ? formatPoints(f.awayScore) : "-"}</span>
                            </div>
                          </div>
                        ))}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="rounded-xl border border-dashed border-slate-800 py-8 text-center text-xs text-slate-400">
                  Inscrições abertas! Convide clubes usando o código{" "}
                  <strong className="font-mono text-emerald-300">{active.inviteCode}</strong> e clique em &ldquo;Gerar Chaves&rdquo;.
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
