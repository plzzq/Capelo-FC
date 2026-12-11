"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Sparkles,
  PackageOpen,
  ArrowUpCircle,
  Repeat,
  ShieldCheck,
  Check,
  X,
  Loader2,
} from "lucide-react";
import { useApp } from "@/components/AppProvider";
import { cn, formatCoins, getPositionAvatar } from "@/lib/utils";

interface CardDef {
  id: number;
  title: string;
  subtitle: string;
  position: string;
  clubLabel: string;
  rarity: "comum" | "rara" | "epica" | "lendaria";
  isHistoric: boolean;
  ratingDisplay: number;
  imageUrl: string | null;
  accentColor: string;
  lore: string;
}

interface OwnedCard {
  id: number;
  cardId: number;
  visualTier: number;
  copies: number;
  forTrade: boolean;
  card: CardDef;
  owner?: { id: string; name: string; clubName: string };
}

interface TradeItem {
  id: number;
  status: string;
  note: string | null;
  isIncoming: boolean;
  sender?: { id: string; name: string; clubName: string };
  receiver?: { id: string; name: string; clubName: string };
  senderCard?: CardDef;
  receiverCard?: CardDef;
}

const RARITY_STYLES = {
  comum: { label: "Comum", border: "border-slate-600/80", badge: "bg-slate-700 text-slate-100", bg: "from-slate-900 to-slate-950" },
  rara: { label: "Rara", border: "border-sky-500/65", badge: "bg-sky-500/20 text-sky-300", bg: "from-sky-950/80 to-slate-950" },
  epica: { label: "Épica", border: "border-purple-500/75", badge: "bg-purple-500/20 text-purple-300", bg: "from-purple-950/80 to-slate-950" },
  lendaria: { label: "Lendária", border: "border-amber-400/85", badge: "bg-amber-400/20 text-amber-300", bg: "from-amber-950/70 via-slate-900 to-slate-950" },
};

const TIER_LABELS = ["", "Nível 1 • Base", "Nível 2 • Foil", "Nível 3 • Prismática"];

