"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Radio,
  RefreshCw,
  Play,
  Zap,
  Flag,
  Unlock,
  Bell,
  Trophy,
  Crown,
  Loader2,
  Shield,
} from "lucide-react";
import { ClubBadge, UserCrestSvg } from "@/components/BrandMark";
import { PlayerAvatar } from "@/components/PlayerAvatar";
import { useApp } from "@/components/AppProvider";
import { formatPoints, type PlayerPosition } from "@/lib/utils";
import type { CrestConfig } from "@/db/schema";

interface LiveData {
  round: {
    id: number;
    number: number;
    name: string;
    status: string;
  };
  rounds: Array<{ id: number; number: number; name: string; status: string }>;
  matches: Array<{
    id: number;
    homeScore: number;
    awayScore: number;
    status: string;
    minute: number;
    homeClub: { name: string; shortName: string; primaryColor: string; secondaryColor: string; logoUrl?: string | null };
    awayClub: { name: string; shortName: string; primaryColor: string; secondaryColor: string; logoUrl?: string | null };
  }>;
  events: Array<{
    id: number;
    eventType: string;
    minute: number;
    description: string;
    pointsDelta: number;
    clubShort: string;
    clubColor: string;
    playerNickname: string | null;
  }>;
  topPlayers: Array<{
    id: number;
    nickname: string;
    position: PlayerPosition;
    photoUrl: string | null;
    points: number;
    club: { shortName: string; primaryColor: string };
    stats: {
      goals: number;
      assists: number;
      tackles: number;
      saves: number;
      penaltiesSaved: number;
      yellowCards: number;
      redCards: number;
    };
  }>;
  liveRanking: Array<{
    rank: number;
    userId: string;
    name: string;
    clubName: string;
    crestConfig?: CrestConfig;
    formation: string;
    coachBonusPoints: number;
    totalPoints: number;
  }>;
  myLiveLineup: {
    formation: string;
    coachBonusPoints: number;
    totalPoints: number;
    players: Array<{
      slotKey: string;
      isCaptain: boolean;
      points: number;
      player: { id: number; nickname: string; position: PlayerPosition; photoUrl: string | null };
      club: { shortName: string; primaryColor: string };
      stats: {
        goals: number;
        assists: number;
        tackles: number;
        saves: number;
        yellowCards: number;
        fouls: number;
      } | null;
    }>;
  } | null;
  isAdmin: boolean;
}

