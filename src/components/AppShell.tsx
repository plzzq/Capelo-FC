"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  Shield,
  Store,
  Calendar,
  Radio,
  Brain,
  Trophy,
  Swords,
  GitBranch,
  Target,
  Sparkles,
  Award,
  Crown,
  UserCog,
  Settings,
  Menu,
  X,
  LogOut,
  LogIn,
  Coins,
  Database,
  ChevronDown,
  Clock,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { CapeloLogo, UserCrestSvg } from "./BrandMark";
import { useApp } from "./AppProvider";
import { cn, formatCoins } from "@/lib/utils";

const NAV_GROUPS = [
  {
    label: "Principal",
    items: [
      { href: "/", label: "Dashboard", icon: LayoutDashboard },
      { href: "/escalacao", label: "Escalação", icon: Shield },
      { href: "/mercado", label: "Mercado", icon: Store },
      { href: "/rodadas", label: "Rodadas", icon: Calendar },
      { href: "/ao-vivo", label: "Central Ao Vivo", icon: Radio, liveDot: true },
      { href: "/ia", label: "Assistente IA", icon: Brain },
    ],
  },
  {
    label: "Competições",
    items: [
      { href: "/ligas", label: "Ligas & Rankings", icon: Trophy },

      { href: "/torneios", label: "Torneios", icon: GitBranch },
      { href: "/palpites", label: "Modo Palpites", icon: Target },
    ],
  },
  {
    label: "Clube & Comunidade",
    items: [
      { href: "/cartas", label: "Álbum de Cartas", icon: Sparkles },
      { href: "/missoes", label: "Missões & XP", icon: Award },
      { href: "/hall-da-fama", label: "Hall da Fama", icon: Crown },
      { href: "/perfil", label: "Clube & Perfil", icon: UserCog },
    ],
  },
];

const MOBILE_BOTTOM = [
  { href: "/", label: "Início", icon: LayoutDashboard },
  { href: "/escalacao", label: "Time", icon: Shield },
  { href: "/mercado", label: "Mercado", icon: Store },
  { href: "/ao-vivo", label: "Ao Vivo", icon: Radio },
];

