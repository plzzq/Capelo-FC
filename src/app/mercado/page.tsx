"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Search,
  BarChart3,
  GitCompare,
  TrendingUp,
  TrendingDown,
  X,
  Loader2,
  Shield,
  Sparkles,
} from "lucide-react";
import { PlayerAvatar } from "@/components/PlayerAvatar";
import { PlayerDetailModal } from "@/components/PlayerDetailModal";
import {
  cn,
  formatCoins,
  formatPoints,
  formatVariation,
  POSITION_META,
  STATUS_META,
  type PlayerPosition,
  type PlayerStatus,
} from "@/lib/utils";
import type { PlayerStatsSummary } from "@/db/schema";

interface MarketRow {
  id: number;
  name: string;
  nickname: string;
  position: PlayerPosition;
  status: PlayerStatus;
  photoUrl: string | null;
  price: number;
  priceVariation: number;
  avgPoints: number;
  lastPoints: number;
  gamesPlayed: number;
  minToAppreciate: number;
  valueIndex: number;
  tacticalStyle: string | null;
  coachBonusDesc: string | null;
  statsSummary: PlayerStatsSummary;
  club: {
    id: number;
    name: string;
    shortName: string;
    primaryColor: string;
    secondaryColor: string;
    logoUrl?: string | null;
  };
  nextFixture: { isHome: boolean; oppShort: string; label: string } | null;
}

const POS_TABS = ["ALL", "GOL", "LAT", "ZAG", "MEI", "ATA", "TEC"] as const;