export default function LivePage() {
  const { user, refreshSession, toast } = useApp();
  const [data, setData] = useState<LiveData | null>(null);
  const [roundId, setRoundId] = useState<number | null>(null);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [loading, setLoading] = useState(true);
  const [busyAction, setBusyAction] = useState<string | null>(null);

  const fetchLive = useCallback(async (rid?: number | null) => {
    const query = rid ? `?roundId=${rid}` : "";
    const res = await fetch(`/api/live${query}`, { cache: "no-store" });
    if (res.ok) {
      const json = await res.json();
      setData(json);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void fetchLive(roundId);
  }, [fetchLive, roundId]);

  useEffect(() => {
    if (!autoRefresh) return;
    const id = setInterval(() => void fetchLive(roundId), 10_000);
    return () => clearInterval(id);
  }, [autoRefresh, fetchLive, roundId]);

  const runAdminAction = async (action: "start_live" | "simulate_event" | "reopen_market" | "finalize") => {
    if (!data) return;
    setBusyAction(action);
    try {
      const res = await fetch("/api/live", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, roundId: data.round.id }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || "Erro ao executar ação.");
        return;
      }
      toast.success(json.message);
      await fetchLive(data.round.id);
      await refreshSession();
    } finally {
      setBusyAction(null);
    }
  };

  if (loading || !data) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-emerald-400" />
      </div>
    );
  }

  const isLive = data.round.status === "live";

  const eventTone = (type: string) => {
    if (type === "goal") return "border-emerald-500/45 bg-emerald-500/12 text-emerald-200";
    if (type === "assist" || type === "penalty_saved") return "border-sky-500/40 bg-sky-500/10 text-sky-200";
    if (type === "yellow_card" || type === "red_card") return "border-rose-500/40 bg-rose-500/10 text-rose-200";
    return "border-slate-800 bg-slate-900/60 text-slate-200";
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="mb-1 flex items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
                isLive
                  ? "border-red-500/45 bg-red-500/15 text-red-300"
                  : "border-slate-700 bg-slate-900 text-slate-300"
              }`}
            >
              <Radio className={`h-3.5 w-3.5 ${isLive ? "text-red-500 animate-live-dot" : ""}`} />
              {isLive ? "AO VIVO" : data.round.status.toUpperCase()}
            </span>
          </div>
          <h1 className="font-display text-2xl font-extrabold text-white sm:text-3xl">
            Central Ao Vivo — {data.round.name}
          </h1>
          <p className="text-xs text-slate-400">
            Parciais calculadas automaticamente sobre scouts oficiais, notificações de lances e ranking em tempo real
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={data.round.id}
            onChange={(e) => setRoundId(Number(e.target.value))}
            className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
          >
            {data.rounds.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name} ({r.status})
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => setAutoRefresh((v) => !v)}
            className={`rounded-xl border px-3 py-2 text-xs font-semibold transition ${
              autoRefresh
                ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300"
                : "border-slate-700 bg-slate-900 text-slate-400"
            }`}
          >
            Auto 10s: {autoRefresh ? "ON" : "OFF"}
          </button>
          <button
            type="button"
            onClick={() => void fetchLive(data.round.id)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:border-emerald-500/45"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Atualizar
          </button>
        </div>
      </div>

      {/* Admin Live Demo Simulator Bar */}
      {data.isAdmin && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-500/35 bg-amber-500/10 p-4">
          <div className="text-xs">
            <p className="font-bold text-amber-300">Controles do Administrador</p>
            <p className="text-amber-100/80">
              Dispare eventos para testar scouts, notificações, parciais e valorização automática.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {data.round.status === "open" && (
              <button
                type="button"
                disabled={busyAction !== null}
                onClick={() => runAdminAction("start_live")}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-3.5 py-2 text-xs font-bold text-slate-950 hover:brightness-110"
              >
                <Play className="h-3.5 w-3.5" />
                Iniciar Ao Vivo
              </button>
            )}
            {data.round.status !== "finished" && (
              <button
                type="button"
                disabled={busyAction !== null}
                onClick={() => runAdminAction("simulate_event")}
                className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-3.5 py-2 text-xs font-bold text-slate-950 hover:brightness-110"
              >
                {busyAction === "simulate_event" ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Zap className="h-3.5 w-3.5" />
                )}
                Simular Lance
              </button>
            )}
            {data.round.status !== "open" && data.round.status !== "finished" && (
              <button
                type="button"
                disabled={busyAction !== null}
                onClick={() => runAdminAction("reopen_market")}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-600 bg-slate-900 px-3 py-2 text-xs font-semibold text-white"
              >
                <Unlock className="h-3.5 w-3.5" />
                Reabrir Mercado
              </button>
            )}
            {data.round.status !== "finished" && (
              <button
                type="button"
                disabled={busyAction !== null}
                onClick={() => runAdminAction("finalize")}
                className="inline-flex items-center gap-1.5 rounded-xl bg-rose-500 px-3.5 py-2 text-xs font-bold text-white hover:bg-rose-400"
              >
                <Flag className="h-3.5 w-3.5" />
                Finalizar & Valorizar
              </button>
            )}
          </div>
        </div>
      )}

      {/* Live Scoreboards */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        {data.matches.map((m) => (
          <div key={m.id} className="fp-card p-3.5">
            <div className="mb-2 flex items-center justify-between text-[10px] font-mono">
              <span className="text-slate-500">AO VIVO</span>
              <span className={m.status === "live" ? "font-bold text-red-400" : "text-slate-400"}>
                {m.status === "live" ? `${m.minute}' • AO VIVO` : m.status === "finished" ? "FIM" : "AGENDADO"}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ClubBadge shortName={m.homeClub.shortName} primaryColor={m.homeClub.primaryColor} logoUrl={m.homeClub.logoUrl} size={28} />
                <span className="text-xs font-bold text-white">{m.homeClub.shortName}</span>
              </div>
              <span className="font-mono text-lg font-black text-white tabular-nums">
                {m.homeScore} <span className="text-slate-600">-</span> {m.awayScore}
              </span>
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-white">{m.awayClub.shortName}</span>
                <ClubBadge shortName={m.awayClub.shortName} primaryColor={m.awayClub.primaryColor} logoUrl={m.awayClub.logoUrl} size={28} />
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Main 3-Column Live Center */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Notifications Feed */}
        <div className="fp-card p-5 xl:col-span-4">
          <div className="mb-3 flex items-center gap-2">
            <Bell className="h-4 w-4 text-emerald-400" />
            <h2 className="font-display text-base font-bold text-white">Notificações da Rodada</h2>
          </div>
          <div className="max-h-[460px] space-y-2 overflow-y-auto pr-1">
            {data.events.length === 0 ? (
              <p className="py-10 text-center text-xs text-slate-400">
                Nenhum evento registrado ainda nesta rodada.
                {!data.isAdmin && " Quando o administrador iniciar ou simular lances, eles aparecerão aqui em tempo real."}
              </p>
            ) : (
              data.events.map((ev) => (
                <div
                  key={ev.id}
                  className={`flex items-start justify-between gap-2 rounded-xl border p-3 text-xs ${eventTone(ev.eventType)}`}
                >
                  <div className="flex items-start gap-2">
                    <span className="rounded bg-black/40 px-1.5 py-0.5 font-mono text-[10px] font-bold">
                      {ev.minute}&apos;
                    </span>
                    <p className="leading-snug">{ev.description}</p>
                  </div>
                  {ev.pointsDelta !== 0 && (
                    <span className="shrink-0 font-mono text-[11px] font-black tabular-nums">
                      {formatPoints(ev.pointsDelta, true)}
                    </span>
                  )}
                </div>
              ))
            )}
          </div>
        </div>

        {/* My Live Squad */}
        <div className="fp-card p-5 xl:col-span-4">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Shield className="h-4 w-4 text-emerald-400" />
              <h2 className="font-display text-base font-bold text-white">Minha Parcial</h2>
            </div>
            {data.myLiveLineup && (
              <span className="font-mono text-xl font-black text-emerald-400 tabular-nums">
                {formatPoints(data.myLiveLineup.totalPoints)} pts
              </span>
            )}
          </div>
          {data.myLiveLineup ? (
            <div className="max-h-[460px] space-y-2 overflow-y-auto pr-1">
              <div className="flex justify-between rounded-lg bg-slate-900/80 px-3 py-1.5 text-[11px] text-slate-300">
                <span>Formação {data.myLiveLineup.formation}</span>
                <span className="text-violet-300 font-semibold">
                  Bônus técnico: +{formatPoints(data.myLiveLineup.coachBonusPoints)}
                </span>
              </div>
              {data.myLiveLineup.players.map((item) => (
                <div
                  key={item.slotKey}
                  className="flex items-center justify-between rounded-xl border border-slate-800/80 bg-slate-900/45 px-3 py-2 text-xs"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <PlayerAvatar
                      nickname={item.player.nickname}
                      position={item.player.position}
                      photoUrl={item.player.photoUrl}
                      clubShort={item.club.shortName}
                      clubColor={item.club.primaryColor}
                      size={32}
                    />
                    <div className="min-w-0">
                      <p className="flex items-center gap-1 truncate font-bold text-white">
                        {item.player.nickname}
                        {item.isCaptain && <Crown className="h-3 w-3 text-amber-400" />}
                      </p>
                      <p className="text-[10px] text-slate-400">
                        {item.player.position}
                        {item.stats
                          ? ` • ${item.stats.goals}G ${item.stats.assists}A ${item.stats.tackles}DS`
                          : " • Sem scouts ainda"}
                      </p>
                    </div>
                  </div>
                  <span
                    className={`font-mono font-extrabold tabular-nums ${
                      item.points > 0
                        ? "text-emerald-400"
                        : item.points < 0
                        ? "text-rose-400"
                        : "text-slate-400"
                    }`}
                  >
                    {formatPoints(item.isCaptain ? item.points * 1.5 : item.points)}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <div className="py-12 text-center text-xs text-slate-400 space-y-3">
              <p>
                {user
                  ? "Você não salvou escalação para esta rodada."
                  : "Entre na sua conta para acompanhar sua pontuação ao vivo."}
              </p>
              <Link
                href={user ? "/escalacao" : "/login"}
                className="fp-btn-primary inline-flex rounded-xl px-4 py-2 text-xs"
              >
                {user ? "Montar Escalação" : "Entrar"}
              </Link>
            </div>
          )}
        </div>

        {/* Live Ranking */}
        <div className="fp-card p-5 xl:col-span-4">
          <div className="mb-3 flex items-center gap-2">
            <Trophy className="h-4 w-4 text-amber-400" />
            <h2 className="font-display text-base font-bold text-white">Ranking da Rodada</h2>
          </div>
          <div className="max-h-[460px] space-y-2 overflow-y-auto pr-1">
            {data.liveRanking.map((r) => (
              <div
                key={r.userId}
                className={`flex items-center justify-between rounded-xl border px-3 py-2.5 text-xs ${
                  user?.id === r.userId
                    ? "border-emerald-500/45 bg-emerald-500/10"
                    : "border-slate-800/80 bg-slate-900/45"
                }`}
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="w-5 font-mono text-xs font-black text-slate-400">#{r.rank}</span>
                  <UserCrestSvg config={r.crestConfig} size={28} />
                  <div className="min-w-0">
                    <p className="truncate font-bold text-white">{r.clubName}</p>
                    <p className="truncate text-[10px] text-slate-400">
                      {r.name} • {r.formation}
                    </p>
                  </div>
                </div>
                <span className="font-mono text-sm font-extrabold text-emerald-400 tabular-nums">
                  {formatPoints(r.totalPoints)}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Top Scoring Players of Round */}
      {data.topPlayers.length > 0 && (
        <div className="fp-card p-5">
          <h2 className="mb-3 font-display text-base font-bold text-white">
            Maiores Pontuadores da {data.round.name}
          </h2>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            {data.topPlayers.slice(0, 8).map((p) => (
              <div
                key={p.id}
                className="flex items-center justify-between rounded-xl border border-slate-800/80 bg-slate-900/50 p-3"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <PlayerAvatar
                    nickname={p.nickname}
                    position={p.position}
                    photoUrl={p.photoUrl}
                    clubShort={p.club.shortName}
                    clubColor={p.club.primaryColor}
                    size={36}
                  />
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold text-white">{p.nickname}</p>
                    <p className="text-[10px] text-slate-400">
                      {p.stats.goals}G • {p.stats.assists}A • {p.stats.tackles}DS
                    </p>
                  </div>
                </div>
                <span className="font-mono text-sm font-black text-emerald-400 tabular-nums">
                  {formatPoints(p.points)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