export default function CardsPage() {
  const { user, refreshSession, toast } = useApp();
  const [tab, setTab] = useState<"album" | "catalog" | "trades">("album");
  const [rarityFilter, setRarityFilter] = useState("all");
  const [catalog, setCatalog] = useState<CardDef[]>([]);
  const [myAlbum, setMyAlbum] = useState<OwnedCard[]>([]);
  const [marketTrades, setMarketTrades] = useState<OwnedCard[]>([]);
  const [myTrades, setMyTrades] = useState<TradeItem[]>([]);
  const [packCost, setPackCost] = useState(4);
  const [evolveCost, setEvolveCost] = useState(3);
  const [opening, setOpening] = useState(false);
  const [pulled, setPulled] = useState<CardDef[] | null>(null);
  const [offerCardId, setOfferCardId] = useState<number | "">("");
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    const res = await fetch("/api/cards", { cache: "no-store" });
    if (res.ok) {
      const d = await res.json();
      setCatalog(d.catalog ?? []);
      setMyAlbum((d.myAlbum ?? []).filter((uc: OwnedCard) => uc.copies > 0));
      setMarketTrades(d.marketTrades ?? []);
      setMyTrades(d.myTrades ?? []);
      setPackCost(d.packCost ?? 4);
      setEvolveCost(d.evolveCost ?? 3);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load, user?.id]);

  const handleOpenPack = async () => {
    if (!user) return toast.info("Faça login para abrir pacotes de cartas.");
    setOpening(true);
    try {
      const res = await fetch("/api/cards", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "open_pack" }),
      });
      const d = await res.json();
      if (!res.ok) return toast.error(d.error);
      setPulled(d.pulled);
      toast.success(d.message);
      await load();
      await refreshSession();
    } finally {
      setOpening(false);
    }
  };

  const handleEvolve = async (userCardId: number) => {
    const res = await fetch("/api/cards", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "evolve", userCardId }),
    });
    const d = await res.json();
    if (!res.ok) return toast.error(d.error);
    toast.success(d.message);
    await load();
    await refreshSession();
  };

  const handleToggleTrade = async (userCardId: number) => {
    const res = await fetch("/api/cards", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "toggle_trade", userCardId }),
    });
    const d = await res.json();
    if (res.ok) {
      toast.info(d.forTrade ? "Carta marcada como disponível para troca!" : "Carta retirada da lista de trocas.");
      await load();
    }
  };

  const handleProposeTrade = async (receiverUserCardId: number) => {
    if (!user) return toast.info("Faça login para propor trocas.");
    const chosen = offerCardId || myAlbum[0]?.id;
    if (!chosen) return toast.error("Você precisa ter pelo menos 1 carta no álbum para oferecer.");
    const res = await fetch("/api/cards", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "propose_trade",
        senderUserCardId: Number(chosen),
        receiverUserCardId,
      }),
    });
    const d = await res.json();
    if (!res.ok) return toast.error(d.error);
    toast.success(d.message);
    await load();
  };

  const handleRespondTrade = async (tradeId: number, decision: "accepted" | "declined" | "cancelled") => {
    const res = await fetch("/api/cards", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "respond_trade", tradeId, decision }),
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

  const ownedIds = new Set(myAlbum.map((a) => a.cardId));

  const filterFn = (c: CardDef) => {
    if (rarityFilter === "all") return true;
    if (rarityFilter === "historic") return c.isHistoric;
    return c.rarity === rarityFilter;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-white sm:text-3xl">
            Álbum de Cartas Colecionáveis
          </h1>
          <p className="text-xs text-slate-400">
            Colecione craques e lendas históricas, evolua o acabamento visual (Base → Foil → Prismática) e troque com amigos
          </p>
        </div>
        <button
          type="button"
          onClick={handleOpenPack}
          disabled={opening}
          className="fp-btn-primary inline-flex items-center gap-2 rounded-xl px-5 py-3 text-xs sm:text-sm"
        >
          {opening ? <Loader2 className="h-4 w-4 animate-spin" /> : <PackageOpen className="h-4 w-4" />}
          Abrir Pacote (3 Cartas • {formatCoins(packCost)})
        </button>
      </div>

      {/* Strict Fair Play Notice */}
      <div className="flex items-center gap-2.5 rounded-2xl border border-emerald-500/30 bg-emerald-500/8 px-4 py-3 text-xs text-emerald-100">
        <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-400" />
        <span>
          <strong>Jogo Limpo Garantido:</strong> Todas as cartas são 100% cosméticas e colecionáveis.
          Elas não oferecem bônus competitivos nem alteram estatísticas reais das partidas.
        </span>
      </div>

      {/* Freshly Opened Pack Showcase */}
      {pulled && (
        <div className="rounded-2xl border border-amber-400/50 bg-gradient-to-br from-amber-950/40 via-[#101824] to-emerald-950/40 p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="flex items-center gap-2 font-display text-lg font-extrabold text-amber-300">
              <Sparkles className="h-5 w-5" />
              Cartas Sorteadas no Pacote!
            </h2>
            <button
              type="button"
              onClick={() => setPulled(null)}
              className="rounded-lg p-1 text-slate-300 hover:bg-white/10"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            {pulled.map((c, idx) => {
              const st = RARITY_STYLES[c.rarity];
              return (
                <div
                  key={`${c.id}-${idx}`}
                  className={`fp-card-foil relative overflow-hidden rounded-2xl border-2 bg-gradient-to-b p-4 ${st.border} ${st.bg}`}
                >
                  <div className="mb-2 flex items-center justify-between text-[10px] font-bold">
                    <span className={`rounded-md px-2 py-0.5 uppercase ${st.badge}`}>{st.label}</span>
                    <span className="font-mono text-base font-black text-white">{c.ratingDisplay}</span>
                  </div>
                  <div className="mx-auto my-2 h-32 w-32 overflow-hidden rounded-xl border border-white/15 bg-black/40">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={c.imageUrl || getPositionAvatar(c.position)}
                      alt={c.title}
                      className="h-full w-full object-cover object-top"
                    />
                  </div>
                  <p className="text-center font-display text-base font-extrabold text-white">{c.title}</p>
                  <p className="text-center text-[11px] text-slate-300">{c.position} • {c.clubLabel}</p>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Tabs & Filter */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-1.5">
          {[
            { id: "album", label: `Meu Álbum (${myAlbum.length}/${catalog.length})` },
            { id: "catalog", label: "Catálogo Completo" },
            { id: "trades", label: `Centro de Trocas (${marketTrades.length})` },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id as typeof tab)}
              className={cn(
                "rounded-xl border px-3.5 py-2 text-xs font-bold transition",
                tab === t.id
                  ? "border-[#00e676] bg-[#00e676] text-slate-950"
                  : "border-slate-800 bg-slate-900 text-slate-300 hover:border-slate-600"
              )}
            >
              {t.label}
            </button>
          ))}
        </div>

        {tab !== "trades" && (
          <div className="flex flex-wrap gap-1.5 text-[11px]">
            {[
              { id: "all", label: "Todas" },
              { id: "lendaria", label: "Lendárias" },
              { id: "epica", label: "Épicas" },
              { id: "rara", label: "Raras" },
              { id: "comum", label: "Comuns" },
              { id: "historic", label: "Históricas" },
            ].map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setRarityFilter(f.id)}
                className={cn(
                  "rounded-lg border px-2.5 py-1 font-semibold",
                  rarityFilter === f.id
                    ? "border-amber-400 bg-amber-400/15 text-amber-200"
                    : "border-slate-800 bg-slate-900 text-slate-400 hover:text-white"
                )}
              >
                {f.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* MY ALBUM */}
      {tab === "album" && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {myAlbum
            .filter((uc) => filterFn(uc.card))
            .map((uc) => {
              const st = RARITY_STYLES[uc.card.rarity];
              return (
                <div
                  key={uc.id}
                  className={cn(
                    "relative flex flex-col justify-between overflow-hidden rounded-2xl border-2 bg-gradient-to-b p-4",
                    st.border,
                    st.bg,
                    uc.visualTier === 2 && "fp-card-foil",
                    uc.visualTier === 3 && "fp-card-prismatic"
                  )}
                >
                  <div>
                    <div className="mb-2 flex items-center justify-between">
                      <span className={`rounded-md px-2 py-0.5 text-[10px] font-black uppercase ${st.badge}`}>
                        {st.label}
                      </span>
                      <span className="rounded-md bg-black/50 px-2 py-0.5 font-mono text-[10px] font-bold text-white">
                        ×{uc.copies}
                      </span>
                    </div>
                    <div className="relative mx-auto my-2 aspect-square w-full max-w-[180px] overflow-hidden rounded-xl border border-white/15 bg-black/50">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={uc.card.imageUrl || getPositionAvatar(uc.card.position)}
                        alt={uc.card.title}
                        className="h-full w-full object-cover object-top"
                      />
                      <span className="absolute top-2 left-2 rounded-lg bg-black/75 px-2 py-0.5 font-mono text-sm font-black text-white">
                        {uc.card.ratingDisplay}
                      </span>
                      <span className="absolute right-2 bottom-2 rounded bg-black/80 px-1.5 py-0.5 text-[10px] font-bold text-emerald-300">
                        {uc.card.position} • {uc.card.clubLabel}
                      </span>
                    </div>
                    <h3 className="mt-2 text-center font-display text-base font-extrabold text-white">
                      {uc.card.title}
                    </h3>
                    <p className="text-center text-[10px] text-amber-200/85">
                      {TIER_LABELS[uc.visualTier]}
                    </p>
                    <p className="mt-1.5 text-center text-[11px] leading-snug text-slate-400">
                      {uc.card.lore}
                    </p>
                  </div>

                  <div className="mt-4 flex gap-2">
                    <button
                      type="button"
                      disabled={uc.visualTier >= 3}
                      onClick={() => handleEvolve(uc.id)}
                      className="flex flex-1 items-center justify-center gap-1 rounded-xl border border-emerald-500/40 bg-emerald-500/12 py-1.5 text-[11px] font-bold text-emerald-200 hover:bg-emerald-500/22 disabled:opacity-40"
                    >
                      <ArrowUpCircle className="h-3.5 w-3.5" />
                      {uc.visualTier >= 3
                        ? "Máximo"
                        : uc.copies >= 2
                        ? "Evoluir (1 cópia)"
                        : `Evoluir (${formatCoins(evolveCost)})`}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggleTrade(uc.id)}
                      className={cn(
                        "rounded-xl border px-2.5 py-1.5 text-[11px] font-bold",
                        uc.forTrade
                          ? "border-sky-400 bg-sky-500/20 text-sky-200"
                          : "border-slate-700 bg-slate-900 text-slate-300 hover:text-white"
                      )}
                      title="Marcar para troca"
                    >
                      <Repeat className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          {myAlbum.length === 0 && (
            <div className="fp-card col-span-full p-10 text-center text-sm text-slate-400">
              {user
                ? "Seu álbum ainda está vazio. Clique em Abrir Pacote acima para começar sua coleção!"
                : "Entre na sua conta para visualizar e colecionar cartas."}
            </div>
          )}
        </div>
      )}

      {/* FULL CATALOG */}
      {tab === "catalog" && (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {catalog.filter(filterFn).map((c) => {
            const owned = ownedIds.has(c.id);
            const st = RARITY_STYLES[c.rarity];
            return (
              <div
                key={c.id}
                className={cn(
                  "rounded-2xl border bg-gradient-to-b p-3.5 transition",
                  st.border,
                  st.bg,
                  !owned && "opacity-55 grayscale-[45%]"
                )}
              >
                <div className="mb-2 flex items-center justify-between text-[10px]">
                  <span className={`rounded px-1.5 py-0.5 font-bold uppercase ${st.badge}`}>
                    {c.isHistoric ? "Histórica" : st.label}
                  </span>
                  <span className="font-mono font-bold text-white">
                    {owned ? "OBTIDA ✓" : "BLOQUEADA"}
                  </span>
                </div>
                <div className="mx-auto my-2 aspect-square w-full max-w-[140px] overflow-hidden rounded-xl border border-white/10 bg-black/50">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={c.imageUrl || getPositionAvatar(c.position)}
                    alt={c.title}
                    className="h-full w-full object-cover object-top"
                  />
                </div>
                <p className="truncate text-center font-display text-sm font-extrabold text-white">
                  {c.title}
                </p>
                <p className="truncate text-center text-[10px] text-slate-400">{c.subtitle}</p>
              </div>
            );
          })}
        </div>
      )}

      {/* TRADES CENTER */}
      {tab === "trades" && (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
          <div className="space-y-4 xl:col-span-7">
            <div className="fp-card flex flex-wrap items-center justify-between gap-3 p-4 text-xs">
              <span className="font-bold text-white">Sua carta oferecida na troca:</span>
              <select
                value={offerCardId}
                onChange={(e) => setOfferCardId(e.target.value ? Number(e.target.value) : "")}
                className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
              >
                {myAlbum.length === 0 && <option value="">Sem cartas disponíveis</option>}
                {myAlbum.map((uc) => (
                  <option key={uc.id} value={uc.id}>
                    {uc.card.title} ({uc.card.rarity} • ×{uc.copies})
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {marketTrades.map((mt) => (
                <div key={mt.id} className="fp-card flex items-center justify-between gap-3 p-4">
                  <div className="flex items-center gap-3 min-w-0">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={mt.card.imageUrl || getPositionAvatar(mt.card.position)}
                      alt={mt.card.title}
                      className="h-12 w-12 rounded-xl object-cover object-top border border-slate-700"
                    />
                    <div className="min-w-0">
                      <p className="truncate font-bold text-white text-sm">{mt.card.title}</p>
                      <p className="text-[10px] text-slate-400 uppercase">
                        {mt.card.rarity} • {mt.owner?.clubName}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleProposeTrade(mt.id)}
                    className="fp-btn-primary shrink-0 rounded-xl px-3 py-1.5 text-xs"
                  >
                    Propor
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="fp-card h-fit space-y-3 p-5 xl:col-span-5">
            <h3 className="font-display text-base font-bold text-white">Minhas Propostas</h3>
            {myTrades.length === 0 ? (
              <p className="py-8 text-center text-xs text-slate-400">
                Nenhuma proposta de troca ativa no momento.
              </p>
            ) : (
              myTrades.map((t) => (
                <div key={t.id} className="rounded-xl border border-slate-800 bg-slate-900/60 p-3 text-xs space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-white">
                      {t.senderCard?.title} ⇄ {t.receiverCard?.title}
                    </span>
                    <span className="rounded bg-slate-800 px-2 py-0.5 text-[10px] uppercase text-amber-300">
                      {t.status}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400">
                    De {t.sender?.clubName} para {t.receiver?.clubName}
                  </p>
                  {t.status === "pending" && (
                    <div className="flex justify-end gap-2">
                      {t.isIncoming ? (
                        <>
                          <button
                            type="button"
                            onClick={() => handleRespondTrade(t.id, "declined")}
                            className="inline-flex items-center gap-1 rounded-lg bg-red-500/15 px-2.5 py-1 text-red-300"
                          >
                            <X className="h-3 w-3" /> Recusar
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRespondTrade(t.id, "accepted")}
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-500 px-2.5 py-1 font-bold text-slate-950"
                          >
                            <Check className="h-3 w-3" /> Aceitar
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleRespondTrade(t.id, "cancelled")}
                          className="text-slate-400 hover:text-red-300"
                        >
                          Cancelar proposta
                        </button>
                      )}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
