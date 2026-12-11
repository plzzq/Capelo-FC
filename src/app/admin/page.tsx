"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ShieldAlert,
  Calendar,
  Activity,
  Users,
  Store,
  Trophy,
  Lock,
  Plus,
  Trash2,
  RefreshCw,
  CheckCircle2,
  Loader2,
  Building2,
} from "lucide-react";
import { useApp } from "@/components/AppProvider";
import { calculatePlayerPoints } from "@/lib/scoring";
import { cn, formatCoins, formatDateTimeBr, formatPoints } from "@/lib/utils";
import type { FootballProviderStatus } from "@/lib/football-api";

interface AdminData {
  users: Array<{
    id: string;
    name: string;
    email: string;
    role: string;
    clubName: string;
    budget: number;
    level: number;
    isSuspended: boolean;
  }>;
  clubs: Array<{
    id: number;
    name: string;
    shortName: string;
    city: string;
    stadium: string;
    primaryColor: string;
    strengthAttack: number;
    strengthDefense: number;
  }>;
  players: Array<{
    id: number;
    clubId: number;
    name: string;
    nickname: string;
    position: string;
    status: string;
    price: number;
    avgPoints: number;
  }>;
  rounds: Array<{
    id: number;
    number: number;
    name: string;
    monthLabel: string;
    status: string;
    marketClosesAt: string;
    autoCloseEnabled: boolean;
  }>;
  selectedRoundId: number | null;
  matches: Array<{
    id: number;
    homeClubId: number;
    awayClubId: number;
    homeScore: number;
    awayScore: number;
    status: string;
    minute: number;
    lineupConfirmed: boolean;
  }>;
  roundStats: Array<{
    playerId: number;
    goals: number;
    assists: number;
    shotsSaved: number;
    tackles: number;
    saves: number;
    penaltiesSaved: number;
    goalsConceded: number;
    yellowCards: number;
    redCards: number;
    fouls: number;
    adminAdjustment: number;
    adminNote: string | null;
    calculatedPoints: number;
  }>;
  leagues: Array<{
    id: number;
    name: string;
    type: string;
    inviteCode: string;
    isActive: boolean;
  }>;
  auditLogs: Array<{
    id: number;
    actorEmail: string;
    action: string;
    entityType: string;
    entityId: string;
    createdAt: string;
    afterData: unknown;
  }>;
  securityAlerts: Array<{
    id: number;
    severity: string;
    ruleCode: string;
    description: string;
    status: string;
    createdAt: string;
  }>;
  provider: FootballProviderStatus;
}

const TABS = [
  { id: "rounds", label: "Rodadas & Mercado", icon: Calendar },
  { id: "stats", label: "Scouts & Correções", icon: Activity },
  { id: "players", label: "Jogadores", icon: Store },
  { id: "clubs", label: "Clubes", icon: Building2 },
  { id: "users", label: "Usuários", icon: Users },
  { id: "leagues", label: "Ligas", icon: Trophy },
  { id: "security", label: "Segurança & API", icon: Lock },
] as const;

