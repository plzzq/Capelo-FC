"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Save, Palette, Shield, Shirt, Upload, Loader2, History } from "lucide-react";
import { UserCrestSvg, JerseySvg } from "@/components/BrandMark";
import { useApp } from "@/components/AppProvider";
import { DEFAULT_CREST, DEFAULT_JERSEY, type CrestConfig, type JerseyConfig } from "@/db/schema";
import { formatCoins, formatPoints } from "@/lib/utils";

interface HistoryRow {
  roundNumber: number;
  roundName: string;
  status: string;
  formation: string;
  totalCost: number;
  totalPoints: number;
  coachBonusPoints: number;
}

const AVATAR_PRESETS = [
  "/images/avatar-coach.png",
  "/images/avatar-fwd.png",
  "/images/avatar-mid.png",
  "/images/avatar-def.png",
  "/images/avatar-gk.png",
];

export default function ProfilePage() {
  const { user, refreshSession, toast, loading: authLoading } = useApp();
  const [saving, setSaving] = useState(false);
  const [history, setHistory] = useState<HistoryRow[]>([]);

  const [name, setName] = useState("");
  const [clubName, setClubName] = useState("");
  const [bio, setBio] = useState("");
  const [avatarUrl, setAvatarUrl] = useState<string>("");
  const [themeAccent, setThemeAccent] = useState<"emerald" | "cyan" | "gold" | "violet">("emerald");
  const [activeTitle, setActiveTitle] = useState("Estreante em Campo");
  const [activeFrame, setActiveFrame] = useState("emerald");
  const [crest, setCrest] = useState<CrestConfig>(DEFAULT_CREST);
  const [jersey, setJersey] = useState<JerseyConfig>(DEFAULT_JERSEY);

  useEffect(() => {
    fetch("/api/auth/me", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        setHistory(d.history ?? []);
        if (d.user) {
          setName(d.user.name);
          setClubName(d.user.clubName);
          setBio(d.user.bio || "");
          setAvatarUrl(d.user.avatarUrl || "");
          setThemeAccent(d.user.themeAccent || "emerald");
          setActiveTitle(d.user.activeTitle || "Estreante em Campo");
          setActiveFrame(d.user.activeFrame || "emerald");
          setCrest({ ...DEFAULT_CREST, ...(d.user.crestConfig ?? {}) });
          setJersey({ ...DEFAULT_JERSEY, ...(d.user.jerseyConfig ?? {}) });
        }
      });
  }, [user?.id]);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 250_000) {
      toast.error("Escolha uma imagem menor que 250 KB.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") setAvatarUrl(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await fetch("/api/auth/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          clubName,
          bio,
          avatarUrl: avatarUrl || null,
          themeAccent,
          activeTitle,
          activeFrame,
          crestConfig: crest,
          jerseyConfig: jersey,
        }),
      });
      const d = await res.json();
      if (!res.ok) return toast.error(d.error || "Erro ao salvar.");
      document.documentElement.setAttribute("data-accent", themeAccent);
      await refreshSession();
      toast.success("Identidade do clube e perfil salvos!");
    } finally {
      setSaving(false);
    }
  };

  if (authLoading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-emerald-400" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="fp-card mx-auto max-w-md space-y-4 p-8 text-center">
        <h1 className="font-display text-2xl font-extrabold text-white">Meu Clube & Perfil</h1>
        <p className="text-sm text-slate-400">
          Faça login ou crie sua conta gratuita para personalizar escudo, uniforme, cores, avatar e visualizar seu histórico.
        </p>
        <Link href="/login" className="fp-btn-primary inline-flex rounded-xl px-6 py-3 text-sm">
          Entrar / Criar Conta
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-white sm:text-3xl">
            Personalização do Clube & Perfil
          </h1>
          <p className="text-xs text-slate-400">
            Crie seu escudo exclusivo, desenhe o uniforme oficial, troque o tema visual e acompanhe seu histórico de rodadas
          </p>
        </div>
        <button
          type="button"
          disabled={saving}
          onClick={handleSave}
          className="fp-btn-primary inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm"
        >
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          Salvar Personalização
        </button>
      </div>

      {/* Live Preview Header Card */}
      <div className="fp-card flex flex-wrap items-center justify-around gap-6 p-6">
        <div className="flex items-center gap-4">
          {avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={avatarUrl}
              alt={name}
              className="h-20 w-20 rounded-full border-2 border-[#00e676] object-cover object-top"
            />
          ) : (
            <UserCrestSvg config={crest} size={82} frame={activeFrame} />
          )}
          <div>
            <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-bold text-emerald-300 border border-emerald-500/35">
              Nv. {user.level} • {activeTitle}
            </span>
            <h2 className="mt-1 font-display text-2xl font-extrabold text-white">{clubName}</h2>
            <p className="text-xs text-slate-400">{name} • {user.email}</p>
          </div>
        </div>
        <div className="flex items-center gap-6">
          <div className="flex flex-col items-center gap-1">
            <UserCrestSvg config={crest} size={96} frame={activeFrame} />
            <span className="text-[10px] text-slate-400 uppercase tracking-wider">Escudo</span>
          </div>
          <div className="flex flex-col items-center gap-1">
            <JerseySvg config={jersey} size={112} number="10" />
            <span className="text-[10px] text-slate-400 uppercase tracking-wider">Manto #10</span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Profile Info & Avatar & Theme */}
        <div className="fp-card space-y-4 p-5">
          <div className="flex items-center gap-2">
            <Palette className="h-4 w-4 text-emerald-400" />
            <h3 className="font-display text-base font-bold text-white">Dados, Avatar & Tema</h3>
          </div>
          <div>
            <label className="mb-1 block text-xs text-slate-400">Nome do Técnico</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-950/70 px-3 py-2 text-xs text-white"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-slate-400">Nome do Clube</label>
            <input
              type="text"
              value={clubName}
              onChange={(e) => setClubName(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-950/70 px-3 py-2 text-xs text-white"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-slate-400">Biografia</label>
            <textarea
              rows={2}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-950/70 p-2.5 text-xs text-white"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs text-slate-400">Foto de Perfil</label>
            <div className="flex flex-wrap items-center gap-2">
              {AVATAR_PRESETS.map((src) => (
                <button
                  key={src}
                  type="button"
                  onClick={() => setAvatarUrl(src)}
                  className={`h-10 w-10 overflow-hidden rounded-full border-2 ${
                    avatarUrl === src ? "border-[#00e676]" : "border-slate-700"
                  }`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={src} alt="Avatar" className="h-full w-full object-cover object-top" />
                </button>
              ))}
              <label className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-slate-700 bg-slate-900 px-2.5 py-2 text-[11px] font-semibold text-slate-200 hover:border-emerald-400">
                <Upload className="h-3.5 w-3.5" />
                Upload
                <input type="file" accept="image/*" onChange={handleFileUpload} className="hidden" />
              </label>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs text-slate-400">Título Equipado</label>
              <select
                value={activeTitle}
                onChange={(e) => setActiveTitle(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs text-white"
              >
                {user.unlockedTitles.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-400">Moldura do Escudo</label>
              <select
                value={activeFrame}
                onChange={(e) => setActiveFrame(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs capitalize text-white"
              >
                {user.unlockedFrames.map((f) => (
                  <option key={f} value={f}>{f}</option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="mb-1.5 block text-xs text-slate-400">Tema Visual do App</label>
            <div className="grid grid-cols-4 gap-2 text-[11px]">
              {[
                { id: "emerald", label: "Verde", hex: "#00e676" },
                { id: "cyan", label: "Ciano", hex: "#22d3ee" },
                { id: "gold", label: "Ouro", hex: "#fbbf24" },
                { id: "violet", label: "Violeta", hex: "#a855f7" },
              ].map((th) => (
                <button
                  key={th.id}
                  type="button"
                  onClick={() => {
                    setThemeAccent(th.id as typeof themeAccent);
                    document.documentElement.setAttribute("data-accent", th.id);
                  }}
                  className={`flex flex-col items-center gap-1 rounded-xl border py-2 ${
                    themeAccent === th.id ? "border-white bg-slate-800" : "border-slate-800 bg-slate-950/60"
                  }`}
                >
                  <span style={{ backgroundColor: th.hex }} className="h-4 w-4 rounded-full" />
                  <span>{th.label}</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Crest Customizer */}
        <div className="fp-card space-y-4 p-5">
          <div className="flex items-center gap-2">
            <Shield className="h-4 w-4 text-emerald-400" />
            <h3 className="font-display text-base font-bold text-white">Editor de Escudo</h3>
          </div>
          <div>
            <label className="mb-1 block text-xs text-slate-400">Sigla (até 3 letras)</label>
            <input
              type="text"
              maxLength={3}
              value={crest.abbr}
              onChange={(e) => setCrest({ ...crest, abbr: e.target.value.toUpperCase() })}
              className="w-full rounded-xl border border-slate-700 bg-slate-950/70 px-3 py-2 font-mono text-sm uppercase text-white"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs text-slate-400">Formato</label>
              <select
                value={crest.shape}
                onChange={(e) => setCrest({ ...crest, shape: e.target.value as CrestConfig["shape"] })}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs text-white"
              >
                <option value="shield">Escudo Moderno</option>
                <option value="hexagon">Hexágono</option>
                <option value="classic">Clássico</option>
                <option value="circle">Circular</option>
                <option value="diamond">Diamante</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-400">Padrão</label>
              <select
                value={crest.pattern}
                onChange={(e) => setCrest({ ...crest, pattern: e.target.value as CrestConfig["pattern"] })}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs text-white"
              >
                <option value="diagonal">Faixa Diagonal</option>
                <option value="vertical">Listras Verticais</option>
                <option value="horizontal">Listras Horizontais</option>
                <option value="split">Meio a Meio</option>
                <option value="solid">Sólido</option>
              </select>
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs text-slate-400">Símbolo Central</label>
            <select
              value={crest.icon}
              onChange={(e) => setCrest({ ...crest, icon: e.target.value as CrestConfig["icon"] })}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs text-white"
            >
              <option value="star">Estrela</option>
              <option value="crown">Coroa</option>
              <option value="bolt">Raio</option>
              <option value="flame">Chama</option>
              <option value="ball">Bola</option>
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <label className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/60 px-3 py-2 text-xs">
              <span>Cor 1</span>
              <input
                type="color"
                value={crest.primaryColor}
                onChange={(e) => setCrest({ ...crest, primaryColor: e.target.value })}
                className="h-7 w-9 cursor-pointer bg-transparent"
              />
            </label>
            <label className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/60 px-3 py-2 text-xs">
              <span>Cor 2</span>
              <input
                type="color"
                value={crest.secondaryColor}
                onChange={(e) => setCrest({ ...crest, secondaryColor: e.target.value })}
                className="h-7 w-9 cursor-pointer bg-transparent"
              />
            </label>
          </div>
        </div>

        {/* Jersey Customizer */}
        <div className="fp-card space-y-4 p-5">
          <div className="flex items-center gap-2">
            <Shirt className="h-4 w-4 text-emerald-400" />
            <h3 className="font-display text-base font-bold text-white">Editor de Uniforme</h3>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs text-slate-400">Estampa</label>
              <select
                value={jersey.pattern}
                onChange={(e) => setJersey({ ...jersey, pattern: e.target.value as JerseyConfig["pattern"] })}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs text-white"
              >
                <option value="stripes">Listrada</option>
                <option value="hoops">Tricolor / Faixas</option>
                <option value="sash">Faixa Diagonal</option>
                <option value="sleeves">Mangas Contrastantes</option>
                <option value="solid">Lisa</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-400">Gola</label>
              <select
                value={jersey.collar}
                onChange={(e) => setJersey({ ...jersey, collar: e.target.value as JerseyConfig["collar"] })}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs text-white"
              >
                <option value="vneck">Gola V</option>
                <option value="round">Gola Careca</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <label className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/60 px-3 py-2 text-xs">
              <span>Principal</span>
              <input
                type="color"
                value={jersey.primaryColor}
                onChange={(e) => setJersey({ ...jersey, primaryColor: e.target.value })}
                className="h-7 w-9 cursor-pointer bg-transparent"
              />
            </label>
            <label className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/60 px-3 py-2 text-xs">
              <span>Secundária</span>
              <input
                type="color"
                value={jersey.secondaryColor}
                onChange={(e) => setJersey({ ...jersey, secondaryColor: e.target.value })}
                className="h-7 w-9 cursor-pointer bg-transparent"
              />
            </label>
            <label className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/60 px-3 py-2 text-xs">
              <span>Detalhes</span>
              <input
                type="color"
                value={jersey.accentColor}
                onChange={(e) => setJersey({ ...jersey, accentColor: e.target.value })}
                className="h-7 w-9 cursor-pointer bg-transparent"
              />
            </label>
            <label className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/60 px-3 py-2 text-xs">
              <span>Número</span>
              <input
                type="color"
                value={jersey.numberColor}
                onChange={(e) => setJersey({ ...jersey, numberColor: e.target.value })}
                className="h-7 w-9 cursor-pointer bg-transparent"
              />
            </label>
          </div>
        </div>
      </div>

      {/* Round Score History Table */}
      <div className="fp-card p-5">
        <div className="mb-3 flex items-center gap-2">
          <History className="h-4 w-4 text-emerald-400" />
          <h3 className="font-display text-base font-bold text-white">Histórico de Pontuações</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs tabular-nums">
            <thead className="border-b border-slate-800 text-[10px] text-slate-400 uppercase">
              <tr>
                <th className="py-2">Rodada</th>
                <th className="py-2">Status</th>
                <th className="py-2">Formação</th>
                <th className="py-2 text-right">Custo Elenco</th>
                <th className="py-2 text-right">Bônus Téc.</th>
                <th className="py-2 text-right">Pontuação</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {history.map((h) => (
                <tr key={h.roundNumber}>
                  <td className="py-2.5 font-bold text-white">{h.roundName}</td>
                  <td className="py-2.5 uppercase text-[10px] text-slate-400">{h.status}</td>
                  <td className="py-2.5 text-slate-300">{h.formation}</td>
                  <td className="py-2.5 text-right font-mono text-amber-300">{formatCoins(h.totalCost)}</td>
                  <td className="py-2.5 text-right font-mono text-violet-300">+{formatPoints(h.coachBonusPoints)}</td>
                  <td className="py-2.5 text-right font-mono font-extrabold text-emerald-400">
                    {formatPoints(h.totalPoints)}
                  </td>
                </tr>
              ))}
              {history.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-400">
                    Nenhuma rodada registrada ainda. Salve sua primeira escalação!
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
