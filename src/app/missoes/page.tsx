"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Award, CheckCircle2, Coins, Gift, Sparkles, Loader2, Crown } from "lucide-react";
import { useApp } from "@/components/AppProvider";
import { cn, formatCoins } from "@/lib/utils";

interface MissionItem {
  id: number;
  code: string;
  title: string;
  description: string;
  type: "daily" | "weekly" | "special";
  targetCount: number;
  rewardXp: number;
  rewardCoins: number;
  unlockTitle: string | null;
  unlockFrame: string | null;
  progress: number;
  completed: boolean;
  claimed: boolean;
}

export default function MissionsPage() {
  const { user, refreshSession, toast } = useApp();
  const [filter, setFilter] = useState<"all" | "daily" | "weekly" | "special">("all");
  const [missions, setMissions] = useState<MissionItem[]>([]);
  const [levelInfo, setLevelInfo] = useState({ level: 1, currentLevelXp: 0, nextLevelXp: 250, progressPct: 0 });
  const [xp, setXp] = useState(0);
  const [unlockedTitles, setUnlockedTitles] = useState<string[]>([]);
  const [unlockedFrames, setUnlockedFrames] = useState<string[]>([]);
  const [claimingId, setClaimingId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    const res = await fetch("/api/missions", { cache: "no-store" });
    if (res.ok) {
      const d = await res.json();
      setMissions(d.missions ?? []);
      setLevelInfo(d.levelInfo);
      setXp(d.xp ?? 0);
      setUnlockedTitles(d.unlockedTitles ?? []);
      setUnlockedFrames(d.unlockedFrames ?? []);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load, user?.id]);

  const handleClaim = async (missionId: number) => {
    if (!user) return toast.info("Faça login para resgatar recompensas.");
    setClaimingId(missionId);
    try {
      const res = await fetch("/api/missions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ missionId }),
      });
      const d = await res.json();
      if (!res.ok) return toast.error(d.error);
      toast.success(d.message);
      await load();
      await refreshSession();
    } finally {
      setClaimingId(null);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-emerald-400" />
      </div>
    );
  }

  const visible = filter === "all" ? missions : missions.filter((m) => m.type === filter);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-extrabold text-white sm:text-3xl">
          Missões, Conquistas & XP
        </h1>
        <p className="text-xs text-slate-400">
          Complete desafios diários, semanais e especiais para subir de nível e desbloquear cartoletas virtuais, títulos e molduras exclusivas
        </p>
      </div>

      {/* Level Progress Banner */}
      <div className="fp-card flex flex-col justify-between gap-5 p-6 sm:flex-row sm:items-center">
        <div className="flex items-center gap-4">
          <div className="flex h-16 w-16 shrink-0 flex-col items-center justify-center rounded-2xl border-2 border-[#00e676] bg-emerald-500/15">
            <span className="text-[9px] font-bold tracking-widest text-emerald-300 uppercase">NÍVEL</span>
            <span className="font-display text-2xl font-black text-white">{levelInfo.level}</span>
          </div>
          <div className="space-y-1.5">
            <p className="font-display text-lg font-extrabold text-white">
              {user ? user.clubName : "Visitante"} • <span className="text-emerald-400">{xp} XP total</span>
            </p>
            <div className="h-2.5 w-56 max-w-full overflow-hidden rounded-full bg-slate-800 sm:w-72">
              <div
                style={{ width: `${levelInfo.progressPct}%` }}
                className="h-full rounded-full bg-gradient-to-r from-[#00e676] to-sky-400 transition-all"
              />
            </div>
            <p className="text-[11px] text-slate-400 tabular-nums">
              {levelInfo.currentLevelXp} / {levelInfo.nextLevelXp} XP para o Nível {levelInfo.level + 1}
            </p>
          </div>
        </div>
        <Link
          href="/perfil"
          className="inline-flex items-center gap-1.5 rounded-xl border border-amber-400/35 bg-amber-500/10 px-4 py-2.5 text-xs font-bold text-amber-200 hover:bg-amber-500/20"
        >
          <Crown className="h-4 w-4 text-amber-400" />
          Equipar Títulos & Molduras
        </Link>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-1.5">
        {[
          { id: "all", label: "Todas" },
          { id: "daily", label: "Diárias" },
          { id: "weekly", label: "Semanais" },
          { id: "special", label: "Especiais" },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setFilter(t.id as typeof filter)}
            className={cn(
              "rounded-xl border px-3.5 py-2 text-xs font-bold transition",
              filter === t.id
                ? "border-[#00e676] bg-[#00e676] text-slate-950"
                : "border-slate-800 bg-slate-900 text-slate-300"
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Missions Grid */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {visible.map((m) => {
          const pct = Math.min(100, Math.round((m.progress / m.targetCount) * 100));
          return (
            <div key={m.id} className="fp-card flex flex-col justify-between gap-4 p-5">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span
                    className={`rounded-md px-2 py-0.5 text-[10px] font-bold uppercase ${
                      m.type === "daily"
                        ? "bg-emerald-500/15 text-emerald-300"
                        : m.type === "weekly"
                        ? "bg-sky-500/15 text-sky-300"
                        : "bg-amber-500/15 text-amber-300"
                    }`}
                  >
                    {m.type === "daily" ? "Diária" : m.type === "weekly" ? "Semanal" : "Especial"}
                  </span>
                  <div className="flex items-center gap-2 font-mono text-xs font-bold">
                    <span className="text-emerald-400">+{m.rewardXp} XP</span>
                    <span className="inline-flex items-center gap-1 text-amber-300">
                      <Coins className="h-3.5 w-3.5" />
                      {formatCoins(m.rewardCoins)}
                    </span>
                  </div>
                </div>
                <h3 className="font-display text-base font-extrabold text-white">{m.title}</h3>
                <p className="text-xs text-slate-400">{m.description}</p>
                {(m.unlockTitle || m.unlockFrame) && (
                  <div className="flex flex-wrap gap-1.5 pt-1 text-[10px]">
                    {m.unlockTitle && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/30 bg-amber-400/10 px-2.5 py-0.5 text-amber-200">
                        <Award className="h-3 w-3" /> Título: {m.unlockTitle}
                      </span>
                    )}
                    {m.unlockFrame && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-violet-400/30 bg-violet-400/10 px-2.5 py-0.5 text-violet-200">
                        <Sparkles className="h-3 w-3" /> Moldura: {m.unlockFrame}
                      </span>
                    )}
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between gap-3">
                <div className="flex-1">
                  <div className="mb-1 flex justify-between text-[11px] tabular-nums text-slate-400">
                    <span>Progresso</span>
                    <span className="font-mono font-bold text-white">
                      {m.progress}/{m.targetCount}
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
                    <div
                      style={{ width: `${pct}%` }}
                      className="h-full rounded-full bg-[#00e676] transition-all"
                    />
                  </div>
                </div>
                {m.claimed ? (
                  <span className="inline-flex items-center gap-1 rounded-xl bg-emerald-500/15 px-3 py-2 text-xs font-bold text-emerald-400">
                    <CheckCircle2 className="h-4 w-4" />
                    Resgatada
                  </span>
                ) : m.completed ? (
                  <button
                    type="button"
                    disabled={claimingId === m.id}
                    onClick={() => handleClaim(m.id)}
                    className="fp-btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs"
                  >
                    <Gift className="h-4 w-4" />
                    Resgatar
                  </button>
                ) : (
                  <span className="rounded-xl border border-slate-800 px-3 py-2 text-[11px] font-semibold text-slate-500">
                    Em progresso
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Unlocked Cosmetics */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="fp-card p-5">
          <h3 className="mb-2.5 font-display text-sm font-bold text-white">Títulos Desbloqueados</h3>
          <div className="flex flex-wrap gap-2">
            {unlockedTitles.map((t) => (
              <span
                key={t}
                className="rounded-full border border-emerald-500/35 bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-200"
              >
                {t}
              </span>
            ))}
          </div>
        </div>
        <div className="fp-card p-5">
          <h3 className="mb-2.5 font-display text-sm font-bold text-white">Molduras Desbloqueadas</h3>
          <div className="flex flex-wrap gap-2">
            {unlockedFrames.map((f) => (
              <span
                key={f}
                className="rounded-full border border-amber-400/35 bg-amber-400/10 px-3 py-1 text-xs font-semibold capitalize text-amber-200"
              >
                {f}
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
