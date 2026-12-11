"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Swords, KeyRound, Check, X, Trophy, Coins, Copy, Loader2, Send } from "lucide-react";
import { UserCrestSvg } from "@/components/BrandMark";
import { useApp } from "@/components/AppProvider";
import { formatCoins, formatPoints } from "@/lib/utils";
import type { CrestConfig } from "@/db/schema";

interface RivalUser {
  id: string;
  name: string;
  clubName: string;
  crestConfig: CrestConfig;
  x1Wins: number;
  x1Losses: number;
  x1Draws: number;
  level: number;
  rank?: number;
  winRate?: number;
}

interface DuelItem {
  id: number;
  status: string;
  rewardCoins: number;
  rewardXp: number;
  challengerScore: number;
  opponentScore: number;
  inviteCode: string;
  message: string | null;
  roundName: string;
  challengerId: string;
  opponentId: string | null;
  winnerId: string | null;
  challenger: RivalUser | null;
  opponent: RivalUser | null;
}

export default function X1Page() {
  const { user, toast } = useApp();
  const [myDuels, setMyDuels] = useState<DuelItem[]>([]);
  const [openLobby, setOpenLobby] = useState<DuelItem[]>([]);
  const [rivals, setRivals] = useState<RivalUser[]>([]);
  const [leaderboard, setLeaderboard] = useState<RivalUser[]>([]);
  const [roundName, setRoundName] = useState("Rodada 12");
  const [loading, setLoading] = useState(true);

  const [opponentId, setOpponentId] = useState<string>("OPEN");
  const [rewardCoins, setRewardCoins] = useState(5);
  const [message, setMessage] = useState("Valendo a moral da rodada!");
  const [joinCode, setJoinCode] = useState("");

  const load = useCallback(async () => {
    const res = await fetch("/api/x1", { cache: "no-store" });
    if (res.ok) {
      const d = await res.json();
      setMyDuels(d.myDuels ?? []);
      setOpenLobby(d.openLobby ?? []);
      setRivals(d.rivals ?? []);
      setLeaderboard(d.leaderboard ?? []);
      if (d.activeRound) setRoundName(d.activeRound.name);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load, user?.id]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return toast.info("Faça login para lançar um desafio X1.");
    const res = await fetch("/api/x1", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "create",
        opponentId: opponentId === "OPEN" ? null : opponentId,
        rewardCoins: Number(rewardCoins),
        message,
      }),
    });
    const d = await res.json();
    if (!res.ok) return toast.error(d.error);
    toast.success(`Desafio X1 criado! Código de convite: ${d.challenge.inviteCode}`);
    await load();
  };

  const handleJoinCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return toast.info("Faça login para aceitar um convite.");
    const res = await fetch("/api/x1", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "join_code", inviteCode: joinCode }),
    });
    const d = await res.json();
    if (!res.ok) return toast.error(d.error);
    toast.success(d.message);
    setJoinCode("");
    await load();
  };

  const handleRespond = async (id: number, decision: "accepted" | "declined" | "cancelled") => {
    if (!user) return toast.info("Faça login primeiro.");
    const res = await fetch("/api/x1", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "respond", id, decision }),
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

  const badgeForStatus = (st: string) => {
    if (st === "accepted") return "border-emerald-500/40 bg-emerald-500/15 text-emerald-300";
    if (st === "pending") return "border-amber-500/40 bg-amber-500/15 text-amber-300";
    if (st === "finished") return "border-sky-500/40 bg-sky-500/15 text-sky-300";
    return "border-slate-700 bg-slate-800 text-slate-400";
  };

  return (
    <div className="space-y-6">
      <div>
        <div className="mb-1 inline-flex items-center gap-1.5 rounded-full border border-orange-500/35 bg-orange-500/12 px-2.5 py-0.5 text-[11px] font-bold text-orange-300">
          <Swords className="h-3.5 w-3.5" />
          ARENA HEAD-TO-HEAD • {roundName}
        </div>
        <h1 className="font-display text-2xl font-extrabold text-white sm:text-3xl">
          Modo X1 — Desafios Diretos
        </h1>
        <p className="text-xs text-slate-400">
          Desafie amigos ou técnicos do ranking. Quem pontuar mais na rodada vence recompensas virtuais (F$ + XP)!
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Left: Create & Duels */}
        <div className="space-y-5 xl:col-span-8">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
            <form onSubmit={handleCreate} className="fp-card space-y-3 p-5 md:col-span-8">
              <h2 className="font-display text-base font-bold text-white">Lançar Novo Desafio</h2>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-400">
                    Adversário
                  </label>
                  <select
                    value={opponentId}
                    onChange={(e) => setOpponentId(e.target.value)}
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                  >
                    <option value="OPEN">Desafio Aberto (Qualquer um / Código)</option>
                    {rivals.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.clubName} ({r.name})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-400">
                    Prêmio Virtual ao Vencedor
                  </label>
                  <select
                    value={rewardCoins}
                    onChange={(e) => setRewardCoins(Number(e.target.value))}
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-amber-300 font-mono"
                  >
                    {[3, 5, 8, 10, 15, 20].map((v) => (
                      <option key={v} value={v}>
                        F$ {v},00 + {v * 30} XP
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Mensagem de provocação saudável..."
                  className="flex-1 rounded-xl border border-slate-700 bg-slate-950/70 px-3 py-2 text-xs text-white focus:border-[#00e676] focus:outline-none"
                />
                <button type="submit" className="fp-btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs">
                  <Send className="h-3.5 w-3.5" />
                  Desafiar
                </button>
              </div>
            </form>

            <form onSubmit={handleJoinCode} className="fp-card flex flex-col justify-between gap-3 p-5 md:col-span-4">
              <div>
                <h2 className="font-display text-base font-bold text-white">Tenho um Código</h2>
                <p className="mt-1 text-xs text-slate-400">
                  Insira o código enviado por um amigo para aceitar imediatamente.
                </p>
              </div>
              <div className="space-y-2">
                <div className="relative">
                  <KeyRound className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-500" />
                  <input
                    type="text"
                    value={joinCode}
                    onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                    placeholder="X1XXXXX"
                    className="w-full rounded-xl border border-slate-700 bg-slate-950/70 py-2 pr-3 pl-9 font-mono text-xs uppercase text-white"
                  />
                </div>
                <button type="submit" className="fp-btn-primary w-full rounded-xl py-2 text-xs">
                  Aceitar por Código
                </button>
              </div>
            </form>
          </div>

          {/* My Duels */}
          <div className="space-y-3">
            <h2 className="font-display text-lg font-bold text-white">Meus Confrontos & Convites</h2>
            {myDuels.length === 0 ? (
              <div className="fp-card p-8 text-center text-xs text-slate-400">
                {user
                  ? "Você ainda não participou de duelos X1. Crie o primeiro acima!"
                  : "Entre na sua conta para ver e aceitar seus desafios X1."}
              </div>
            ) : (
              myDuels.map((d) => {
                const isIncoming = user && d.opponentId === user.id && d.status === "pending";
                const isMinePending = user && d.challengerId === user.id && d.status === "pending";
                return (
                  <div key={d.id} className="fp-card p-4 sm:p-5">
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                      <span className={`rounded-md border px-2 py-0.5 font-bold uppercase ${badgeForStatus(d.status)}`}>
                        {d.status === "accepted"
                          ? "Confirmado"
                          : d.status === "pending"
                          ? "Pendente"
                          : d.status === "finished"
                          ? "Encerrado"
                          : d.status}
                      </span>
                      <span className="text-slate-400">{d.roundName}</span>
                      <span className="inline-flex items-center gap-1 font-mono font-bold text-amber-300">
                        <Coins className="h-3.5 w-3.5" />
                        {formatCoins(d.rewardCoins)} + {d.rewardXp} XP
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard?.writeText(d.inviteCode);
                          toast.info(`Código ${d.inviteCode} copiado!`);
                        }}
                        className="inline-flex items-center gap-1 font-mono text-slate-300 hover:text-emerald-300"
                      >
                        {d.inviteCode}
                        <Copy className="h-3 w-3" />
                      </button>
                    </div>

                    <div className="flex items-center justify-between gap-3">
                      <div className="flex flex-1 items-center gap-2.5">
                        <UserCrestSvg config={d.challenger?.crestConfig} size={42} />
                        <div className="min-w-0">
                          <p className="truncate font-display text-sm font-extrabold text-white">
                            {d.challenger?.clubName ?? "Desafiante"}
                          </p>
                          <p className="truncate text-[11px] text-slate-400">{d.challenger?.name}</p>
                        </div>
                      </div>

                      <div className="rounded-2xl border border-slate-800 bg-slate-950 px-4 py-2 text-center font-mono">
                        {d.status === "finished" ? (
                          <span className="text-sm font-black text-white tabular-nums">
                            {formatPoints(d.challengerScore)} <span className="text-orange-400">×</span>{" "}
                            {formatPoints(d.opponentScore)}
                          </span>
                        ) : (
                          <span className="text-sm font-black text-orange-400">VS</span>
                        )}
                      </div>

                      <div className="flex flex-1 items-center justify-end gap-2.5">
                        <div className="min-w-0 text-right">
                          <p className="truncate font-display text-sm font-extrabold text-white">
                            {d.opponent?.clubName ?? "Aguardando rival"}
                          </p>
                          <p className="truncate text-[11px] text-slate-400">
                            {d.opponent?.name ?? "Aberta p/ convite"}
                          </p>
                        </div>
                        <UserCrestSvg config={d.opponent?.crestConfig} size={42} />
                      </div>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/80 pt-3 text-xs">
                      <p className="italic text-slate-400">&ldquo;{d.message}&rdquo;</p>
                      <div className="flex items-center gap-2">
                        {isIncoming && (
                          <>
                            <button
                              type="button"
                              onClick={() => handleRespond(d.id, "declined")}
                              className="inline-flex items-center gap-1 rounded-xl border border-red-500/40 bg-red-500/10 px-3 py-1.5 text-xs font-bold text-red-300 hover:bg-red-500/20"
                            >
                              <X className="h-3.5 w-3.5" />
                              Recusar
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRespond(d.id, "accepted")}
                              className="fp-btn-primary inline-flex items-center gap-1 rounded-xl px-3.5 py-1.5 text-xs"
                            >
                              <Check className="h-3.5 w-3.5" />
                              Aceitar Duelo
                            </button>
                          </>
                        )}
                        {isMinePending && (
                          <button
                            type="button"
                            onClick={() => handleRespond(d.id, "cancelled")}
                            className="rounded-xl border border-slate-700 px-3 py-1 text-xs text-slate-300 hover:text-red-300"
                          >
                            Cancelar
                          </button>
                        )}
                        {d.status === "finished" && d.winnerId && (
                          <span className="font-bold text-emerald-400">
                            Vencedor:{" "}
                            {d.winnerId === d.challengerId
                              ? d.challenger?.clubName
                              : d.opponent?.clubName}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {openLobby.length > 0 && (
            <div className="space-y-3">
              <h2 className="font-display text-lg font-bold text-white">Lobby de Desafios Abertos</h2>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {openLobby.map((d) => (
                  <div key={d.id} className="fp-card flex items-center justify-between gap-3 p-4">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <UserCrestSvg config={d.challenger?.crestConfig} size={36} />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-white">{d.challenger?.clubName}</p>
                        <p className="text-[11px] font-mono text-amber-300">
                          {formatCoins(d.rewardCoins)} • {d.inviteCode}
                        </p>
                      </div>
                    </div>
                    {user && d.challengerId !== user.id && (
                      <button
                        type="button"
                        onClick={() => handleRespond(d.id, "accepted")}
                        className="fp-btn-primary rounded-xl px-3 py-1.5 text-xs"
                      >
                        Aceitar
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right: X1 Wins Leaderboard */}
        <div className="fp-card h-fit p-5 xl:col-span-4">
          <div className="mb-3 flex items-center gap-2">
            <Trophy className="h-4 w-4 text-amber-400" />
            <h2 className="font-display text-base font-bold text-white">Ranking de Vitórias X1</h2>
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
                    <p className="text-[10px] text-slate-400">
                      {u.x1Wins}V • {u.x1Draws}E • {u.x1Losses}D ({u.winRate}%)
                    </p>
                  </div>
                </div>
                <span className="font-mono text-sm font-extrabold text-orange-400 tabular-nums">
                  {u.x1Wins}V
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
