"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Mail,
  Lock,
  User,
  Shield,
  ArrowLeft,
  Loader2,
  KeyRound,
  Sparkles,
  CheckCircle2,
} from "lucide-react";
import { CapeloLogo } from "@/components/BrandMark";
import { useApp } from "@/components/AppProvider";

function AuthFormInner() {
  const router = useRouter();
  const params = useSearchParams();
  const initialTab = params.get("tab") === "register" ? "register" : "login";
  const { refreshSession, toast } = useApp();

  const [tab, setTab] = useState<"login" | "register" | "reset">(initialTab);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Form fields
  const [name, setName] = useState("");
  const [clubName, setClubName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  // Reset fields
  const [resetStep, setResetStep] = useState<"request" | "confirm">("request");
  const [resetToken, setResetToken] = useState("");
  const [demoCode, setDemoCode] = useState("");
  const [newPassword, setNewPassword] = useState("");

  const fillDemo = (role: "user" | "admin") => {
    setTab("login");
    setError("");
    if (role === "admin") {
      setEmail("admin@fantasypro.com.br");
      setPassword("Admin@2025");
    } else {
      setEmail("jogador@fantasypro.com.br");
      setPassword("Demo@2025");
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Falha ao entrar.");
        return;
      }
      await refreshSession();
      toast.success(`Bem-vindo de volta, ${data.user.clubName}!`);
      router.push(data.user.role === "admin" ? "/admin" : "/");
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, clubName, email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Falha ao criar conta.");
        return;
      }
      await refreshSession();
      toast.success(`Clube ${data.user.clubName} criado com F$ 100,00 de orçamento!`);
      router.push("/escalacao");
    } finally {
      setLoading(false);
    }
  };

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccess("");
    setLoading(true);
    try {
      if (resetStep === "request") {
        const res = await fetch("/api/auth/reset-password", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ step: "request", email }),
        });
        const data = await res.json();
        if (!res.ok) {
          setError(data.error || "Erro ao solicitar recuperação.");
          return;
        }
        setDemoCode(data.demoResetCode || "");
        setResetToken(data.demoResetCode || "");
        setSuccess(data.message);
        setResetStep("confirm");
      } else {
        const res = await fetch("/api/auth/reset-password", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ step: "confirm", email, token: resetToken, newPassword }),
        });
        const data = await res.json();
        if (!res.ok) {
          setError(data.error || "Código inválido.");
          return;
        }
        setSuccess(data.message);
        setPassword(newPassword);
        setTab("login");
        setResetStep("request");
        toast.success("Senha redefinida! Entre com sua nova senha.");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="grid min-h-screen grid-cols-1 lg:grid-cols-12">
      {/* Left Hero Visual */}
      <div className="relative hidden flex-col justify-between overflow-hidden border-r border-slate-800 p-10 lg:col-span-6 lg:flex">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/images/hero-stadium.jpg"
          alt="Estádio Capelo FC"
          className="absolute inset-0 h-full w-full object-cover opacity-50"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#060a0f] via-[#08121b]/80 to-[#06130d]/70" />

        <div className="relative z-10 flex items-center gap-3">
          <CapeloLogo size={42} />
          <div>
            <p className="font-display text-2xl font-extrabold tracking-tight text-white">
              CAPELO <span className="text-[#00e676]">FC</span>
            </p>
            <p className="text-xs tracking-widest text-emerald-300/80 uppercase">
              A evolução do fantasy brasileiro
            </p>
          </div>
        </div>

        <div className="relative z-10 max-w-lg space-y-5">
          <h2 className="font-display text-4xl font-extrabold leading-tight text-white">
            Monte seu elenco com <span className="text-amber-300">F$ 100,00</span> e entre em campo hoje.
          </h2>
          <ul className="space-y-3 text-sm text-slate-200">
            {[
              "Campo tático interativo com 6 formações e técnicos estratégicos",
              "Mercado dinâmico com gráficos de valorização e comparador",
              "Ligas públicas e privadas, Modo X1, Torneios e Modo Palpites",
              "Álbum de cartas 100% cosméticas e Assistente de IA integrado",
            ].map((item) => (
              <li key={item} className="flex items-center gap-2.5">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[#00e676]" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        <p className="relative z-10 text-xs text-slate-400">
          Ambiente demonstrativo seguro • Senhas protegidas com bcrypt • Moedas F$ virtuais.
        </p>
      </div>

      {/* Right Auth Card */}
      <div className="flex flex-col justify-center px-5 py-10 sm:px-10 lg:col-span-6">
        <div className="mx-auto w-full max-w-md space-y-6">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-400 hover:text-emerald-400"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Voltar ao painel
          </Link>

          <div className="flex items-center gap-2.5 lg:hidden">
            <CapeloLogo size={34} />
            <span className="font-display text-xl font-extrabold text-white">
              CAPELO <span className="text-[#00e676]">FC</span>
            </span>
          </div>

          <div className="fp-card p-6 sm:p-8 shadow-2xl">
            {/* Tab Switcher */}
            <div className="mb-6 grid grid-cols-3 gap-1 rounded-xl border border-slate-800 bg-slate-950/70 p-1 text-xs font-semibold">
              <button
                type="button"
                onClick={() => {
                  setTab("login");
                  setError("");
                }}
                className={`rounded-lg py-2 transition ${
                  tab === "login"
                    ? "bg-[#00e676] text-slate-950 font-bold"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                Entrar
              </button>
              <button
                type="button"
                onClick={() => {
                  setTab("register");
                  setError("");
                }}
                className={`rounded-lg py-2 transition ${
                  tab === "register"
                    ? "bg-[#00e676] text-slate-950 font-bold"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                Criar Conta
              </button>
              <button
                type="button"
                onClick={() => {
                  setTab("reset");
                  setError("");
                }}
                className={`rounded-lg py-2 transition ${
                  tab === "reset"
                    ? "bg-[#00e676] text-slate-950 font-bold"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                Recuperar
              </button>
            </div>

            {error && (
              <div className="mb-4 rounded-xl border border-red-500/40 bg-red-500/12 px-3.5 py-2.5 text-xs font-medium text-red-200">
                {error}
              </div>
            )}
            {success && (
              <div className="mb-4 rounded-xl border border-emerald-500/40 bg-emerald-500/12 px-3.5 py-2.5 text-xs font-medium text-emerald-200">
                {success}
              </div>
            )}

            {tab === "login" && (
              <form onSubmit={handleLogin} className="space-y-4">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-300">E-mail</label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-500" />
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="voce@email.com"
                      className="w-full rounded-xl border border-slate-700/90 bg-slate-950/70 py-2.5 pr-3 pl-10 text-sm text-white placeholder-slate-500 focus:border-[#00e676] focus:outline-none"
                    />
                  </div>
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-300">Senha</label>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-500" />
                    <input
                      type="password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full rounded-xl border border-slate-700/90 bg-slate-950/70 py-2.5 pr-3 pl-10 text-sm text-white placeholder-slate-500 focus:border-[#00e676] focus:outline-none"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="fp-btn-primary flex w-full items-center justify-center gap-2 rounded-xl py-3 text-sm"
                >
                  {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                  Entrar no Capelo FC
                </button>
              </form>
            )}

            {tab === "register" && (
              <form onSubmit={handleRegister} className="space-y-4">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-300">
                    Seu Nome
                  </label>
                  <div className="relative">
                    <User className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-500" />
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Ex.: Lucas Pereira"
                      className="w-full rounded-xl border border-slate-700/90 bg-slate-950/70 py-2.5 pr-3 pl-10 text-sm text-white placeholder-slate-500 focus:border-[#00e676] focus:outline-none"
                    />
                  </div>
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-300">
                    Nome do Seu Clube
                  </label>
                  <div className="relative">
                    <Shield className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-500" />
                    <input
                      type="text"
                      required
                      value={clubName}
                      onChange={(e) => setClubName(e.target.value)}
                      placeholder="Ex.: Fúria Verde FC"
                      className="w-full rounded-xl border border-slate-700/90 bg-slate-950/70 py-2.5 pr-3 pl-10 text-sm text-white placeholder-slate-500 focus:border-[#00e676] focus:outline-none"
                    />
                  </div>
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-300">E-mail</label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-500" />
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="voce@email.com"
                      className="w-full rounded-xl border border-slate-700/90 bg-slate-950/70 py-2.5 pr-3 pl-10 text-sm text-white placeholder-slate-500 focus:border-[#00e676] focus:outline-none"
                    />
                  </div>
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-300">
                    Senha (mín. 6 caracteres)
                  </label>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-500" />
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Crie uma senha forte"
                      className="w-full rounded-xl border border-slate-700/90 bg-slate-950/70 py-2.5 pr-3 pl-10 text-sm text-white placeholder-slate-500 focus:border-[#00e676] focus:outline-none"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="fp-btn-primary flex w-full items-center justify-center gap-2 rounded-xl py-3 text-sm"
                >
                  {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                  Fundar Clube com F$ 100,00
                </button>
              </form>
            )}

            {tab === "reset" && (
              <form onSubmit={handleReset} className="space-y-4">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-300">
                    E-mail cadastrado
                  </label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-500" />
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="voce@email.com"
                      className="w-full rounded-xl border border-slate-700/90 bg-slate-950/70 py-2.5 pr-3 pl-10 text-sm text-white focus:border-[#00e676] focus:outline-none"
                    />
                  </div>
                </div>
                {resetStep === "confirm" && (
                  <>
                    {demoCode && (
                      <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 p-3 text-xs text-amber-200">
                        Código de demonstração gerado:{" "}
                        <strong className="font-mono text-sm text-white">{demoCode}</strong>
                      </div>
                    )}
                    <div>
                      <label className="mb-1.5 block text-xs font-semibold text-slate-300">
                        Código de Recuperação
                      </label>
                      <div className="relative">
                        <KeyRound className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-500" />
                        <input
                          type="text"
                          required
                          value={resetToken}
                          onChange={(e) => setResetToken(e.target.value)}
                          placeholder="FP-XXXXXX"
                          className="w-full rounded-xl border border-slate-700/90 bg-slate-950/70 py-2.5 pr-3 pl-10 font-mono text-sm uppercase text-white focus:border-[#00e676] focus:outline-none"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="mb-1.5 block text-xs font-semibold text-slate-300">
                        Nova Senha
                      </label>
                      <input
                        type="password"
                        required
                        minLength={6}
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="Mínimo 6 caracteres"
                        className="w-full rounded-xl border border-slate-700/90 bg-slate-950/70 px-3.5 py-2.5 text-sm text-white focus:border-[#00e676] focus:outline-none"
                      />
                    </div>
                  </>
                )}
                <button
                  type="submit"
                  disabled={loading}
                  className="fp-btn-primary flex w-full items-center justify-center gap-2 rounded-xl py-3 text-sm"
                >
                  {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                  {resetStep === "request" ? "Gerar Código de Recuperação" : "Redefinir Senha"}
                </button>
              </form>
            )}

            {/* Quick Demo Credentials */}
            <div className="mt-6 border-t border-slate-800 pt-5">
              <div className="mb-2.5 flex items-center gap-1.5 text-[11px] font-bold tracking-wider text-slate-400 uppercase">
                <Sparkles className="h-3.5 w-3.5 text-amber-400" />
                <span>Acesso Rápido (Contas de Demonstração)</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => fillDemo("user")}
                  className="rounded-xl border border-slate-700/80 bg-slate-900/80 px-3 py-2 text-left text-xs hover:border-emerald-500/50 transition"
                >
                  <p className="font-bold text-white">Técnico Demo</p>
                  <p className="truncate text-[10px] text-slate-400">jogador@fantasypro.com.br</p>
                </button>
                <button
                  type="button"
                  onClick={() => fillDemo("admin")}
                  className="rounded-xl border border-amber-500/30 bg-amber-500/8 px-3 py-2 text-left text-xs hover:border-amber-400/60 transition"
                >
                  <p className="font-bold text-amber-300">Admin Demo</p>
                  <p className="truncate text-[10px] text-slate-400">admin@fantasypro.com.br</p>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#080c11]">
          <Loader2 className="h-8 w-8 animate-spin text-emerald-400" />
        </div>
      }
    >
      <AuthFormInner />
    </Suspense>
  );
}
