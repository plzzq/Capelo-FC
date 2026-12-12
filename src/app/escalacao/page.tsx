"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Save,
  Brain,
  Trash2,
  Search,
  Crown,
  Lock,
  Loader2,
  BarChart3,
  PlusCircle,
  Check,
  ShieldCheck,
  AlertTriangle,
} from "lucide-react";
import { PitchView, type PitchPlayerData } from "@/components/PitchView";
import { PlayerAvatar } from "@/components/PlayerAvatar";
import { PlayerDetailModal } from "@/components/PlayerDetailModal";
import { useApp } from "@/components/AppProvider";
import { FORMATION_LIST, FORMATIONS, round2, type PitchSlot } from "@/lib/scoring";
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

interface MarketPlayer {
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
  minToAppreciate: number;
  tacticalStyle: string | null;
  coachBonusDesc: string | null;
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

// LAT slots accept ZAG players (and vice versa) because the API does not
// distinguish laterals from centre-backs at import time.
const SLOT_ACCEPTED_POSITIONS: Record<string, string[]> = {
  LAT: ["LAT", "ZAG"],
  ZAG: ["ZAG", "LAT"],
  GOL: ["GOL"],
  MEI: ["MEI"],
  ATA: ["ATA"],
  TEC: ["TEC"],
};

export default function LineupPage() {
  const { user, refreshSession, toast } = useApp();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);

  const [marketOpen, setMarketOpen] = useState(true);
  const [roundName, setRoundName] = useState("Rodada 12");
  const [roundStatus, setRoundStatus] = useState("open");
  const [formation, setFormation] = useState("4-3-3");
  const [captainId, setCaptainId] = useState<number | null>(null);
  const [patrimony, setPatrimony] = useState(100.0);
  const [slots, setSlots] = useState<Record<string, PitchPlayerData>>({});
  const [dirty, setDirty] = useState(false);

