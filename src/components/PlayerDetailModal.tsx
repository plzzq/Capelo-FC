"use client";

import React, { useEffect, useState } from "react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import { X, TrendingUp, TrendingDown, ShieldCheck, Loader2 } from "lucide-react";
import { PlayerAvatar } from "./PlayerAvatar";
import {
  formatCoins,
  formatPoints,
  formatVariation,
  POSITION_META,
  STATUS_META,
  type PlayerPosition,
  type PlayerStatus,
} from "@/lib/utils";
import type { PlayerStatsSummary } from "@/db/schema";

interface PlayerDetailPayload {
  player: {
    id: number;
    name: string;
    nickname: string;
    position: PlayerPosition;
    status: PlayerStatus;
    photoUrl: string | null;
    shirtNumber: number;
    price: number;
    priceVariation: number;
    avgPoints: number;
    lastPoints: number;
    totalPoints: number;
    gamesPlayed: number;
    minToAppreciate: number;
    valueIndex: number;
    tacticalStyle: string | null;
    coachBonusDesc: string | null;
    statsSummary: PlayerStatsSummary;
    club: {
      name: string;
      shortName: string;
      primaryColor: string;
      secondaryColor: string;
      logoUrl?: string | null;
    };
  };
  history: Array<{
    roundNumber: number;
    price: number;
    points: number;
    variation: number;
  }>;
}

