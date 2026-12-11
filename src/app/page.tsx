"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import {
  Shield,
  Store,
  Brain,
  Swords,
  Sparkles,
  Target,
  Trophy,
  Radio,
  Crown,
  GitBranch,
  Award,
  TrendingUp,
  Coins,
  ArrowRight,
  Users,
  Calendar,
  Flame,
  Loader2,
  CheckCircle2,
  Database,
} from "lucide-react";
import { useApp } from "@/components/AppProvider";
import { ClubBadge, UserCrestSvg } from "@/components/BrandMark";
import { PlayerAvatar } from "@/components/PlayerAvatar";
import { PlayerDetailModal } from "@/components/PlayerDetailModal";
import {
  formatCoins,
  formatDateTimeBr,
  formatPoints,
  formatVariation,
  POSITION_META,
  type PlayerPosition,
} from "@/lib/utils";
import type { CrestConfig } from "@/db/schema";

interface DashboardData {
  activeRound: {
    id: number;
    number: number;
    name: string;
    status: string;
    marketClosesAt: string;
  } | null;
  matches: Array<{
    id: number;
    homeScore: number;
    awayScore: number;
    kickoffAt: string;
    stadium: string;
    status: string;
    minute: number;
    lineupConfirmed: boolean;
    homeClub: { name: string; shortName: string; primaryColor: string; secondaryColor: string };
    awayClub: { name: string; shortName: string; primaryColor: string; secondaryColor: string };
  }>;
  topRisers: Array<{
    id: number;
    nickname: string;
    position: PlayerPosition;
    status: string;
    price: number;
    priceVariation: number;
    avgPoints: number;
    lastPoints: number;
    photoUrl: string | null;
    club: { shortName: string; primaryColor: string; secondaryColor: string };
  }>;
  ranking: Array<{
    rank: number;
    id: string;
    name: string;
    clubName: string;
    crestConfig: CrestConfig;
    activeTitle: string;
    level: number;
    totalPoints: number;
    bestRound: number;
  }>;
  totalManagers: number;
  recentEvents: Array<{
    id: number;
    eventType: string;
    minute: number;
    description: string;
    pointsDelta: number;
    clubShort: string;
    clubColor: string;
  }>;
  userSummary: {
    patrimony: { budget: number; squadValue: number; patrimony: number };
    rank: number;
    totalManagers: number;
    totalPoints: number;
    lastScore: number;
    livePoints: number;
    formation: string;
    lineupCount: number;
    pendingX1: number;
    claimableMissions: number;
    history: Array<{
      roundNumber: number;
      roundName: string;
      totalPoints: number;
      status: string;
    }>;
  } | null;
}

const MODULES = [
  { href: "/x1", title: "Modo X1", desc: "Duelos 1v1 com prêmios virtuais", icon: Swords, accent: "text-orange-400 bg-orange-500/12 border-orange-500/25" },
  { href: "/ia", title: "Assistente IA", desc: "Escalação otimizada e trocas", icon: Brain, accent: "text-emerald-400 bg-emerald-500/12 border-emerald-500/25" },
  { href: "/cartas", title: "Álbum de Cartas", desc: "Colecionáveis & trocas cosméticas", icon: Sparkles, accent: "text-amber-400 bg-amber-500/12 border-amber-500/25" },
  { href: "/palpites", title: "Modo Palpites", desc: "Crave placares e some pontos", icon: Target, accent: "text-sky-400 bg-sky-500/12 border-sky-500/25" },
  { href: "/torneios", title: "Torneios", desc: "Copas eliminatórias e grupos", icon: GitBranch, accent: "text-violet-400 bg-violet-500/12 border-violet-500/25" },
  { href: "/missoes", title: "Missões & XP", desc: "Desbloqueie títulos e molduras", icon: Award, accent: "text-rose-400 bg-rose-500/12 border-rose-500/25" },
  { href: "/social", title: "Rede Social", desc: "Compartilhe times e comente", icon: Users, accent: "text-cyan-400 bg-cyan-500/12 border-cyan-500/25" },
  { href: "/hall-da-fama", title: "Hall da Fama", desc: "Campeões e recordes históricos", icon: Crown, accent: "text-yellow-300 bg-yellow-500/12 border-yellow-500/25" },
];