  const [players, setPlayers] = useState<MarketPlayer[]>([]);
  const [clubs, setClubs] = useState<Array<{ id: number; name: string; shortName: string }>>([]);
  const [selectedSlot, setSelectedSlot] = useState<PitchSlot>(FORMATIONS["4-3-3"].slots[0]);
  const [search, setSearch] = useState("");
  const [clubFilter, setClubFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("provavel");
  const [sortBy, setSortBy] = useState("avg_desc");
  const [inspectId, setInspectId] = useState<number | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const mRes = await fetch("/api/market", { cache: "no-store" });
      const mData = await mRes.json();
      setPlayers(mData.players ?? []);
      setClubs(mData.clubs ?? []);
      if (mData.activeRound) {
        setRoundName(mData.activeRound.name);
        setRoundStatus(mData.activeRound.status);
        setMarketOpen(mData.activeRound.status === "open");
      }

      if (user) {
        const lRes = await fetch("/api/lineup", { cache: "no-store" });
        if (lRes.ok) {
          const lData = await lRes.json();
          const form = FORMATIONS[lData.formation] ? lData.formation : "4-3-3";
          setFormation(form);
          setCaptainId(lData.captainPlayerId ?? null);
          setPatrimony(round2(lData.patrimony ?? 100));
          setMarketOpen(Boolean(lData.marketOpen));
          if (lData.round) {
            setRoundName(lData.round.name);
            setRoundStatus(lData.round.status);
          }
          const mapped: Record<string, PitchPlayerData> = {};
          for (const [k, v] of Object.entries(lData.slots ?? {}) as Array<[string, MarketPlayer & { roundPoints?: number }]>) {
            mapped[k] = {
              id: v.id,
              nickname: v.nickname,
              position: v.position,
              status: v.status,
              price: v.price,
              avgPoints: v.avgPoints,
              lastPoints: v.lastPoints,
              roundPoints: v.roundPoints ?? 0,
              photoUrl: v.photoUrl,
              clubShort: v.club.shortName,
              clubColor: v.club.primaryColor,
              tacticalStyle: v.tacticalStyle,
            };
          }
          setSlots(mapped);
          const firstEmpty = FORMATIONS[form].slots.find((s) => !mapped[s.key]);
          setSelectedSlot(firstEmpty ?? FORMATIONS[form].slots[0]);
          setDirty(false);
        }
      } else {
        setPatrimony(100.0);
      }
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const def = FORMATIONS[formation] ?? FORMATIONS["4-3-3"];
  const squadCost = useMemo(
    () => round2(Object.values(slots).reduce((sum, p) => sum + p.price, 0)),
    [slots]
  );
  const remaining = round2(patrimony - squadCost);
  const filledCount = def.slots.filter((s) => Boolean(slots[s.key])).length;
  const usedPlayerIds = useMemo(
    () => new Set(Object.values(slots).map((p) => p.id)),
    [slots]
  );
  const coachSlot = slots["TEC_1"];
  const captainPlayer = Object.values(slots).find((p) => p.id === captainId) ?? null;

  // Smart formation change preserving as many players by position as possible
  const handleFormationChange = (nextFormation: string) => {
    if (!marketOpen) {
      toast.error("Mercado fechado! Não é possível alterar a formação.");
      return;
    }
    const nextDef = FORMATIONS[nextFormation];
    if (!nextDef) return;
    const poolByPos: Record<string, PitchPlayerData[]> = {};
    for (const p of Object.values(slots)) {
      poolByPos[p.position] = [...(poolByPos[p.position] ?? []), p];
    }
    const nextSlots: Record<string, PitchPlayerData> = {};
    for (const s of nextDef.slots) {
      const accepted = SLOT_ACCEPTED_POSITIONS[s.position] ?? [s.position];
      let candidate: PitchPlayerData | undefined;
      for (const ap of accepted) {
        candidate = poolByPos[ap]?.shift();
        if (candidate) break;
      }
      if (candidate) nextSlots[s.key] = candidate;
    }
    setFormation(nextFormation);
    setSlots(nextSlots);
    const nextIds = new Set(Object.values(nextSlots).map((p) => p.id));
    if (captainId && !nextIds.has(captainId)) {
      setCaptainId(Object.values(nextSlots).find((p) => p.position !== "TEC")?.id ?? null);
    }
    setSelectedSlot(nextDef.slots.find((s) => !nextSlots[s.key]) ?? nextDef.slots[0]);
    setDirty(true);
  };

  const handleAssignPlayer = (player: MarketPlayer) => {
    if (!marketOpen) {
      toast.error("Mercado fechado para alterações.");
      return;
    }
    const currentInSlot = slots[selectedSlot.key];
    const maxAllowed = round2(remaining + (currentInSlot?.price ?? 0));
    if (player.price > maxAllowed + 0.001) {
      toast.error(
        `Saldo insuficiente! Faltam ${formatCoins(player.price - maxAllowed)} para escalar ${player.nickname}.`
      );
      return;
    }
    const next: Record<string, PitchPlayerData> = {
      ...slots,
      [selectedSlot.key]: {
        id: player.id,
        nickname: player.nickname,
        position: player.position,
        status: player.status,
        price: player.price,
        avgPoints: player.avgPoints,
        lastPoints: player.lastPoints,
        photoUrl: player.photoUrl,
        clubShort: player.club.shortName,
        clubColor: player.club.primaryColor,
        tacticalStyle: player.tacticalStyle,
      },
    };
    setSlots(next);
    if (!captainId && player.position !== "TEC") {
      setCaptainId(player.id);
    }
    setDirty(true);

    // Move focus smoothly to next empty slot
    const nextEmpty = def.slots.find((s) => s.key !== selectedSlot.key && !next[s.key]);
    if (nextEmpty) setSelectedSlot(nextEmpty);
  };

  const handleRemoveSlot = (slotKey: string) => {
    if (!marketOpen) return;
    const removed = slots[slotKey];
    const next = { ...slots };
    delete next[slotKey];
    setSlots(next);
    if (removed && captainId === removed.id) {
      setCaptainId(Object.values(next).find((p) => p.position !== "TEC")?.id ?? null);
    }
    const slotObj = def.slots.find((s) => s.key === slotKey);
    if (slotObj) setSelectedSlot(slotObj);
    setDirty(true);
  };

  const handleAutoFillAi = async () => {
    if (!marketOpen) return;
    setAiLoading(true);
    try {
      const res = await fetch(
        `/api/ai-assistant?formation=${encodeURIComponent(formation)}&strategy=equilibrada&budget=${patrimony}`,
        { cache: "no-store" }
      );
      const data = await res.json();
      if (!res.ok || !data.suggestedLineup) {
        toast.error("Não foi possível gerar escalação automática.");
        return;
      }
      const next: Record<string, PitchPlayerData> = {};
      for (const item of data.suggestedLineup.slots) {
        const p = item.player;
        next[item.slotKey] = {
          id: p.id,
          nickname: p.nickname,
          position: p.position,
          status: p.status,
          price: p.price,
          avgPoints: p.avgPoints,
          lastPoints: p.lastPoints,
          photoUrl: p.photoUrl,
          clubShort: p.clubShort,
          clubColor: p.clubColor,
          tacticalStyle: p.tacticalStyle,
        };
      }
      setSlots(next);
      setCaptainId(data.suggestedLineup.captain?.id ?? null);
      setDirty(true);
      toast.info("IA sugeriu o elenco ideal dentro do seu orçamento! Clique em Salvar para confirmar.");
    } finally {
      setAiLoading(false);
    }
  };

  const handleSave = async () => {
    if (!user) {
      toast.info("Faça login ou crie sua conta gratuita para salvar seu time!");
      return;
    }
    if (!marketOpen) {
      toast.error("Mercado fechado!");
      return;
    }
    setSaving(true);
    try {
      const payloadSlots: Record<string, number> = {};
      for (const s of def.slots) {
        if (slots[s.key]) payloadSlots[s.key] = slots[s.key].id;
      }
      const res = await fetch("/api/lineup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          formation,
          captainPlayerId: captainId,
          slots: payloadSlots,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Erro ao salvar escalação.");
        return;
      }
      setPatrimony(data.patrimony);
      setDirty(false);
      await refreshSession();
      toast.success(
        data.isComplete
          ? `Escalação ${formation} salva com sucesso! Saldo livre: ${formatCoins(data.budget)}.`
          : `Rascunho salvo (${data.slotsCount}/12 vagas). Complete seu time antes do fechamento!`
      );
    } finally {
      setSaving(false);
    }
  };

  const filteredCandidates = useMemo(() => {
    const pos = selectedSlot.position;
    const acceptedPositions = SLOT_ACCEPTED_POSITIONS[pos] ?? [pos];
    const q = search.trim().toLowerCase();
    const list = players.filter((p) => {
      if (!acceptedPositions.includes(p.position)) return false;
      if (clubFilter !== "ALL" && p.club.id !== Number(clubFilter)) return false;
      if (statusFilter !== "ALL" && p.status !== statusFilter) return false;
      if (
        q &&
        !p.nickname.toLowerCase().includes(q) &&
        !p.name.toLowerCase().includes(q) &&
        !p.club.shortName.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });

    switch (sortBy) {
      case "price_asc":
        return list.sort((a, b) => a.price - b.price);
      case "price_desc":
        return list.sort((a, b) => b.price - a.price);
      case "var_desc":
        return list.sort((a, b) => b.priceVariation - a.priceVariation);
      case "min_asc":
        return list.sort((a, b) => a.minToAppreciate - b.minToAppreciate);
      default:
        return list.sort((a, b) => b.avgPoints - a.avgPoints);
    }
  }, [players, selectedSlot.position, clubFilter, statusFilter, search, sortBy]);

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-emerald-400" />
      </div>
    );
  }

