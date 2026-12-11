"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import type { SessionUser } from "@/lib/auth";
import type { FootballProviderStatus } from "@/lib/football-api";
import { CheckCircle2, AlertTriangle, Info, X } from "lucide-react";

export interface ActiveRoundSummary {
  id: number;
  number: number;
  season: number;
  name: string;
  monthLabel: string;
  status: string;
  marketClosesAt: string;
  autoCloseEnabled: boolean;
}

export interface PatrimonySummary {
  budget: number;
  squadValue: number;
  patrimony: number;
}

interface ToastItem {
  id: number;
  type: "success" | "error" | "info";
  message: string;
}

interface AppContextValue {
  user: SessionUser | null;
  patrimony: PatrimonySummary | null;
  activeRound: ActiveRoundSummary | null;
  provider: FootballProviderStatus | null;
  loading: boolean;
  refreshSession: () => Promise<void>;
  logout: () => Promise<void>;
  toast: {
    success: (msg: string) => void;
    error: (msg: string) => void;
    info: (msg: string) => void;
  };
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [patrimony, setPatrimony] = useState<PatrimonySummary | null>(null);
  const [activeRound, setActiveRound] = useState<ActiveRoundSummary | null>(null);
  const [provider, setProvider] = useState<FootballProviderStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const pushToast = useCallback((type: ToastItem["type"], message: string) => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev.slice(-3), { id, type, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  }, []);

  const toast = React.useMemo(
    () => ({
      success: (msg: string) => pushToast("success", msg),
      error: (msg: string) => pushToast("error", msg),
      info: (msg: string) => pushToast("info", msg),
    }),
    [pushToast]
  );

  const refreshSession = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/me", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setUser(data.user ?? null);
        setPatrimony(data.patrimony ?? null);
        setActiveRound(data.activeRound ?? null);
        setProvider(data.provider ?? null);
        if (typeof document !== "undefined") {
          document.documentElement.setAttribute(
            "data-accent",
            data.user?.themeAccent || "emerald"
          );
        }
      }
    } catch {
      // silent
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshSession();
  }, [refreshSession]);

  const logout = useCallback(async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
    setPatrimony(null);
    document.documentElement.setAttribute("data-accent", "emerald");
    toast.info("Sessão encerrada com segurança.");
    await refreshSession();
  }, [refreshSession, toast]);

  return (
    <AppContext.Provider
      value={{ user, patrimony, activeRound, provider, loading, refreshSession, logout, toast }}
    >
      {children}
      {/* Floating Toast Container */}
      <div className="pointer-events-none fixed right-4 bottom-20 z-50 flex max-w-sm flex-col gap-2 lg:bottom-5">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`pointer-events-auto flex items-start gap-2.5 rounded-xl border px-3.5 py-3 text-sm shadow-2xl backdrop-blur-md transition-all ${
              t.type === "success"
                ? "border-emerald-500/40 bg-[#0c1f16]/95 text-emerald-100"
                : t.type === "error"
                ? "border-red-500/40 bg-[#230e12]/95 text-red-100"
                : "border-sky-500/40 bg-[#0d1c29]/95 text-sky-100"
            }`}
          >
            {t.type === "success" && <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />}
            {t.type === "error" && <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />}
            {t.type === "info" && <Info className="mt-0.5 h-4 w-4 shrink-0 text-sky-400" />}
            <span className="flex-1 leading-snug">{t.message}</span>
            <button
              type="button"
              onClick={() => setToasts((prev) => prev.filter((item) => item.id !== t.id))}
              className="text-slate-400 hover:text-white"
              aria-label="Fechar aviso"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
}