export default function MarketPage() {
  const [players, setPlayers] = useState<MarketRow[]>([]);
  const [clubs, setClubs] = useState<Array<{ id: number; name: string; shortName: string }>>([]);
  const [loading, setLoading] = useState(true);

  const [position, setPosition] = useState<string>("ALL");
  const [clubId, setClubId] = useState<string>("ALL");
  const [status, setStatus] = useState<string>("ALL");
  const [search, setSearch] = useState("");
  const [maxPrice, setMaxPrice] = useState(25);
  const [sortBy, setSortBy] = useState("avg_desc");

  const [inspectId, setInspectId] = useState<number | null>(null);
  const [compareIds, setCompareIds] = useState<number[]>([]);
  const [compareOpen, setCompareOpen] = useState(false);

  useEffect(() => {
    fetch("/api/market", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        setPlayers(d.players ?? []);
        setClubs(d.clubs ?? []);
      })
      .finally(() => setLoading(false));
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const rows = players.filter((p) => {
      if (position !== "ALL" && p.position !== position) return false;
      if (clubId !== "ALL" && p.club.id !== Number(clubId)) return false;
      if (status !== "ALL" && p.status !== status) return false;
      if (p.price > maxPrice) return false;
      if (
        q &&
        !p.name.toLowerCase().includes(q) &&
        !p.nickname.toLowerCase().includes(q) &&
        !p.club.name.toLowerCase().includes(q) &&
        !p.club.shortName.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });

    switch (sortBy) {
      case "price_desc":
        return [...rows].sort((a, b) => b.price - a.price);
      case "price_asc":
        return [...rows].sort((a, b) => a.price - b.price);
      case "last_desc":
        return [...rows].sort((a, b) => b.lastPoints - a.lastPoints);
      case "var_desc":
        return [...rows].sort((a, b) => b.priceVariation - a.priceVariation);
      case "var_asc":
        return [...rows].sort((a, b) => a.priceVariation - b.priceVariation);
      case "value_desc":
        return [...rows].sort((a, b) => b.valueIndex - a.valueIndex);
      case "min_asc":
        return [...rows].sort((a, b) => a.minToAppreciate - b.minToAppreciate);
      default:
        return [...rows].sort((a, b) => b.avgPoints - a.avgPoints);
    }
  }, [players, position, clubId, status, search, maxPrice, sortBy]);

  const topAvg = useMemo(() => [...players].sort((a, b) => b.avgPoints - a.avgPoints)[0], [players]);
  const topRise = useMemo(() => [...players].sort((a, b) => b.priceVariation - a.priceVariation)[0], [players]);
  const topValue = useMemo(
    () => [...players].filter((p) => p.status === "provavel").sort((a, b) => b.valueIndex - a.valueIndex)[0],
    [players]
  );

  const toggleCompare = (id: number) => {
    setCompareIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 3) return [...prev.slice(1), id];
      return [...prev, id];
    });
  };

  const comparedPlayers = players.filter((p) => compareIds.includes(p.id));

  const applyPreset = (preset: "all" | "bargains" | "profit" | "coaches") => {
    setSearch("");
    setClubId("ALL");
    if (preset === "all") {
      setPosition("ALL");
      setStatus("ALL");
      setMaxPrice(25);
      setSortBy("avg_desc");
    } else if (preset === "bargains") {
      setPosition("ALL");
      setStatus("provavel");
      setMaxPrice(8.5);
      setSortBy("value_desc");
    } else if (preset === "profit") {
      setPosition("ALL");
      setStatus("provavel");
      setMaxPrice(25);
      setSortBy("min_asc");
    } else {
      setPosition("TEC");
      setStatus("ALL");
      setMaxPrice(25);
      setSortBy("avg_desc");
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
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-white sm:text-3xl">
            Mercado Avançado de Atletas
          </h1>
          <p className="text-xs text-slate-400">
            Histórico de preços, mínimo para valorizar, filtros inteligentes e comparação lado a lado
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/ia"
            className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3.5 py-2 text-xs font-bold text-emerald-300 hover:bg-emerald-500/20"
          >
            <Sparkles className="h-3.5 w-3.5" />
            Sugestões da IA
          </Link>
          <Link
            href="/escalacao"
            className="fp-btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs"
          >
            <Shield className="h-3.5 w-3.5" />
            Ir para Escalação
          </Link>
        </div>
      </div>

      {/* Market Highlights */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {topAvg && (
          <button
            type="button"
            onClick={() => setInspectId(topAvg.id)}
            className="fp-card-interactive flex items-center justify-between p-4 text-left"
          >
            <div>
              <p className="text-[10px] font-bold tracking-wider text-emerald-400 uppercase">
                Maior Média
              </p>
              <p className="font-display text-lg font-extrabold text-white">{topAvg.nickname}</p>
              <p className="text-xs text-slate-400">{topAvg.club.name} • {formatCoins(topAvg.price)}</p>
            </div>
            <span className="font-mono text-2xl font-black text-emerald-400 tabular-nums">
              {formatPoints(topAvg.avgPoints)}
            </span>
          </button>
        )}
        {topRise && (
          <button
            type="button"
            onClick={() => setInspectId(topRise.id)}
            className="fp-card-interactive flex items-center justify-between p-4 text-left"
          >
            <div>
              <p className="text-[10px] font-bold tracking-wider text-amber-300 uppercase">
                Maior Valorização
              </p>
              <p className="font-display text-lg font-extrabold text-white">{topRise.nickname}</p>
              <p className="text-xs text-slate-400">{topRise.club.name} • {formatCoins(topRise.price)}</p>
            </div>
            <span className="font-mono text-xl font-black text-emerald-400 tabular-nums">
              ▲ {formatVariation(topRise.priceVariation)}
            </span>
          </button>
        )}
        {topValue && (
          <button
            type="button"
            onClick={() => setInspectId(topValue.id)}
            className="fp-card-interactive flex items-center justify-between p-4 text-left"
          >
            <div>
              <p className="text-[10px] font-bold tracking-wider text-sky-300 uppercase">
                Melhor Custo-Benefício
              </p>
              <p className="font-display text-lg font-extrabold text-white">{topValue.nickname}</p>
              <p className="text-xs text-slate-400">{topValue.club.name} • {formatCoins(topValue.price)}</p>
            </div>
            <span className="font-mono text-xl font-black text-sky-300 tabular-nums">
              {topValue.valueIndex.toFixed(2)} pts/F$
            </span>
          </button>
        )}
      </div>

      {/* Filters Card */}
      <div className="fp-card space-y-4 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5">
            {POS_TABS.map((pos) => (
              <button
                key={pos}
                type="button"
                onClick={() => setPosition(pos)}
                className={cn(
                  "rounded-lg border px-3 py-1.5 text-xs font-bold transition",
                  position === pos
                    ? "border-[#00e676] bg-[#00e676] text-slate-950"
                    : "border-slate-800 bg-slate-900/80 text-slate-300 hover:border-slate-600"
                )}
              >
                {pos === "ALL" ? "Todos" : pos}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap gap-1.5 text-[11px]">
            <button
              type="button"
              onClick={() => applyPreset("bargains")}
              className="rounded-lg border border-sky-500/30 bg-sky-500/10 px-2.5 py-1 font-semibold text-sky-300 hover:bg-sky-500/20"
            >
              Bons e Baratos
            </button>
            <button
              type="button"
              onClick={() => applyPreset("profit")}
              className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 font-semibold text-emerald-300 hover:bg-emerald-500/20"
            >
              Para Valorizar
            </button>
            <button
              type="button"
              onClick={() => applyPreset("coaches")}
              className="rounded-lg border border-violet-500/30 bg-violet-500/10 px-2.5 py-1 font-semibold text-violet-300 hover:bg-violet-500/20"
            >
              Técnicos Táticos
            </button>
            <button
              type="button"
              onClick={() => applyPreset("all")}
              className="rounded-lg border border-slate-700 px-2.5 py-1 text-slate-300 hover:text-white"
            >
              Resetar
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-12">
          <div className="relative lg:col-span-4">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-500" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar jogador ou clube..."
              className="w-full rounded-xl border border-slate-700/80 bg-slate-950/70 py-2.5 pr-3 pl-9 text-xs text-white focus:border-[#00e676] focus:outline-none"
            />
          </div>
          <select
            value={clubId}
            onChange={(e) => setClubId(e.target.value)}
            className="rounded-xl border border-slate-700/80 bg-slate-950/80 px-3 py-2.5 text-xs text-slate-200 lg:col-span-2"
          >
            <option value="ALL">Todos os clubes</option>
            {clubs.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="rounded-xl border border-slate-700/80 bg-slate-950/80 px-3 py-2.5 text-xs text-slate-200 lg:col-span-2"
          >
            <option value="ALL">Todos os status</option>
            <option value="provavel">Provável</option>
            <option value="duvida">Dúvida</option>
            <option value="suspenso">Suspenso</option>
            <option value="lesionado">Lesionado</option>
          </select>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="rounded-xl border border-slate-700/80 bg-slate-950/80 px-3 py-2.5 text-xs text-slate-200 lg:col-span-2"
          >
            <option value="avg_desc">Maior média</option>
            <option value="last_desc">Última pontuação</option>
            <option value="price_desc">Mais caros</option>
            <option value="price_asc">Mais baratos</option>
            <option value="var_desc">Maior valorização</option>
            <option value="var_asc">Maior desvalorização</option>
            <option value="value_desc">Custo-benefício</option>
            <option value="min_asc">Menor mín. p/ valorizar</option>
          </select>
          <div className="flex flex-col justify-center lg:col-span-2">
            <div className="flex justify-between text-[10px] text-slate-400">
              <span>Preço máx.</span>
              <span className="font-mono font-bold text-amber-300">F$ {maxPrice.toFixed(0)}</span>
            </div>
            <input
              type="range"
              min={4}
              max={25}
              step={0.5}
              value={maxPrice}
              onChange={(e) => setMaxPrice(Number(e.target.value))}
              className="mt-1 accent-[#00e676]"
            />
          </div>
        </div>
      </div>

      {/* Floating Comparison Bar */}
      {compareIds.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-sky-500/40 bg-sky-950/50 px-4 py-3 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <GitCompare className="h-4 w-4 text-sky-400" />
            <span className="font-bold text-white">Comparador ({compareIds.length}/3):</span>
            {comparedPlayers.map((cp) => (
              <span
                key={cp.id}
                className="inline-flex items-center gap-1 rounded-full bg-slate-900 px-2.5 py-1 text-slate-200 border border-slate-700"
              >
                {cp.nickname}
                <button type="button" onClick={() => toggleCompare(cp.id)}>
                  <X className="h-3 w-3 text-slate-400 hover:text-white" />
                </button>
              </span>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setCompareIds([])}
              className="text-slate-300 hover:text-white"
            >
              Limpar
            </button>
            <button
              type="button"
              disabled={compareIds.length < 2}
              onClick={() => setCompareOpen(true)}
              className="fp-btn-primary rounded-xl px-4 py-1.5 text-xs"
            >
              Comparar Agora
            </button>
          </div>
        </div>
      )}

      {/* Results Table */}
      <div className="fp-card overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3 text-xs text-slate-400">
          <span>
            Exibindo <strong className="text-white">{filtered.length}</strong> de {players.length}{" "}
            registros
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] text-left text-xs">
            <thead className="border-b border-slate-800 bg-slate-950/60 text-[10px] font-bold tracking-wider text-slate-400 uppercase">
              <tr>
                <th className="px-4 py-3">Atleta</th>
                <th className="px-3 py-3">Pos.</th>
                <th className="px-3 py-3">Status</th>
                <th className="px-3 py-3">Confronto</th>
                <th className="px-3 py-3 text-right">Preço</th>
                <th className="px-3 py-3 text-right">Var.</th>
                <th className="px-3 py-3 text-right">Média</th>
                <th className="px-3 py-3 text-right">Última</th>
                <th className="px-3 py-3 text-right">Mín. Val.</th>
                <th className="px-4 py-3 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {filtered.map((p) => {
                const isComp = compareIds.includes(p.id);
                return (
                  <tr key={p.id} className="transition hover:bg-slate-800/30">
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => setInspectId(p.id)}
                        className="flex items-center gap-3 text-left"
                      >
                        <PlayerAvatar
                          nickname={p.nickname}
                          position={p.position}
                          photoUrl={p.photoUrl}
                          clubShort={p.club.shortName}
                          clubColor={p.club.primaryColor}
                          clubSecondary={p.club.secondaryColor}
                          clubLogoUrl={p.club.logoUrl}
                          status={p.status}
                          size={38}
                        />
                        <div>
                          <p className="font-bold text-white hover:text-emerald-300">{p.nickname}</p>
                          <p className="text-[11px] text-slate-400">
                            {p.club.name}
                            {p.tacticalStyle ? ` • ${p.tacticalStyle}` : ""}
                          </p>
                        </div>
                      </button>
                    </td>
                    <td className="px-3 py-3">
                      <span
                        className={`rounded-md border px-2 py-0.5 text-[10px] font-bold ${POSITION_META[p.position]?.color}`}
                      >
                        {p.position}
                      </span>
                    </td>
                    <td className="px-3 py-3">
                      <span
                        className={`rounded-md border px-2 py-0.5 text-[10px] font-semibold ${STATUS_META[p.status]?.badge}`}
                      >
                        {STATUS_META[p.status]?.label}
                      </span>
                    </td>
                    <td className="px-3 py-3 font-mono text-[11px] text-slate-300">
                      {p.nextFixture?.label ?? "—"}
                    </td>
                    <td className="px-3 py-3 text-right font-mono font-bold text-amber-300 tabular-nums">
                      {formatCoins(p.price)}
                    </td>
                    <td className="px-3 py-3 text-right font-mono font-semibold tabular-nums">
                      <span
                        className={`inline-flex items-center gap-0.5 ${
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
                    </td>
                    <td className="px-3 py-3 text-right font-mono font-extrabold text-emerald-400 tabular-nums">
                      {formatPoints(p.avgPoints)}
                    </td>
                    <td className="px-3 py-3 text-right font-mono text-slate-200 tabular-nums">
                      {formatPoints(p.lastPoints)}
                    </td>
                    <td className="px-3 py-3 text-right font-mono text-sky-300 tabular-nums">
                      {formatPoints(p.minToAppreciate)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setInspectId(p.id)}
                          className="rounded-lg border border-slate-700 bg-slate-900 p-1.5 text-slate-300 hover:border-emerald-400/50 hover:text-emerald-300"
                          title="Histórico e scouts"
                        >
                          <BarChart3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleCompare(p.id)}
                          className={cn(
                            "rounded-lg border px-2 py-1 text-[10px] font-bold transition",
                            isComp
                              ? "border-sky-400 bg-sky-500/20 text-sky-200"
                              : "border-slate-700 bg-slate-900 text-slate-300 hover:border-sky-500/40"
                          )}
                        >
                          {isComp ? "Sel." : "Comparar"}
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Side-by-Side Comparison Modal */}
      {compareOpen && comparedPlayers.length >= 2 && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-black/75 backdrop-blur-xs" onClick={() => setCompareOpen(false)} />
          <div className="relative z-10 max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-2xl border border-slate-700 bg-[#101722] p-6 shadow-2xl">
            <div className="mb-5 flex items-center justify-between">
              <h3 className="font-display text-xl font-extrabold text-white">
                Comparador de Jogadores
              </h3>
              <button
                type="button"
                onClick={() => setCompareOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
              {comparedPlayers.map((p) => (
                <div
                  key={p.id}
                  className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4 space-y-3"
                >
                  <div className="flex items-center gap-3">
                    <PlayerAvatar
                      nickname={p.nickname}
                      position={p.position}
                      photoUrl={p.photoUrl}
                      clubShort={p.club.shortName}
                      clubColor={p.club.primaryColor}
                      clubSecondary={p.club.secondaryColor}
                      clubLogoUrl={p.club.logoUrl}
                      status={p.status}
                      size={48}
                    />
                    <div className="min-w-0">
                      <p className="truncate font-display text-base font-extrabold text-white">
                        {p.nickname}
                      </p>
                      <p className="text-[11px] text-slate-400">
                        {p.position} • {p.club.shortName}
                      </p>
                    </div>
                  </div>
                  <div className="space-y-1.5 text-xs tabular-nums">
                    {[
                      { l: "Preço", v: formatCoins(p.price), c: "text-amber-300" },
                      { l: "Variação", v: formatVariation(p.priceVariation), c: p.priceVariation >= 0 ? "text-emerald-400" : "text-red-400" },
                      { l: "Média", v: formatPoints(p.avgPoints), c: "text-emerald-400 font-bold" },
                      { l: "Última", v: formatPoints(p.lastPoints), c: "text-white" },
                      { l: "Mín. p/ valorizar", v: formatPoints(p.minToAppreciate), c: "text-sky-300" },
                      { l: "Custo-benefício", v: `${p.valueIndex.toFixed(2)}`, c: "text-sky-200" },
                      { l: "Gols / Assist.", v: `${p.statsSummary.goals} / ${p.statsSummary.assists}`, c: "text-white" },
                      { l: "Desarmes", v: `${p.statsSummary.tackles}`, c: "text-white" },
                      { l: "Fin. Defendidas", v: `${p.statsSummary.shotsSaved}`, c: "text-white" },
                      { l: "Cartões (CA/CV)", v: `${p.statsSummary.yellowCards} / ${p.statsSummary.redCards}`, c: "text-rose-300" },
                    ].map((row) => (
                      <div key={row.l} className="flex justify-between border-b border-slate-800/70 py-1">
                        <span className="text-slate-400">{row.l}</span>
                        <span className={`font-mono ${row.c}`}>{row.v}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      <PlayerDetailModal
        playerId={inspectId}
        onClose={() => setInspectId(null)}
      />
    </div>
  );
}