  const slotRefund = slots[selectedSlot.key]?.price ?? 0;

  return (
    <div className="space-y-5">
      {/* Top Status & Budget Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-white sm:text-3xl">
            Montagem do Time — {roundName}
          </h1>
          <p className="text-xs text-slate-400">
            Clique em uma posição no campo para escalar ou substituir. Passe o mouse sobre um titular para definir o Capitão (1,5x).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {marketOpen && (
            <>
              <button
                type="button"
                onClick={handleAutoFillAi}
                disabled={aiLoading}
                className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3.5 py-2.5 text-xs font-bold text-emerald-300 hover:bg-emerald-500/20 transition"
              >
                {aiLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Brain className="h-4 w-4" />}
                Auto-Escalar IA
              </button>
              <button
                type="button"
                onClick={() => {
                  setSlots({});
                  setCaptainId(null);
                  setDirty(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2.5 text-xs font-semibold text-slate-300 hover:border-red-500/50 hover:text-red-300 transition"
              >
                <Trash2 className="h-4 w-4" />
                Limpar
              </button>
              {user ? (
                <button
                  type="button"
                  onClick={handleSave}
                  disabled={saving}
                  className="fp-btn-primary inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-xs sm:text-sm"
                >
                  {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                  {dirty ? "Salvar Alterações" : "Escalação Salva"}
                </button>
              ) : (
                <Link
                  href="/login"
                  className="fp-btn-primary inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-xs sm:text-sm"
                >
                  Entrar para Salvar
                </Link>
              )}
            </>
          )}
        </div>
      </div>

      {!marketOpen && (
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-amber-500/35 bg-amber-500/10 px-4 py-3 text-xs text-amber-100">
          <div className="flex items-center gap-2.5">
            <Lock className="h-4 w-4 shrink-0 text-amber-400" />
            <span>
              <strong>Mercado fechado ({roundStatus === "live" ? "Rodada Ao Vivo" : "Aguardando jogos"}).</strong>{" "}
              Alterações estão bloqueadas até a abertura da próxima rodada.
            </span>
          </div>
          <Link href="/ao-vivo" className="shrink-0 font-bold text-amber-300 hover:underline">
            Acompanhar Ao Vivo →
          </Link>
        </div>
      )}

      {/* Compact Metric Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="fp-card px-4 py-3">
          <p className="text-[11px] text-slate-400">Caixa Disponível</p>
          <p
            className={`font-mono text-xl font-extrabold tabular-nums ${
              remaining < 0 ? "text-red-400" : "text-amber-300"
            }`}
          >
            {formatCoins(remaining)}
          </p>
        </div>
        <div className="fp-card px-4 py-3">
          <p className="text-[11px] text-slate-400">Valor do Elenco</p>
          <p className="font-mono text-xl font-extrabold text-white tabular-nums">
            {formatCoins(squadCost)}
          </p>
        </div>
        <div className="fp-card px-4 py-3">
          <p className="text-[11px] text-slate-400">Patrimônio Total</p>
          <p className="font-mono text-xl font-extrabold text-emerald-400 tabular-nums">
            {formatCoins(patrimony)}
          </p>
        </div>
        <div className="fp-card px-4 py-3">
          <p className="text-[11px] text-slate-400">Titulares + Técnico</p>
          <div className="flex items-baseline gap-2">
            <p className="font-mono text-xl font-extrabold text-white tabular-nums">
              {filledCount}/12
            </p>
            <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-800">
              <div
                style={{ width: `${Math.round((filledCount / 12) * 100)}%` }}
                className="h-full rounded-full bg-[#00e676] transition-all"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Main Split: Tactical Pitch + Contextual Market Drawer */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Left: Pitch & Tactical Controls */}
        <div className="space-y-4 xl:col-span-6">
          {/* Formation Pills */}
          <div className="flex flex-wrap items-center gap-1.5">
            {FORMATION_LIST.map((f) => (
              <button
                key={f.id}
                type="button"
                disabled={!marketOpen}
                onClick={() => handleFormationChange(f.id)}
                className={cn(
                  "rounded-xl border px-3 py-1.5 text-xs font-bold transition",
                  formation === f.id
                    ? "border-[#00e676] bg-[#00e676] text-slate-950"
                    : "border-slate-700/80 bg-slate-900/70 text-slate-300 hover:border-emerald-500/45"
                )}
              >
                {f.id}
              </button>
            ))}
          </div>

          <PitchView
            formation={formation}
            slots={slots}
            selectedSlotKey={selectedSlot.key}
            captainPlayerId={captainId}
            showLivePoints={roundStatus === "live"}
            interactive={marketOpen}
            onSlotClick={(s) => setSelectedSlot(s)}
            onRemoveSlot={handleRemoveSlot}
            onSetCaptain={(pid) => {
              setCaptainId(pid);
              setDirty(true);
            }}
          />

          {/* Captain & Tactical Coach Info Cards */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="fp-card flex items-center gap-3 p-3.5">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-400/15 text-amber-300 border border-amber-400/35">
                <Crown className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <p className="text-[10px] font-bold tracking-wider text-amber-300 uppercase">
                  Capitão (Bônus 1,5x)
                </p>
                <p className="truncate text-sm font-bold text-white">
                  {captainPlayer ? `${captainPlayer.nickname} (${captainPlayer.position})` : "Selecione um jogador"}
                </p>
              </div>
            </div>
            <div className="fp-card flex items-center gap-3 p-3.5">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-violet-500/15 text-violet-300 border border-violet-500/35">
                <ShieldCheck className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <p className="text-[10px] font-bold tracking-wider text-violet-300 uppercase">
                  Estilo do Técnico (máx. +2,0)
                </p>
                <p className="truncate text-sm font-bold text-white">
                  {coachSlot
                    ? `${coachSlot.nickname} • ${coachSlot.tacticalStyle ?? "equilibrado"}`
                    : "Escolha um técnico"}
                </p>
              </div>
            </div>
          </div>

          {Object.values(slots).some((p) => p.status && p.status !== "provavel") && (
            <div className="flex items-center gap-2 rounded-xl border border-rose-500/35 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-200">
              <AlertTriangle className="h-4 w-4 shrink-0 text-rose-400" />
              <span>
                Atenção: você possui atleta(s) marcado(s) como dúvida, suspenso ou lesionado no time titular.
              </span>
            </div>
          )}
        </div>

        {/* Right: Contextual Market Picker for Selected Slot */}
        <div className="fp-card flex flex-col p-4 sm:p-5 xl:col-span-6 xl:max-h-[780px]">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <span
                  className={`rounded-md border px-2 py-0.5 text-[11px] font-black ${POSITION_META[selectedSlot.position].color}`}
                >
                  {selectedSlot.position}
                </span>
                <h2 className="font-display text-lg font-bold text-white">
                  Escolher {POSITION_META[selectedSlot.position].label}
                </h2>
              </div>
              <p className="mt-0.5 text-[11px] text-slate-400 tabular-nums">
                Disponível para esta vaga:{" "}
                <strong className="text-amber-300">{formatCoins(round2(remaining + slotRefund))}</strong>
                {slotRefund > 0 && ` (inclui venda de ${slots[selectedSlot.key]?.nickname})`}
              </p>
            </div>
            {slots[selectedSlot.key] && marketOpen && (
              <button
                type="button"
                onClick={() => handleRemoveSlot(selectedSlot.key)}
                className="rounded-lg border border-red-500/40 bg-red-500/10 px-2.5 py-1 text-xs font-semibold text-red-300 hover:bg-red-500/20"
              >
                Vender {slots[selectedSlot.key]?.nickname}
              </button>
            )}
          </div>

          {/* Slot quick selector strip */}
          <div className="mb-3 flex gap-1.5 overflow-x-auto pb-1">
            {def.slots.map((s) => {
              const occupied = Boolean(slots[s.key]);
              const isSel = selectedSlot.key === s.key;
              return (
                <button
                  key={s.key}
                  type="button"
                  onClick={() => setSelectedSlot(s)}
                  className={cn(
                    "shrink-0 rounded-lg border px-2.5 py-1 text-[10px] font-bold transition",
                    isSel
                      ? "border-[#00e676] bg-emerald-500/20 text-emerald-200"
                      : occupied
                      ? "border-slate-700 bg-slate-800/80 text-slate-200"
                      : "border-dashed border-slate-700 text-slate-400 hover:text-white"
                  )}
                >
                  {s.label} {occupied ? "✓" : "•"}
                </button>
              );
            })}
          </div>

          {/* Filters */}
          <div className="mb-3 grid grid-cols-1 gap-2 sm:grid-cols-12">
            <div className="relative sm:col-span-5">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar atleta ou clube..."
                className="w-full rounded-xl border border-slate-700/80 bg-slate-950/70 py-2 pr-3 pl-8 text-xs text-white placeholder-slate-500 focus:border-[#00e676] focus:outline-none"
              />
            </div>
            <select
              value={clubFilter}
              onChange={(e) => setClubFilter(e.target.value)}
              className="rounded-xl border border-slate-700/80 bg-slate-950/80 px-2.5 py-2 text-xs text-slate-200 sm:col-span-2"
            >
              <option value="ALL">Clubes</option>
              {clubs.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.shortName}
                </option>
              ))}
            </select>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-xl border border-slate-700/80 bg-slate-950/80 px-2.5 py-2 text-xs text-slate-200 sm:col-span-2"
            >
              <option value="ALL">Status</option>
              <option value="provavel">Provável</option>
              <option value="duvida">Dúvida</option>
              <option value="suspenso">Suspenso</option>
              <option value="lesionado">Lesionado</option>
            </select>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="rounded-xl border border-slate-700/80 bg-slate-950/80 px-2.5 py-2 text-xs text-slate-200 sm:col-span-3"
            >
              <option value="avg_desc">Maior Média</option>
              <option value="price_asc">Menor Preço</option>
              <option value="price_desc">Maior Preço</option>
              <option value="var_desc">Valorização</option>
              <option value="min_asc">Fácil Valorizar</option>
            </select>
          </div>

          {/* Scrollable Candidate List */}
          <div className="flex-1 space-y-2 overflow-y-auto pr-1">
            {filteredCandidates.map((p) => {
              const isInThisSlot = slots[selectedSlot.key]?.id === p.id;
              const isElsewhere = usedPlayerIds.has(p.id) && !isInThisSlot;
              const canAfford = p.price <= round2(remaining + slotRefund) + 0.001;

              return (
                <div
                  key={p.id}
                  className={cn(
                    "flex items-center justify-between gap-3 rounded-xl border p-3 transition",
                    isInThisSlot
                      ? "border-emerald-500/50 bg-emerald-500/10"
                      : "border-slate-800/90 bg-slate-900/55 hover:border-slate-700"
                  )}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <PlayerAvatar
                      nickname={p.nickname}
                      position={p.position}
                      photoUrl={p.photoUrl}
                      clubShort={p.club.shortName}
                      clubColor={p.club.primaryColor}
                      clubSecondary={p.club.secondaryColor}
                      clubLogoUrl={p.club.logoUrl}
                      status={p.status}
                      size={44}
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <p className="truncate text-sm font-bold text-white">{p.nickname}</p>
                        <span
                          className={`rounded border px-1.5 py-0 text-[9px] font-semibold ${STATUS_META[p.status]?.badge}`}
                        >
                          {STATUS_META[p.status]?.label}
                        </span>
                      </div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[11px] text-slate-400 tabular-nums">
                        <span>Méd. <strong className="text-emerald-300">{formatPoints(p.avgPoints)}</strong></span>
                        <span>Últ. {formatPoints(p.lastPoints)}</span>
                        <span>Val. ≥ {formatPoints(p.minToAppreciate)}</span>
                        {p.nextFixture && (
                          <span className="text-slate-300">{p.nextFixture.label}</span>
                        )}
                      </div>
                      {p.position === "TEC" && p.tacticalStyle && (
                        <p className="mt-0.5 text-[10px] text-violet-300">
                          Estilo {p.tacticalStyle} • {p.coachBonusDesc}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <div className="text-right font-mono tabular-nums">
                      <p className="text-xs font-extrabold text-amber-300">{formatCoins(p.price)}</p>
                      <p
                        className={`text-[10px] font-semibold ${
                          p.priceVariation >= 0 ? "text-emerald-400" : "text-red-400"
                        }`}
                      >
                        {formatVariation(p.priceVariation)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setInspectId(p.id)}
                      title="Ver histórico e scouts"
                      className="rounded-lg border border-slate-700 bg-slate-900 p-2 text-slate-300 hover:border-sky-400/50 hover:text-sky-300"
                    >
                      <BarChart3 className="h-3.5 w-3.5" />
                    </button>
                    {isInThisSlot ? (
                      <span className="inline-flex items-center gap-1 rounded-xl bg-emerald-500/20 px-3 py-2 text-xs font-bold text-emerald-300">
                        <Check className="h-3.5 w-3.5" />
                        No time
                      </span>
                    ) : (
                      <button
                        type="button"
                        disabled={!marketOpen || isElsewhere || !canAfford}
                        onClick={() => handleAssignPlayer(p)}
                        className={cn(
                          "inline-flex items-center gap-1 rounded-xl px-3 py-2 text-xs font-bold transition",
                          isElsewhere
                            ? "bg-slate-800 text-slate-500 cursor-not-allowed"
                            : !canAfford
                            ? "border border-red-500/30 bg-red-500/10 text-red-300 cursor-not-allowed"
                            : "fp-btn-primary"
                        )}
                      >
                        <PlusCircle className="h-3.5 w-3.5" />
                        {isElsewhere ? "Escalado" : !canAfford ? "Caro" : "Escalar"}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
            {filteredCandidates.length === 0 && (
              <div className="py-12 text-center text-sm text-slate-400">
                Nenhum atleta encontrado com esses filtros. Tente alterar o status para &ldquo;Todos&rdquo;.
              </div>
            )}
          </div>
        </div>
      </div>

      <PlayerDetailModal
        playerId={inspectId}
        onClose={() => setInspectId(null)}
      />
    </div>
  );
}