export function PlayerDetailModal({
  playerId,
  onClose,
  actionLabel,
  onAction,
}: {
  playerId: number | null;
  onClose: () => void;
  actionLabel?: string;
  onAction?: (playerId: number) => void;
}) {
  const [data, setData] = useState<PlayerDetailPayload | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!playerId) return;
    let active = true;
    setLoading(true);
    fetch(`/api/market/${playerId}`)
      .then((r) => r.json())
      .then((json) => {
        if (active && json.player) setData(json);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [playerId]);

  if (!playerId) return null;

  const p = data?.player;
  const chartData = (data?.history ?? []).map((h) => ({
    round: `R${h.roundNumber}`,
    Preço: h.price,
    Pontos: h.points,
  }));

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-black/75 backdrop-blur-xs" onClick={onClose} />
      <div className="relative z-10 max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-700 bg-[#101722] p-5 shadow-2xl sm:p-6">
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
        >
          <X className="h-5 w-5" />
        </button>

        {loading || !p ? (
          <div className="flex h-64 items-center justify-center text-slate-400">
            <Loader2 className="h-6 w-6 animate-spin text-emerald-400" />
          </div>
        ) : (
          <div className="space-y-5">
            {/* Header */}
            <div className="flex flex-wrap items-center gap-4 pr-8">
              <PlayerAvatar
                nickname={p.nickname}
                position={p.position}
                photoUrl={p.photoUrl}
                clubShort={p.club.shortName}
                clubColor={p.club.primaryColor}
                clubSecondary={p.club.secondaryColor}
                clubLogoUrl={p.club.logoUrl}
                status={p.status}
                size={68}
              />
              <div className="min-w-0 flex-1">
                <div className="mb-1 flex flex-wrap items-center gap-2">
                  <span
                    className={`rounded-md border px-2 py-0.5 text-[10px] font-bold ${POSITION_META[p.position]?.color}`}
                  >
                    {POSITION_META[p.position]?.label}
                  </span>
                  <span
                    className={`rounded-md border px-2 py-0.5 text-[10px] font-semibold ${STATUS_META[p.status]?.badge}`}
                  >
                    {STATUS_META[p.status]?.label}
                  </span>
                  <span className="text-xs text-slate-400">
                    {p.club.name} {p.shirtNumber > 0 ? `• #${p.shirtNumber}` : ""}
                  </span>
                </div>
                <h3 className="font-display text-2xl font-extrabold text-white">{p.nickname}</h3>
                <p className="text-xs text-slate-400">{p.name}</p>
              </div>
            </div>

            {/* Key KPI Strip */}
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-3">
                <p className="text-[11px] text-slate-400">Preço Atual</p>
                <p className="font-mono text-lg font-extrabold text-amber-300 tabular-nums">
                  {formatCoins(p.price)}
                </p>
                <span
                  className={`inline-flex items-center gap-0.5 font-mono text-[11px] font-semibold ${
                    p.priceVariation >= 0 ? "text-emerald-400" : "text-red-400"
                  }`}
                >
                  {p.priceVariation >= 0 ? (
                    <TrendingUp className="h-3 w-3" />
                  ) : (
                    <TrendingDown className="h-3 w-3" />
                  )}
                  {formatVariation(p.priceVariation)}
                </span>
              </div>
              <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-3">
                <p className="text-[11px] text-slate-400">Média</p>
                <p className="font-mono text-lg font-extrabold text-emerald-400 tabular-nums">
                  {formatPoints(p.avgPoints)}
                </p>
                <span className="text-[11px] text-slate-500">{p.gamesPlayed} jogos</span>
              </div>
              <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-3">
                <p className="text-[11px] text-slate-400">Última</p>
                <p className="font-mono text-lg font-extrabold text-white tabular-nums">
                  {formatPoints(p.lastPoints)}
                </p>
                <span className="text-[11px] text-slate-500">Total {formatPoints(p.totalPoints)}</span>
              </div>
              <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-3">
                <p className="text-[11px] text-slate-400">Mín. p/ Valorizar</p>
                <p className="font-mono text-lg font-extrabold text-sky-300 tabular-nums">
                  {formatPoints(p.minToAppreciate)}
                </p>
                <span className="text-[11px] text-slate-500">Custo-benef. {p.valueIndex.toFixed(2)}</span>
              </div>
            </div>

            {p.position === "TEC" && p.coachBonusDesc && (
              <div className="flex items-start gap-2.5 rounded-xl border border-violet-500/35 bg-violet-500/10 p-3.5 text-xs text-violet-100">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-violet-300" />
                <div>
                  <p className="font-bold uppercase tracking-wide text-violet-200">
                    Estilo Tático: {p.tacticalStyle}
                  </p>
                  <p className="mt-0.5 text-violet-100/85">{p.coachBonusDesc}</p>
                </div>
              </div>
            )}

            {/* Price & Score Evolution Chart */}
            <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-4">
              <div className="mb-3 flex items-center justify-between">
                <h4 className="text-xs font-bold tracking-wider text-slate-300 uppercase">
                  Histórico de Valorização (F$) e Pontuação
                </h4>
                <span className="text-[11px] text-slate-500">Últimas rodadas</span>
              </div>
              <div className="h-52 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={chartData}>
                    <defs>
                      <linearGradient id="fpPriceFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#00e676" stopOpacity={0.35} />
                        <stop offset="95%" stopColor="#00e676" stopOpacity={0} />
                      </linearGradient>
                      <linearGradient id="fpPtsFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#38bdf8" stopOpacity={0.25} />
                        <stop offset="95%" stopColor="#38bdf8" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                    <XAxis dataKey="round" stroke="#64748b" fontSize={11} />
                    <YAxis stroke="#64748b" fontSize={11} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#0d141e",
                        borderColor: "#263447",
                        borderRadius: "0.75rem",
                        fontSize: "12px",
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="Preço"
                      stroke="#00e676"
                      strokeWidth={2.4}
                      fill="url(#fpPriceFill)"
                    />
                    <Area
                      type="monotone"
                      dataKey="Pontos"
                      stroke="#38bdf8"
                      strokeWidth={2}
                      fill="url(#fpPtsFill)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Season Scouts Grid */}
            {p.position !== "TEC" && (
              <div>
                <h4 className="mb-2.5 text-xs font-bold tracking-wider text-slate-400 uppercase">
                  Scouts Acumulados na Temporada
                </h4>
                <div className="grid grid-cols-5 gap-2 text-center">
                  {[
                    { code: "G", label: "Gols", val: p.statsSummary.goals, pos: true },
                    { code: "A", label: "Assist.", val: p.statsSummary.assists, pos: true },
                    { code: "FD", label: "Fin. Def.", val: p.statsSummary.shotsSaved, pos: true },
                    { code: "DS", label: "Desarmes", val: p.statsSummary.tackles, pos: true },
                    { code: "DE", label: "Defesas", val: p.statsSummary.saves, pos: true },
                    { code: "DP", label: "Pên. Def.", val: p.statsSummary.penaltiesSaved, pos: true },
                    { code: "GS", label: "Gols Sofr.", val: p.statsSummary.goalsConceded, pos: false },
                    { code: "CA", label: "Amarelos", val: p.statsSummary.yellowCards, pos: false },
                    { code: "CV", label: "Vermelhos", val: p.statsSummary.redCards, pos: false },
                    { code: "FC", label: "Faltas", val: p.statsSummary.fouls, pos: false },
                  ].map((s) => (
                    <div
                      key={s.code}
                      className="rounded-xl border border-slate-800/90 bg-slate-900/60 px-2 py-2"
                    >
                      <span
                        className={`text-[10px] font-black ${
                          s.pos ? "text-emerald-400" : "text-rose-400"
                        }`}
                      >
                        {s.code}
                      </span>
                      <p className="font-mono text-base font-bold text-white tabular-nums">
                        {s.val}
                      </p>
                      <span className="block truncate text-[9px] text-slate-500">{s.label}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {actionLabel && onAction && (
              <div className="flex justify-end pt-1">
                <button
                  type="button"
                  onClick={() => {
                    onAction(p.id);
                    onClose();
                  }}
                  className="fp-btn-primary rounded-xl px-5 py-2.5 text-sm"
                >
                  {actionLabel}
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