function useCountdown(targetIso?: string) {
  const [label, setLabel] = useState("");
  useEffect(() => {
    if (!targetIso) return;
    const calc = () => {
      const diff = new Date(targetIso).getTime() - Date.now();
      if (diff <= 0) {
        setLabel("Encerrando");
        return;
      }
      const d = Math.floor(diff / 86_400_000);
      const h = Math.floor((diff % 86_400_000) / 3_600_000);
      const m = Math.floor((diff % 3_600_000) / 60_000);
      setLabel(d > 0 ? `${d}d ${h}h` : `${h}h ${m}m`);
    };
    calc();
    const id = setInterval(calc, 30_000);
    return () => clearInterval(id);
  }, [targetIso]);
  return label;
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, patrimony, activeRound, provider, logout } = useApp();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [apiModalOpen, setApiModalOpen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const countdown = useCountdown(activeRound?.marketClosesAt);

  const isAuthRoute = pathname === "/login";
  const isLive = activeRound?.status === "live";
  const isOpen = activeRound?.status === "open";

  const handleLogout = async () => {
    setProfileMenuOpen(false);
    await logout();
    router.push("/");
  };

  if (isAuthRoute) {
    return (
      <div className="min-h-screen bg-[#080c11] text-slate-100">
        {children}
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#080c11] text-slate-100">
      {/* Persistent Top Navigation Header */}
      <header className="fp-glass sticky top-0 z-40 h-16 border-b border-slate-800/80">
        <div className="mx-auto flex h-full max-w-[1600px] items-center justify-between gap-3 px-4 lg:px-6">
          {/* Left: Hamburger (mobile) + Brand */}
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-700/70 bg-slate-900/70 text-slate-200 hover:border-emerald-500/50 lg:hidden"
              aria-label="Abrir menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <Link href="/" className="flex shrink-0 items-center gap-2.5 group">
              <CapeloLogo size={34} />
              <div className="flex flex-col leading-none">
                <span className="font-display text-lg font-extrabold tracking-tight text-white whitespace-nowrap">
                  CAPELO <span className="fp-accent-text">FC</span>
                </span>
                <span className="text-[10px] font-medium tracking-widest text-slate-400 uppercase whitespace-nowrap">
                  Futebol Brasileiro
                </span>
              </div>
            </Link>
          </div>

          {/* Center: Round & Market Status Pill */}
          <div className="hidden items-center gap-2 md:flex">
            {activeRound && (
              <Link
                href="/rodadas"
                className={cn(
                  "inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 transition",
                  isLive
                    ? "border-red-500/45 bg-red-500/12 text-red-200"
                    : isOpen
                    ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-200 hover:bg-emerald-500/15"
                    : "border-amber-500/40 bg-amber-500/10 text-amber-200"
                )}
              >
                <span
                  className={cn(
                    "h-2 w-2 rounded-full",
                    isLive
                      ? "bg-red-500 animate-live-dot"
                      : isOpen
                      ? "bg-emerald-400"
                      : "bg-amber-400"
                  )}
                />
                <span>R{activeRound.number}</span>
                <span className="text-slate-400">•</span>
                <span>
                  {isLive
                    ? "AO VIVO"
                    : isOpen
                    ? `Mercado Aberto`
                    : activeRound.status === "closed"
                    ? "Mercado Fechado"
                    : "Finalizada"}
                </span>
                {isOpen && countdown && (
                  <span className="ml-1 inline-flex items-center gap-1 rounded-full bg-black/35 px-2 py-0.5 font-mono text-[11px] text-emerald-300 tabular-nums">
                    <Clock className="h-3 w-3" />
                    {countdown}
                  </span>
                )}
              </Link>
            )}

          </div>

          {/* Right: Balance + Account */}
          <div className="flex shrink-0 items-center gap-2.5">
            {user ? (
              <>
                <Link
                  href="/escalacao"
                  className="hidden items-center gap-1.5 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-1.5 text-xs font-bold text-amber-300 whitespace-nowrap shrink-0 tabular-nums sm:inline-flex"
                  title={`Caixa livre: ${formatCoins(patrimony?.budget ?? user.budget)} | Patrimônio: ${formatCoins(patrimony?.patrimony ?? user.budget)}`}
                >
                  <Coins className="h-3.5 w-3.5 text-amber-400" />
                  <span>{formatCoins(patrimony?.budget ?? user.budget)}</span>
                </Link>
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setProfileMenuOpen((v) => !v)}
                    className="flex items-center gap-2 rounded-xl border border-slate-700/80 bg-slate-900/80 py-1 pr-2.5 pl-1.5 hover:border-emerald-500/45 transition"
                  >
                    <UserCrestSvg config={user.crestConfig} size={28} />
                    <div className="hidden max-w-[125px] flex-col text-left leading-tight sm:flex">
                      <span className="truncate text-xs font-bold text-white">{user.clubName}</span>
                      <span className="truncate text-[10px] text-slate-400">Nv. {user.level} • {user.role === "admin" ? "Admin" : "Técnico"}</span>
                    </div>
                    <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
                  </button>

                  {profileMenuOpen && (
                    <>
                      <div
                        className="fixed inset-0 z-40"
                        onClick={() => setProfileMenuOpen(false)}
                      />
                      <div className="absolute right-0 z-50 mt-2 w-60 rounded-2xl border border-slate-700/80 bg-[#101722] p-2 shadow-2xl">
                        <div className="mb-1.5 rounded-xl bg-slate-900/80 px-3 py-2.5">
                          <p className="truncate text-sm font-bold text-white">{user.name}</p>
                          <p className="truncate text-xs text-slate-400">{user.email}</p>
                          <div className="mt-2 flex items-center justify-between text-[11px] tabular-nums">
                            <span className="text-slate-400">Caixa livre</span>
                            <span className="font-bold text-amber-300">
                              {formatCoins(patrimony?.budget ?? user.budget)}
                            </span>
                          </div>
                          <div className="flex items-center justify-between text-[11px] tabular-nums">
                            <span className="text-slate-400">Patrimônio</span>
                            <span className="font-bold text-emerald-400">
                              {formatCoins(patrimony?.patrimony ?? user.budget)}
                            </span>
                          </div>
                        </div>
                        <Link
                          href="/perfil"
                          onClick={() => setProfileMenuOpen(false)}
                          className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-slate-200 hover:bg-slate-800/80"
                        >
                          <UserCog className="h-4 w-4 text-emerald-400" />
                          Meu Clube & Perfil
                        </Link>
                        <Link
                          href="/missoes"
                          onClick={() => setProfileMenuOpen(false)}
                          className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-slate-200 hover:bg-slate-800/80"
                        >
                          <Award className="h-4 w-4 text-amber-400" />
                          Missões & Títulos
                        </Link>
                        {user.role === "admin" && (
                          <Link
                            href="/admin"
                            onClick={() => setProfileMenuOpen(false)}
                            className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-emerald-300 hover:bg-emerald-500/10"
                          >
                            <Settings className="h-4 w-4 text-emerald-400" />
                            Painel Administrativo
                          </Link>
                        )}
                        <div className="my-1 border-t border-slate-800" />
                        <button
                          type="button"
                          onClick={handleLogout}
                          className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-red-300 hover:bg-red-500/10"
                        >
                          <LogOut className="h-4 w-4" />
                          Sair da conta
                        </button>
                      </div>
                    </>
                  )}
                </div>
              </>
            ) : (
              <div className="flex items-center gap-2">
                <Link
                  href="/login"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900/80 px-3.5 py-2 text-xs font-semibold text-slate-200 whitespace-nowrap shrink-0 hover:border-slate-500 hover:text-white transition"
                >
                  <LogIn className="h-3.5 w-3.5" />
                  Entrar
                </Link>
                <Link
                  href="/login?tab=register"
                  className="fp-btn-primary inline-flex items-center rounded-xl px-3.5 py-2 text-xs whitespace-nowrap shrink-0"
                >
                  Criar Time
                </Link>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Main Content Layout with Desktop Sidebar */}
      <div className="mx-auto flex w-full max-w-[1600px] flex-1">
        <motion.aside
          className="hidden shrink-0 flex-col border-r border-slate-800/75 bg-[#0b1017]/80 px-3 py-5 lg:flex overflow-hidden"
          animate={{ width: sidebarOpen ? 220 : 64 }}
          transition={{ duration: 0.2, ease: "easeInOut" }}
          onMouseEnter={() => setSidebarOpen(true)}
          onMouseLeave={() => setSidebarOpen(false)}
        >
          <nav className="sticky top-20 flex max-h-[calc(100vh-6rem)] flex-col gap-5 overflow-y-auto overflow-x-hidden pr-1">
            {NAV_GROUPS.map((group) => (
              <div key={group.label}>
                <AnimatePresence>
                  {sidebarOpen && (
                    <motion.p
                      className="mb-1.5 px-3 text-[10px] font-bold tracking-widest text-slate-500 uppercase whitespace-nowrap"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.15 }}
                    >
                      {group.label}
                    </motion.p>
                  )}
                </AnimatePresence>
                <div className="flex flex-col gap-0.5">
                  {group.items.map((item) => {
                    const active =
                      item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
                    const Icon = item.icon;
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        className={cn(
                          "flex items-center justify-between rounded-xl px-3 py-2 text-[13px] font-medium transition",
                          active
                            ? "fp-accent-soft border border-emerald-500/30 font-semibold"
                            : "text-slate-400 hover:bg-slate-800/55 hover:text-slate-100"
                        )}
                      >
                        <span className="flex items-center gap-2.5">
                          <Icon className="h-4 w-4 shrink-0" />
                          <AnimatePresence>
                            {sidebarOpen && (
                              <motion.span
                                className="truncate whitespace-nowrap"
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                                exit={{ opacity: 0 }}
                                transition={{ duration: 0.15 }}
                              >
                                {item.label}
                              </motion.span>
                            )}
                          </AnimatePresence>
                        </span>
                        {item.liveDot && isLive && (
                          <span className="h-2 w-2 rounded-full bg-red-500 animate-live-dot shrink-0" />
                        )}
                      </Link>
                    );
                  })}
                </div>
              </div>
            ))}

            {user?.role === "admin" && (
              <div>
                <AnimatePresence>
                  {sidebarOpen && (
                    <motion.p
                      className="mb-1.5 px-3 text-[10px] font-bold tracking-widest text-slate-500 uppercase whitespace-nowrap"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.15 }}
                    >
                      Gestão
                    </motion.p>
                  )}
                </AnimatePresence>
                <Link
                  href="/admin"
                  className={cn(
                    "flex items-center gap-2.5 rounded-xl px-3 py-2 text-[13px] font-medium transition",
                    pathname.startsWith("/admin")
                      ? "bg-amber-500/15 text-amber-300 border border-amber-500/35 font-semibold"
                      : "text-amber-300/80 hover:bg-amber-500/10 hover:text-amber-200"
                  )}
                >
                  <Settings className="h-4 w-4 shrink-0" />
                  <AnimatePresence>
                    {sidebarOpen && (
                      <motion.span
                        className="whitespace-nowrap"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.15 }}
                      >
                        Painel Admin
                      </motion.span>
                    )}
                  </AnimatePresence>
                </Link>
              </div>
            )}
          </nav>
        </motion.aside>

        {/* Page View Container */}
        <main className="min-w-0 flex-1 px-4 pt-5 pb-24 sm:px-6 lg:px-8 lg:pb-10">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav className="fp-glass fixed inset-x-0 bottom-0 z-40 flex h-16 items-center justify-around border-t border-slate-800/90 px-2 lg:hidden">
        {MOBILE_BOTTOM.map((item) => {
          const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "relative flex flex-1 flex-col items-center justify-center gap-0.5 py-1 text-[10px] font-semibold transition",
                active ? "fp-accent-text" : "text-slate-400"
              )}
            >
              <Icon className="h-5 w-5" />
              <span>{item.label}</span>
              {item.href === "/ao-vivo" && isLive && (
                <span className="absolute top-1.5 right-1/3 h-2 w-2 rounded-full bg-red-500 animate-live-dot" />
              )}
            </Link>
          );
        })}
        <button
          type="button"
          onClick={() => setDrawerOpen(true)}
          className="flex flex-1 flex-col items-center justify-center gap-0.5 py-1 text-[10px] font-semibold text-slate-400"
        >
          <Menu className="h-5 w-5" />
          <span>Mais</span>
        </button>
      </nav>

      {/* Mobile / Tablet Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/75 backdrop-blur-xs"
            onClick={() => setDrawerOpen(false)}
          />
          <div className="relative z-10 flex h-full w-72 max-w-[85vw] flex-col border-r border-slate-800 bg-[#0b1017] p-4 shadow-2xl">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CapeloLogo size={30} />
                <span className="font-display text-base font-extrabold text-white">
                  CAPELO <span className="fp-accent-text">FC</span>
                </span>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {user && (
              <div className="mb-4 flex items-center justify-between rounded-xl border border-slate-800 bg-slate-900/70 px-3 py-2.5 text-xs">
                <span className="font-semibold text-white truncate">{user.clubName}</span>
                <span className="font-mono font-bold text-amber-300 tabular-nums">
                  {formatCoins(patrimony?.budget ?? user.budget)}
                </span>
              </div>
            )}
            <div className="flex-1 space-y-5 overflow-y-auto pr-1">
              {NAV_GROUPS.map((group) => (
                <div key={group.label}>
                  <p className="mb-1.5 px-2 text-[10px] font-bold tracking-widest text-slate-500 uppercase">
                    {group.label}
                  </p>
                  <div className="space-y-0.5">
                    {group.items.map((item) => {
                      const active =
                        item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
                      const Icon = item.icon;
                      return (
                        <Link
                          key={item.href}
                          href={item.href}
                          onClick={() => setDrawerOpen(false)}
                          className={cn(
                            "flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium",
                            active ? "fp-accent-soft font-semibold" : "text-slate-300 hover:bg-slate-800/70"
                          )}
                        >
                          <Icon className="h-4 w-4 shrink-0" />
                          <span>{item.label}</span>
                        </Link>
                      );
                    })}
                  </div>
                </div>
              ))}
              {user?.role === "admin" && (
                <Link
                  href="/admin"
                  onClick={() => setDrawerOpen(false)}
                  className="flex items-center gap-2.5 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2.5 text-sm font-semibold text-amber-300"
                >
                  <Settings className="h-4 w-4" />
                  Painel Administrativo
                </Link>
              )}
              <button
                type="button"
                onClick={() => {
                  setDrawerOpen(false);
                  setApiModalOpen(true);
                }}
                className="flex w-full items-center gap-2 rounded-xl border border-slate-800 px-3 py-2 text-xs text-slate-300"
              >
                <Database className="h-3.5 w-3.5 text-amber-400" />
                Status da API de Futebol
              </button>
            </div>
          </div>
        </div>
      )}

      {/* API Integration Status Modal */}
      {apiModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-black/75 backdrop-blur-xs"
            onClick={() => setApiModalOpen(false)}
          />
          <div className="relative z-10 w-full max-w-lg rounded-2xl border border-slate-700 bg-[#111824] p-6 shadow-2xl">
            <div className="mb-4 flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                {provider?.connected ? (
                  <CheckCircle2 className="h-6 w-6 text-emerald-400" />
                ) : (
                  <AlertCircle className="h-6 w-6 text-amber-400" />
                )}
                <div>
                  <h3 className="font-display text-lg font-bold text-white">
                    Transparência & Integração de Dados
                  </h3>
                  <p className="text-xs text-slate-400">
                    {provider?.providerName ?? "Verificando provedor..."}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setApiModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="mb-4 rounded-xl border border-amber-500/25 bg-amber-500/10 p-3.5 text-xs leading-relaxed text-amber-100">
              {provider?.notice}
            </p>
            <div className="space-y-2 rounded-xl border border-slate-800 bg-slate-900/60 p-3.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Banco de Dados</span>
                <span className="font-semibold text-emerald-400">PostgreSQL + Drizzle ORM (Ativo)</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Autenticação & Sessão</span>
                <span className="font-semibold text-emerald-400">bcrypt + JWT HttpOnly (Ativo)</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-400">API de Futebol (API_FOOTBALL_KEY)</span>
                <span className={provider?.connected ? "font-semibold text-emerald-400" : "font-semibold text-amber-300"}>
                  {provider?.connected ? "Conectada" : "Pronta p/ integração"}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Validação de Payloads Externos</span>
                <span className="font-semibold text-emerald-400">Zod Strict Schema</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Cartas & Palpites</span>
                <span className="font-semibold text-sky-300">100% Virtuais</span>
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              {user?.role === "admin" && (
                <Link
                  href="/admin"
                  onClick={() => setApiModalOpen(false)}
                  className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-2 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/20"
                >
                  Gerenciar no Admin
                </Link>
              )}
              <button
                type="button"
                onClick={() => setApiModalOpen(false)}
                className="fp-btn-primary rounded-xl px-4 py-2 text-xs"
              >
                Entendido
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