export default function AdminPage() {
  const { user, refreshSession, toast, loading: authLoading } = useApp();
  const [tab, setTab] = useState<(typeof TABS)[number]["id"]>("rounds");
  const [roundId, setRoundId] = useState<number | null>(null);
  const [data, setData] = useState<AdminData | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  // Add player form
  const [newP, setNewP] = useState({
    clubId: 1,
    name: "",
    nickname: "",
    position: "ATA",
    status: "provavel",
    price: 7.5,
    shirtNumber: 19,
  });
  const [playerQuery, setPlayerQuery] = useState("");

  // Add club form
  const [newClub, setNewClub] = useState({
    name: "",
    shortName: "",
    city: "",
    stadium: "",
    primaryColor: "#00a859",
    strengthAttack: 75,
    strengthDefense: 75,
  });

  // Stats editor form
  const [statPlayerId, setStatPlayerId] = useState<number>(0);
  const [scout, setScout] = useState({
    goals: 0,
    assists: 0,
    shotsSaved: 0,
    tackles: 0,
    saves: 0,
    penaltiesSaved: 0,
    goalsConceded: 0,
    yellowCards: 0,
    redCards: 0,
    fouls: 0,
    adminAdjustment: 0,
    adminNote: "",
  });

  const load = useCallback(async (rid?: number | null) => {
    const qs = rid ? `?roundId=${rid}` : "";
    const res = await fetch(`/api/admin${qs}`, { cache: "no-store" });
    if (res.ok) {
      const json: AdminData = await res.json();
      setData(json);
      if (json.selectedRoundId && !rid) setRoundId(json.selectedRoundId);
      if (json.clubs[0]) setNewP((p) => ({ ...p, clubId: p.clubId || json.clubs[0].id }));
      if (json.players[0]) setStatPlayerId((prev) => prev || json.players[0].id);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    if (user?.role === "admin") {
      void load(roundId);
    } else if (!authLoading) {
      setLoading(false);
    }
  }, [user?.role, authLoading, load, roundId]);

  useEffect(() => {
    if (!data || !statPlayerId) return;
    const existing = data.roundStats.find((s) => s.playerId === statPlayerId);
    if (existing) {
      setScout({
        goals: existing.goals,
        assists: existing.assists,
        shotsSaved: existing.shotsSaved,
        tackles: existing.tackles,
        saves: existing.saves,
        penaltiesSaved: existing.penaltiesSaved,
        goalsConceded: existing.goalsConceded,
        yellowCards: existing.yellowCards,
        redCards: existing.redCards,
        fouls: existing.fouls,
        adminAdjustment: existing.adminAdjustment,
        adminNote: existing.adminNote || "",
      });
    } else {
      setScout({
        goals: 0,
        assists: 0,
        shotsSaved: 0,
        tackles: 0,
        saves: 0,
        penaltiesSaved: 0,
        goalsConceded: 0,
        yellowCards: 0,
        redCards: 0,
        fouls: 0,
        adminAdjustment: 0,
        adminNote: "",
      });
    }
  }, [data, statPlayerId]);

  const sendAdmin = async (payload: Record<string, unknown>) => {
    setBusy(true);
    try {
      const res = await fetch("/api/admin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || "Erro administrativo.");
        return false;
      }
      toast.success(json.message || "Operação concluída!");
      await load(roundId);
      await refreshSession();
      return true;
    } finally {
      setBusy(false);
    }
  };

  if (authLoading || loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-emerald-400" />
      </div>
    );
  }

  if (!user || user.role !== "admin" || !data) {
    return (
      <div className="fp-card mx-auto max-w-md space-y-4 p-8 text-center">
        <ShieldAlert className="mx-auto h-10 w-10 text-amber-400" />
        <h1 className="font-display text-2xl font-extrabold text-white">Acesso Restrito</h1>
        <p className="text-sm text-slate-400">
          Esta área é exclusiva para administradores autenticados. Entre com a conta admin de demonstração na tela de login para explorar.
        </p>
        <Link href="/login" className="fp-btn-primary inline-flex rounded-xl px-6 py-2.5 text-xs">
          Ir para Login
        </Link>
      </div>
    );
  }

  const clubMap = new Map(data.clubs.map((c) => [c.id, c]));
  const selectedStatPlayer = data.players.find((p) => p.id === statPlayerId);
  const previewScore = selectedStatPlayer
    ? calculatePlayerPoints(selectedStatPlayer.position, scout)
    : 0;
  const filteredPlayers = data.players.filter(
    (p) =>
      !playerQuery.trim() ||
      p.nickname.toLowerCase().includes(playerQuery.toLowerCase()) ||
      p.position.toLowerCase().includes(playerQuery.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="rounded-full border border-amber-400/40 bg-amber-400/15 px-2.5 py-0.5 text-[10px] font-bold text-amber-300 uppercase">
            Console Administrativo Auditado
          </span>
          <h1 className="mt-1 font-display text-2xl font-extrabold text-white sm:text-3xl">
            Painel Administrativo Capelo FC
          </h1>
          <p className="text-xs text-slate-400">
            Todas as alterações são registradas automaticamente em logs de auditoria com carimbo de data/hora
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {TABS.map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={cn(
                "inline-flex shrink-0 items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-bold transition",
                tab === t.id
                  ? "border-[#00e676] bg-[#00e676] text-slate-950"
                  : "border-slate-800 bg-slate-900 text-slate-300 hover:border-slate-600"
              )}
            >
              <Icon className="h-3.5 w-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* 1. ROUNDS & MARKET */}
      {tab === "rounds" && (
        <div className="space-y-5">
          <div className="flex justify-end">
            <button
              type="button"
              disabled={busy}
              onClick={() => void sendAdmin({ action: "create_round", monthLabel: "Julho" })}
              className="fp-btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs"
            >
              <Plus className="h-4 w-4" />
              Criar Próxima Rodada
            </button>
          </div>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {data.rounds.map((r) => (
              <div key={r.id} className="fp-card space-y-3 p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="font-display text-base font-extrabold text-white">
                      {r.name} • {r.monthLabel}
                    </h3>
                    <p className="text-[11px] text-slate-400">
                      Fecha: {formatDateTimeBr(r.marketClosesAt)} • Auto: {r.autoCloseEnabled ? "Sim" : "Não"}
                    </p>
                  </div>
                  <span className="rounded-md bg-slate-800 px-2.5 py-1 text-[10px] font-bold uppercase text-emerald-300">
                    {r.status}
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void sendAdmin({ action: "update_round", roundId: r.id, status: "open", autoCloseEnabled: false })}
                    className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-bold text-emerald-300"
                  >
                    Abrir Mercado
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void sendAdmin({ action: "update_round", roundId: r.id, status: "closed" })}
                    className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-2.5 py-1 text-[11px] font-bold text-amber-300"
                  >
                    Fechar Mercado
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void sendAdmin({ action: "update_round", roundId: r.id, status: "live" })}
                    className="rounded-lg border border-red-500/40 bg-red-500/10 px-2.5 py-1 text-[11px] font-bold text-red-300"
                  >
                    Colocar Ao Vivo
                  </button>
                  {r.status !== "finished" && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void sendAdmin({ action: "update_round", roundId: r.id, status: "finished" })}
                      className="rounded-lg bg-rose-500 px-2.5 py-1 text-[11px] font-bold text-white"
                    >
                      Finalizar & Valorizar
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 2. SCOUTS & SCORE CORRECTIONS */}
      {tab === "stats" && (
        <div className="fp-card space-y-5 p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-3">
              <select
                value={roundId ?? ""}
                onChange={(e) => setRoundId(Number(e.target.value))}
                className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
              >
                {data.rounds.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name} ({r.status})
                  </option>
                ))}
              </select>
              <select
                value={statPlayerId}
                onChange={(e) => setStatPlayerId(Number(e.target.value))}
                className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
              >
                {data.players
                  .filter((p) => p.position !== "TEC")
                  .map((p) => (
                    <option key={p.id} value={p.id}>
                      [{p.position}] {p.nickname} ({clubMap.get(p.clubId)?.shortName})
                    </option>
                  ))}
              </select>
            </div>
            <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/12 px-4 py-2 text-right">
              <p className="text-[10px] font-bold text-emerald-300 uppercase">Pontuação Calculada</p>
              <p className="font-mono text-2xl font-black text-white tabular-nums">
                {formatPoints(previewScore)} pts
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            {[
              { k: "goals", l: "Gols (+8)" },
              { k: "assists", l: "Assistências (+5)" },
              { k: "shotsSaved", l: "Fin. Def. (+1,2)" },
              { k: "tackles", l: "Desarmes (+1,5)" },
              { k: "saves", l: "Defesas (+1)" },
              { k: "penaltiesSaved", l: "Pên. Def. (+7)" },
              { k: "goalsConceded", l: "Gols Sofr. (-2*)" },
              { k: "yellowCards", l: "Amarelo (-1)" },
              { k: "redCards", l: "Vermelho (-3)" },
              { k: "fouls", l: "Faltas (-0,5)" },
            ].map((field) => (
              <div key={field.k}>
                <label className="mb-1 block text-[11px] text-slate-400">{field.l}</label>
                <input
                  type="number"
                  min={0}
                  max={25}
                  value={scout[field.k as keyof typeof scout] as number}
                  onChange={(e) =>
                    setScout({ ...scout, [field.k]: Math.max(0, Number(e.target.value)) })
                  }
                  className="w-full rounded-xl border border-slate-700 bg-slate-950/70 px-3 py-2 font-mono text-sm text-white"
                />
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
            <div className="sm:col-span-3">
              <label className="mb-1 block text-xs font-semibold text-amber-300">
                Correção Manual (pts)
              </label>
              <input
                type="number"
                step={0.5}
                min={-20}
                max={20}
                value={scout.adminAdjustment}
                onChange={(e) => setScout({ ...scout, adminAdjustment: Number(e.target.value) })}
                className="w-full rounded-xl border border-amber-500/40 bg-slate-950 px-3 py-2 font-mono text-sm text-amber-300"
              />
            </div>
            <div className="sm:col-span-6">
              <label className="mb-1 block text-xs text-slate-300">
                Justificativa da Correção (registrada na auditoria)
              </label>
              <input
                type="text"
                value={scout.adminNote}
                onChange={(e) => setScout({ ...scout, adminNote: e.target.value })}
                placeholder="Ex.: Revisão de súmula oficial após VAR..."
                className="w-full rounded-xl border border-slate-700 bg-slate-950/70 px-3 py-2 text-xs text-white"
              />
            </div>
            <div className="flex items-end sm:col-span-3">
              <button
                type="button"
                disabled={busy || !roundId || !statPlayerId}
                onClick={() =>
                  void sendAdmin({
                    action: "upsert_stats",
                    roundId,
                    playerId: statPlayerId,
                    ...scout,
                  })
                }
                className="fp-btn-primary w-full rounded-xl py-2.5 text-xs"
              >
                Salvar & Recalcular Ligas
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 3. PLAYERS */}
      {tab === "players" && (
        <div className="space-y-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const ok = await sendAdmin({ action: "create_player", ...newP });
              if (ok) setNewP({ ...newP, name: "", nickname: "" });
            }}
            className="fp-card grid grid-cols-2 gap-3 p-4 sm:grid-cols-12"
          >
            <input
              type="text"
              required
              placeholder="Nome completo"
              value={newP.name}
              onChange={(e) => setNewP({ ...newP, name: e.target.value })}
              className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white sm:col-span-3"
            />
            <input
              type="text"
              required
              placeholder="Apelido"
              value={newP.nickname}
              onChange={(e) => setNewP({ ...newP, nickname: e.target.value })}
              className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white sm:col-span-2"
            />
            <select
              value={newP.clubId}
              onChange={(e) => setNewP({ ...newP, clubId: Number(e.target.value) })}
              className="rounded-xl border border-slate-700 bg-slate-950 px-2 py-2 text-xs text-white sm:col-span-2"
            >
              {data.clubs.map((c) => (
                <option key={c.id} value={c.id}>{c.shortName}</option>
              ))}
            </select>
            <select
              value={newP.position}
              onChange={(e) => setNewP({ ...newP, position: e.target.value })}
              className="rounded-xl border border-slate-700 bg-slate-950 px-2 py-2 text-xs text-white sm:col-span-1"
            >
              {["GOL", "LAT", "ZAG", "MEI", "ATA", "TEC"].map((p) => (
                <option key={p} value={p}>{p}</option>
              ))}
            </select>
            <input
              type="number"
              step={0.1}
              min={1}
              max={35}
              value={newP.price}
              onChange={(e) => setNewP({ ...newP, price: Number(e.target.value) })}
              className="rounded-xl border border-slate-700 bg-slate-950 px-2 py-2 font-mono text-xs text-amber-300 sm:col-span-2"
            />
            <button type="submit" disabled={busy} className="fp-btn-primary rounded-xl py-2 text-xs sm:col-span-2">
              + Adicionar
            </button>
          </form>

          <div className="fp-card p-4 space-y-3">
            <input
              type="text"
              value={playerQuery}
              onChange={(e) => setPlayerQuery(e.target.value)}
              placeholder="Filtrar atleta por nome ou posição..."
              className="w-full max-w-sm rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
            />
            <div className="max-h-[460px] overflow-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-800 text-[10px] text-slate-400 uppercase">
                  <tr>
                    <th className="py-2">Atleta</th>
                    <th className="py-2">Clube</th>
                    <th className="py-2">Pos.</th>
                    <th className="py-2">Status</th>
                    <th className="py-2">Preço (F$)</th>
                    <th className="py-2 text-right">Remover</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {filteredPlayers.slice(0, 40).map((p) => (
                    <tr key={p.id}>
                      <td className="py-2 font-bold text-white">{p.nickname}</td>
                      <td className="py-2 text-slate-300">{clubMap.get(p.clubId)?.shortName}</td>
                      <td className="py-2 text-slate-300">{p.position}</td>
                      <td className="py-2">
                        <select
                          value={p.status}
                          onChange={(e) =>
                            void sendAdmin({ action: "update_player", playerId: p.id, status: e.target.value })
                          }
                          className="rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-[11px] text-white"
                        >
                          <option value="provavel">Provável</option>
                          <option value="duvida">Dúvida</option>
                          <option value="suspenso">Suspenso</option>
                          <option value="lesionado">Lesionado</option>
                        </select>
                      </td>
                      <td className="py-2 font-mono text-amber-300">
                        <button
                          type="button"
                          onClick={() => {
                            const val = window.prompt(`Novo preço para ${p.nickname} (F$):`, String(p.price));
                            if (val && Number.isFinite(Number(val))) {
                              void sendAdmin({ action: "update_player", playerId: p.id, price: Number(val) });
                            }
                          }}
                          className="underline decoration-dotted hover:text-white"
                        >
                          {formatCoins(p.price)}
                        </button>
                      </td>
                      <td className="py-2 text-right">
                        <button
                          type="button"
                          onClick={() => void sendAdmin({ action: "delete_player", playerId: p.id })}
                          className="rounded-lg p-1 text-slate-500 hover:bg-red-500/10 hover:text-red-300"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 4. CLUBS */}
      {tab === "clubs" && (
        <div className="space-y-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const ok = await sendAdmin({ action: "create_club", ...newClub });
              if (ok) setNewClub({ ...newClub, name: "", shortName: "", city: "", stadium: "" });
            }}
            className="fp-card grid grid-cols-2 gap-3 p-4 sm:grid-cols-12"
          >
            <input
              type="text"
              required
              placeholder="Nome do clube"
              value={newClub.name}
              onChange={(e) => setNewClub({ ...newClub, name: e.target.value })}
              className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white sm:col-span-3"
            />
            <input
              type="text"
              required
              maxLength={4}
              placeholder="Sigla (VAS)"
              value={newClub.shortName}
              onChange={(e) => setNewClub({ ...newClub, shortName: e.target.value.toUpperCase() })}
              className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs uppercase text-white sm:col-span-2"
            />
            <input
              type="text"
              required
              placeholder="Cidade"
              value={newClub.city}
              onChange={(e) => setNewClub({ ...newClub, city: e.target.value })}
              className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white sm:col-span-2"
            />
            <input
              type="text"
              required
              placeholder="Estádio"
              value={newClub.stadium}
              onChange={(e) => setNewClub({ ...newClub, stadium: e.target.value })}
              className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white sm:col-span-2"
            />
            <input
              type="color"
              value={newClub.primaryColor}
              onChange={(e) => setNewClub({ ...newClub, primaryColor: e.target.value })}
              className="h-9 w-full rounded-lg border border-slate-700 bg-transparent sm:col-span-1"
            />
            <button type="submit" disabled={busy} className="fp-btn-primary rounded-xl py-2 text-xs sm:col-span-2">
              Cadastrar
            </button>
          </form>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {data.clubs.map((c) => (
              <div key={c.id} className="fp-card flex items-center justify-between p-4 text-xs">
                <div>
                  <p className="font-display text-sm font-extrabold text-white">
                    {c.name} ({c.shortName})
                  </p>
                  <p className="text-slate-400">{c.stadium} • {c.city}</p>
                </div>
                <span className="font-mono text-[11px] text-emerald-300">
                  A{c.strengthAttack}/D{c.strengthDefense}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 5. USERS */}
      {tab === "users" && (
        <div className="fp-card overflow-x-auto p-4">
          <table className="w-full min-w-[640px] text-left text-xs">
            <thead className="border-b border-slate-800 text-[10px] text-slate-400 uppercase">
              <tr>
                <th className="py-2">Técnico / E-mail</th>
                <th className="py-2">Clube</th>
                <th className="py-2">Caixa Livre</th>
                <th className="py-2">Permissão</th>
                <th className="py-2 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {data.users.map((u) => (
                <tr key={u.id}>
                  <td className="py-2.5">
                    <p className="font-bold text-white">{u.name}</p>
                    <p className="text-[10px] text-slate-400">{u.email}</p>
                  </td>
                  <td className="py-2.5 text-slate-200">{u.clubName}</td>
                  <td className="py-2.5 font-mono text-amber-300">{formatCoins(u.budget)}</td>
                  <td className="py-2.5">
                    <select
                      value={u.role}
                      disabled={u.id === user.id}
                      onChange={(e) =>
                        void sendAdmin({ action: "update_user", userId: u.id, role: e.target.value })
                      }
                      className="rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-[11px] text-white"
                    >
                      <option value="user">user</option>
                      <option value="admin">admin</option>
                    </select>
                  </td>
                  <td className="py-2.5 text-right">
                    <button
                      type="button"
                      disabled={u.id === user.id}
                      onClick={() =>
                        void sendAdmin({
                          action: "update_user",
                          userId: u.id,
                          isSuspended: !u.isSuspended,
                        })
                      }
                      className={`rounded-lg border px-2.5 py-1 text-[10px] font-bold ${
                        u.isSuspended
                          ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300"
                          : "border-red-500/40 bg-red-500/10 text-red-300"
                      }`}
                    >
                      {u.isSuspended ? "Reativar" : "Suspender"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* 6. LEAGUES */}
      {tab === "leagues" && (
        <div className="fp-card space-y-2.5 p-5">
          {data.leagues.map((l) => (
            <div key={l.id} className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-900/50 px-4 py-3 text-xs">
              <div>
                <p className="font-bold text-white">{l.name}</p>
                <p className="text-[11px] text-slate-400">
                  {l.type} • Código: <span className="font-mono text-emerald-300">{l.inviteCode}</span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => void sendAdmin({ action: "toggle_league", leagueId: l.id })}
                className={`rounded-lg border px-3 py-1 text-[11px] font-bold ${
                  l.isActive
                    ? "border-rose-500/40 bg-rose-500/10 text-rose-300"
                    : "border-emerald-500/40 bg-emerald-500/10 text-emerald-300"
                }`}
              >
                {l.isActive ? "Desativar" : "Ativar"}
              </button>
            </div>
          ))}
        </div>
      )}

      {/* 7. SECURITY, AUDIT LOGS & EXTERNAL API */}
      {tab === "security" && (
        <div className="space-y-5">
          <div className="fp-card flex flex-wrap items-center justify-between gap-4 p-5">
            <div className="space-y-1 text-xs">
              <h3 className="font-display text-base font-bold text-white">
                Integração API de Futebol
              </h3>
              <p className="text-slate-300">{data.provider.providerName}</p>
              <p className="max-w-2xl text-slate-400">{data.provider.notice}</p>
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={() => void sendAdmin({ action: "sync_external_api" })}
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-2 text-xs font-bold text-emerald-300 hover:bg-emerald-500/20"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Verificar / Sincronizar Feed
            </button>
          </div>

          <div className="fp-card space-y-3 p-5">
            <h3 className="font-display text-base font-bold text-white">Alertas de Integridade</h3>
            {data.securityAlerts.map((a) => (
              <div key={a.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-900/55 p-3 text-xs">
                <div>
                  <span
                    className={`mr-2 rounded px-1.5 py-0.5 text-[9px] font-black uppercase ${
                      a.severity === "high"
                        ? "bg-red-500/20 text-red-300"
                        : a.severity === "medium"
                        ? "bg-amber-500/20 text-amber-300"
                        : "bg-sky-500/20 text-sky-300"
                    }`}
                  >
                    {a.severity} • {a.ruleCode}
                  </span>
                  <span className="text-slate-200">{a.description}</span>
                </div>
                {a.status === "open" ? (
                  <button
                    type="button"
                    onClick={() => void sendAdmin({ action: "resolve_alert", alertId: a.id, status: "reviewed" })}
                    className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/15 px-2.5 py-1 text-[11px] font-bold text-emerald-300"
                  >
                    <CheckCircle2 className="h-3 w-3" /> Revisar
                  </button>
                ) : (
                  <span className="text-[10px] uppercase text-slate-500">{a.status}</span>
                )}
              </div>
            ))}
          </div>

          <div className="fp-card space-y-3 p-5">
            <h3 className="font-display text-base font-bold text-white">
              Trilha de Auditoria (Últimas Ações)
            </h3>
            <div className="max-h-72 space-y-1.5 overflow-y-auto font-mono text-[11px]">
              {data.auditLogs.map((log) => (
                <div key={log.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-950/70 px-3 py-2 border border-slate-800/70">
                  <div>
                    <span className="font-bold text-emerald-400">{log.action}</span>{" "}
                    <span className="text-slate-400">
                      [{log.entityType}:{log.entityId}]
                    </span>{" "}
                    <span className="text-slate-300">por {log.actorEmail}</span>
                  </div>
                  <span className="text-slate-500">{formatDateTimeBr(log.createdAt)}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