export default function DashboardPage() {
  const { user } = useApp();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [inspectPlayerId, setInspectPlayerId] = useState<number | null>(null);

  useEffect(() => {
    fetch("/api/dashboard", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => setData(d))
      .finally(() => setLoading(false));
  }, [user?.id]);

  if (loading || !data) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-emerald-400" />
      </div>
    );
  }

  const u = data.userSummary;
  const chartData = (u?.history ?? [])
    .filter((h) => h.status === "finished" || h.status === "live")
    .map((h) => ({
      rodada: `R${h.roundNumber}`,
      Pontos: h.totalPoints,
    }));

  return (
    <div className="space-y-6">
      {/* Dramatic Stadium Hero Banner */}
      <section className="relative overflow-hidden rounded-3xl border border-emerald-500/25 bg-[#0c141d] shadow-2xl">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/images/hero-stadium.jpg"
          alt="Estádio noturno Capelo FC"
          className="absolute inset-0 h-full w-full object-cover object-center opacity-40"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#070d14] via-[#09141d]/90 to-[#071912]/65" />

        <div className="relative z-10 flex flex-col justify-between gap-6 p-6 sm:p-8 lg:flex-row lg:items-center">
          {user && u ? (
            <>
              <div className="flex items-start gap-4">
                <UserCrestSvg config={user.crestConfig} size={68} frame={user.activeFrame} />
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/35 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-bold text-emerald-300">
                      Nível {user.level} • {user.activeTitle}
                    </span>
                    {data.activeRound && (
                      <span className="rounded-full border border-white/15 bg-black/40 px-2.5 py-0.5 text-[11px] font-semibold text-slate-200">
                        {data.activeRound.name} •{" "}
                        {data.activeRound.status === "live"
                          ? "Ao Vivo"
                          : data.activeRound.status === "open"
                          ? "Mercado Aberto"
                          : "Fechado"}
                      </span>
                    )}
                  </div>
                  <h1 className="font-display text-2xl font-extrabold tracking-tight text-white sm:text-4xl">
                    {user.clubName}
                  </h1>
                  <p className="text-sm text-slate-300">
                    Técnico <span className="font-semibold text-white">{user.name}</span> •{" "}
                    Escalação {u.formation}:{" "}
                    <span
                      className={
                        u.lineupCount === 12
                          ? "font-bold text-emerald-400"
                          : "font-bold text-amber-300"
                      }
                    >
                      {u.lineupCount}/12 vagas preenchidas
                    </span>
                  </p>
                  {(u.pendingX1 > 0 || u.claimableMissions > 0) && (
                    <div className="flex flex-wrap gap-2 pt-1">
                      {u.pendingX1 > 0 && (
                        <Link
                          href="/x1"
                          className="inline-flex items-center gap-1.5 rounded-lg border border-orange-400/40 bg-orange-500/15 px-2.5 py-1 text-xs font-semibold text-orange-200 hover:bg-orange-500/25"
                        >
                          <Swords className="h-3.5 w-3.5" />
                          {u.pendingX1} desafio X1 pendente
                        </Link>
                      )}
                      {u.claimableMissions > 0 && (
                        <Link
                          href="/missoes"
                          className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400/40 bg-amber-500/15 px-2.5 py-1 text-xs font-semibold text-amber-200 hover:bg-amber-500/25"
                        >
                          <Award className="h-3.5 w-3.5" />
                          {u.claimableMissions} recompensa para resgatar
                        </Link>
                      )}
                    </div>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <Link
                  href="/escalacao"
                  className="fp-btn-primary inline-flex items-center gap-2 rounded-xl px-5 py-3 text-sm"
                >
                  <Shield className="h-4 w-4" />
                  Escalar Time
                </Link>
                <Link
                  href="/ia"
                  className="inline-flex items-center gap-2 rounded-xl border border-emerald-400/35 bg-slate-900/80 px-4 py-3 text-sm font-semibold text-emerald-200 backdrop-blur-xs hover:bg-emerald-500/15 transition"
                >
                  <Brain className="h-4 w-4 text-emerald-400" />
                  Assistente IA
                </Link>
                <Link
                  href="/mercado"
                  className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-black/45 px-4 py-3 text-sm font-semibold text-white hover:bg-white/10 transition"
                >
                  <Store className="h-4 w-4" />
                  Mercado
                </Link>
              </div>
            </>
          ) : (
            <>
              <div className="max-w-2xl space-y-3">
                <div className="inline-flex items-center gap-2 rounded-full border border-emerald-400/40 bg-emerald-500/15 px-3 py-1 text-xs font-bold text-emerald-300">
                  <Flame className="h-3.5 w-3.5" />
                  <span>TEMPORADA 2025 • DADOS DEMONSTRATIVOS</span>
                </div>
                <h1 className="font-display text-3xl font-extrabold tracking-tight text-white sm:text-5xl leading-[1.08]">
                  Escale craques. Domine o{" "}
                  <span className="fp-accent-text">gramado tático.</span>
                </h1>
                <p className="max-w-xl text-sm leading-relaxed text-slate-300 sm:text-base">
                  Comece com <strong className="text-amber-300">F$ 100,00</strong> cartoletas
                  virtuais, monte seu elenco no campo realista, dispute ligas privadas, desafios{" "}
                  <strong className="text-white">Modo X1</strong>, torneios mata-mata, palpites,
                  cartas colecionáveis e otimize escolhas com nosso{" "}
                  <strong className="text-emerald-300">Assistente de IA</strong>.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <Link
                  href="/login?tab=register"
                  className="fp-btn-primary inline-flex items-center gap-2 rounded-xl px-6 py-3.5 text-sm"
                >
                  Criar Meu Clube Grátis
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href="/login"
                  className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-slate-950/75 px-5 py-3.5 text-sm font-semibold text-white hover:border-emerald-400/50 transition"
                >
                  Entrar / Conta Demo
                </Link>
              </div>
            </>
          )}
        </div>
      </section>

      {/* Primary KPI Grid */}
      <section className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        <div className="fp-card p-4 sm:p-5">
          <div className="mb-2 flex items-center justify-between text-xs text-slate-400">
            <span>{u ? "Patrimônio Total" : "Orçamento Inicial"}</span>
            <Coins className="h-4 w-4 text-amber-400" />
          </div>
          <p className="font-display text-2xl font-extrabold text-amber-300 tabular-nums sm:text-3xl">
            {u ? formatCoins(u.patrimony.patrimony) : "F$ 100,00"}
          </p>
          <p className="mt-1 text-[11px] text-slate-400 tabular-nums">
            {u
              ? `Caixa: ${formatCoins(u.patrimony.budget)} • Elenco: ${formatCoins(u.patrimony.squadValue)}`
              : "Moedas virtuais sem valor real"}
          </p>
        </div>

        <div className="fp-card p-4 sm:p-5">
          <div className="mb-2 flex items-center justify-between text-xs text-slate-400">
            <span>{u ? "Última Pontuação" : "Atletas no Mercado"}</span>
            <TrendingUp className="h-4 w-4 text-emerald-400" />
          </div>
          <p className="font-display text-2xl font-extrabold text-emerald-400 tabular-nums sm:text-3xl">
            {u ? `${formatPoints(u.lastScore)}` : "84"}
          </p>
          <p className="mt-1 text-[11px] text-slate-400 tabular-nums">
            {u
              ? data.activeRound?.status === "live"
                ? `Parcial ao vivo: ${formatPoints(u.livePoints)} pts`
                : `Total temporada: ${formatPoints(u.totalPoints)} pts`
              : "12 clubes e 12 técnicos táticos"}
          </p>
        </div>

        <div className="fp-card p-4 sm:p-5">
          <div className="mb-2 flex items-center justify-between text-xs text-slate-400">
            <span>{u ? "Ranking Geral" : "Clubes Ativos"}</span>
            <Trophy className="h-4 w-4 text-sky-400" />
          </div>
          <p className="font-display text-2xl font-extrabold text-white tabular-nums sm:text-3xl">
            {u ? `#${u.rank}` : data.totalManagers}
          </p>
          <p className="mt-1 text-[11px] text-slate-400">
            {u ? `Entre ${u.totalManagers} técnicos ativos` : "Ligas públicas e privadas"}
          </p>
        </div>

        <div className="fp-card p-4 sm:p-5">
          <div className="mb-2 flex items-center justify-between text-xs text-slate-400">
            <span>Rodada Atual</span>
            <Radio
              className={`h-4 w-4 ${
                data.activeRound?.status === "live" ? "text-red-400 animate-pulse" : "text-emerald-400"
              }`}
            />
          </div>
          <p className="font-display text-2xl font-extrabold text-white tabular-nums sm:text-3xl">
            {data.activeRound ? `Rodada ${data.activeRound.number}` : "—"}
          </p>
          <p className="mt-1 text-[11px] text-slate-400">
            {data.activeRound?.status === "live"
              ? "Partidas em andamento"
              : data.activeRound
              ? `Fecha ${formatDateTimeBr(data.activeRound.marketClosesAt)}`
              : "Sem rodada aberta"}
          </p>
        </div>
      </section>

      {/* Matches of the Active Round */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 text-emerald-400" />
            <h2 className="font-display text-lg font-bold text-white">
              Jogos da {data.activeRound?.name ?? "Rodada"}
            </h2>
            <span className="rounded-md bg-slate-800 px-2 py-0.5 text-[10px] font-semibold text-amber-300">
              DEMO
            </span>
          </div>
          <Link
            href="/rodadas"
            className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-400 hover:text-emerald-300"
          >
            Ver calendário
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {data.matches.map((m) => (
            <div key={m.id} className="fp-card flex flex-col justify-between p-4">
              <div className="mb-3 flex items-center justify-between text-[11px] text-slate-400">
                <span className="truncate">{m.stadium}</span>
                {m.status === "live" ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-red-500/20 px-2 py-0.5 font-mono font-bold text-red-300">
                    <span className="h-1.5 w-1.5 rounded-full bg-red-500 animate-live-dot" />
                    {m.minute}&apos;
                  </span>
                ) : (
                  <span className="font-mono tabular-nums">{formatDateTimeBr(m.kickoffAt)}</span>
                )}
              </div>
              <div className="flex items-center justify-between gap-2">
                <div className="flex min-w-0 flex-1 items-center gap-2">
                  <ClubBadge
                    shortName={m.homeClub.shortName}
                    primaryColor={m.homeClub.primaryColor}
                    secondaryColor={m.homeClub.secondaryColor}
                    size={32}
                  />
                  <span className="truncate text-sm font-bold text-white">{m.homeClub.name}</span>
                </div>
                <div className="flex shrink-0 items-center gap-1.5 rounded-xl border border-slate-800 bg-slate-950/80 px-3 py-1.5 font-mono text-sm font-extrabold tabular-nums">
                  {m.status === "scheduled" ? (
                    <span className="text-slate-500">x</span>
                  ) : (
                    <>
                      <span className="text-white">{m.homeScore}</span>
                      <span className="text-slate-600">:</span>
                      <span className="text-white">{m.awayScore}</span>
                    </>
                  )}
                </div>
                <div className="flex min-w-0 flex-1 items-center justify-end gap-2">
                  <span className="truncate text-right text-sm font-bold text-white">
                    {m.awayClub.name}
                  </span>
                  <ClubBadge
                    shortName={m.awayClub.shortName}
                    primaryColor={m.awayClub.primaryColor}
                    secondaryColor={m.awayClub.secondaryColor}
                    size={32}
                  />
                </div>
              </div>
              <div className="mt-3 flex items-center justify-between border-t border-slate-800/80 pt-2.5 text-[10px] text-slate-400">
                <span className="inline-flex items-center gap-1">
                  {m.lineupConfirmed && <CheckCircle2 className="h-3 w-3 text-emerald-400" />}
                  {m.lineupConfirmed ? "Escalação confirmada (demo)" : "Prováveis em atualização"}
                </span>
                <Link href="/palpites" className="font-semibold text-emerald-400 hover:underline">
                  Palpitar
                </Link>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Main Analytics Split: Hot Market Risers + Ranking & History */}
      <section className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Market Risers */}
        <div className="fp-card p-5 xl:col-span-7">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="font-display text-lg font-bold text-white">
                Em Alta no Mercado
              </h2>
              <p className="text-xs text-slate-400">
                Clique em qualquer atleta para abrir o gráfico de valorização e scouts
              </p>
            </div>
            <Link
              href="/mercado"
              className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-400 hover:text-emerald-300"
            >
              Mercado completo
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="divide-y divide-slate-800/80">
            {data.topRisers.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setInspectPlayerId(p.id)}
                className="flex w-full items-center justify-between gap-3 py-3 text-left transition hover:bg-slate-800/35 rounded-xl px-2 -mx-2"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <PlayerAvatar
                    nickname={p.nickname}
                    position={p.position}
                    photoUrl={p.photoUrl}
                    clubShort={p.club.shortName}
                    clubColor={p.club.primaryColor}
                    clubSecondary={p.club.secondaryColor}
                    status={p.status}
                    size={42}
                  />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-white">{p.nickname}</p>
                    <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                      <span
                        className={`rounded border px-1.5 py-0 text-[9.5px] font-bold ${POSITION_META[p.position]?.color}`}
                      >
                        {p.position}
                      </span>
                      <span>Méd. {formatPoints(p.avgPoints)}</span>
                      <span>• Últ. {formatPoints(p.lastPoints)}</span>
                    </div>
                  </div>
                </div>
                <div className="shrink-0 text-right font-mono tabular-nums">
                  <p className="text-sm font-bold text-amber-300">{formatCoins(p.price)}</p>
                  <p className="text-xs font-semibold text-emerald-400">
                    ▲ {formatVariation(p.priceVariation)}
                  </p>
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Right Column: Ranking & User Score Chart */}
        <div className="space-y-6 xl:col-span-5">
          {chartData.length > 0 && (
            <div className="fp-card p-5">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="font-display text-base font-bold text-white">
                  Sua Evolução de Pontos
                </h2>
                <Link href="/perfil" className="text-xs font-semibold text-emerald-400 hover:underline">
                  Histórico
                </Link>
              </div>
              <div className="h-44 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={chartData}>
                    <defs>
                      <linearGradient id="dashPts" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#00e676" stopOpacity={0.38} />
                        <stop offset="95%" stopColor="#00e676" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                    <XAxis dataKey="rodada" stroke="#64748b" fontSize={11} />
                    <YAxis stroke="#64748b" fontSize={11} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#0e1520",
                        borderColor: "#253347",
                        borderRadius: "0.75rem",
                        fontSize: "12px",
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="Pontos"
                      stroke="#00e676"
                      strokeWidth={2.5}
                      fill="url(#dashPts)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          <div className="fp-card p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-white">Top Ranking Geral</h2>
              <Link
                href="/ligas"
                className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-400 hover:text-emerald-300"
              >
                Ligas
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
            <div className="space-y-2">
              {data.ranking.map((r) => (
                <div
                  key={r.id}
                  className={`flex items-center justify-between rounded-xl border px-3 py-2.5 ${
                    user?.id === r.id
                      ? "border-emerald-500/45 bg-emerald-500/10"
                      : "border-slate-800/80 bg-slate-900/45"
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span
                      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full font-mono text-xs font-black ${
                        r.rank === 1
                          ? "bg-amber-400 text-slate-950"
                          : r.rank === 2
                          ? "bg-slate-300 text-slate-950"
                          : r.rank === 3
                          ? "bg-amber-700 text-white"
                          : "bg-slate-800 text-slate-400"
                      }`}
                    >
                      {r.rank}
                    </span>
                    <UserCrestSvg config={r.crestConfig} size={30} />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-white">{r.clubName}</p>
                      <p className="truncate text-[10px] text-slate-400">{r.name}</p>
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
      </section>

      {/* Expansion Modules Showcase Grid */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-display text-lg font-bold text-white">
              Módulos Exclusivos Capelo FC
            </h2>
            <p className="text-xs text-slate-400">
              Todos integrados ao seu perfil, XP, ligas e banco de dados PostgreSQL
            </p>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {MODULES.map((m) => {
            const Icon = m.icon;
            return (
              <Link key={m.href} href={m.href} className="fp-card-interactive flex flex-col gap-3 p-4">
                <span className={`inline-flex h-10 w-10 items-center justify-center rounded-xl border ${m.accent}`}>
                  <Icon className="h-5 w-5" />
                </span>
                <div>
                  <h3 className="font-display text-sm font-bold text-white">{m.title}</h3>
                  <p className="mt-0.5 text-xs text-slate-400">{m.desc}</p>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Transparent Footer */}
      <footer className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800/80 bg-slate-950/60 px-5 py-3.5 text-xs text-slate-400">
        <div className="flex items-center gap-2">
          <Database className="h-4 w-4 text-amber-400 shrink-0" />
          <span>
            <strong className="text-slate-200">Aviso de Demonstração:</strong> Placares, estatísticas
            e preços exibidos são demonstrativos até a conexão de uma API oficial de futebol.
          </span>
        </div>
        <span className="text-[11px] text-slate-500">
          Capelo FC • Identidade visual original • Moedas F$ sem valor monetário
        </span>
      </footer>

      <PlayerDetailModal
        playerId={inspectPlayerId}
        onClose={() => setInspectPlayerId(null)}
      />
    </div>
  );
}
