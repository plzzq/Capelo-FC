import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatCoins(value: number | null | undefined): string {
  const num = Number.isFinite(Number(value)) ? Number(value) : 0;
  return `F$ ${num.toFixed(2).replace(".", ",")}`;
}

export function formatPoints(value: number | null | undefined, signed = false): string {
  const num = Number.isFinite(Number(value)) ? Number(value) : 0;
  const formatted = num.toFixed(2).replace(".", ",");
  if (signed && num > 0) return `+${formatted}`;
  return formatted;
}

export function formatVariation(value: number | null | undefined): string {
  const num = Number.isFinite(Number(value)) ? Number(value) : 0;
  const formatted = num.toFixed(2).replace(".", ",");
  if (num > 0) return `+${formatted}`;
  return formatted;
}

export function generateCode(prefix = "", length = 6): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = prefix;
  for (let i = 0; i < length; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

export type PlayerPosition = "GOL" | "LAT" | "ZAG" | "MEI" | "ATA" | "TEC";
export type PlayerStatus = "provavel" | "duvida" | "suspenso" | "lesionado";

export const POSITION_META: Record<
  PlayerPosition,
  { label: string; plural: string; short: string; color: string; avatar: string }
> = {
  GOL: {
    label: "Goleiro",
    plural: "Goleiros",
    short: "GOL",
    color: "bg-amber-500/15 text-amber-300 border-amber-500/35",
    avatar: "/images/avatar-gk.png",
  },
  LAT: {
    label: "Lateral",
    plural: "Laterais",
    short: "LAT",
    color: "bg-sky-500/15 text-sky-300 border-sky-500/35",
    avatar: "/images/avatar-def.png",
  },
  ZAG: {
    label: "Zagueiro",
    plural: "Zagueiros",
    short: "ZAG",
    color: "bg-blue-500/15 text-blue-300 border-blue-500/35",
    avatar: "/images/avatar-def.png",
  },
  MEI: {
    label: "Meia",
    plural: "Meio-campistas",
    short: "MEI",
    color: "bg-emerald-500/15 text-emerald-300 border-emerald-500/35",
    avatar: "/images/avatar-mid.png",
  },
  ATA: {
    label: "Atacante",
    plural: "Atacantes",
    short: "ATA",
    color: "bg-rose-500/15 text-rose-300 border-rose-500/35",
    avatar: "/images/avatar-fwd.png",
  },
  TEC: {
    label: "Técnico",
    plural: "Técnicos",
    short: "TEC",
    color: "bg-violet-500/15 text-violet-300 border-violet-500/35",
    avatar: "/images/avatar-coach.png",
  },
};

export const STATUS_META: Record<
  PlayerStatus,
  { label: string; dot: string; badge: string }
> = {
  provavel: {
    label: "Provável",
    dot: "bg-emerald-400",
    badge: "bg-emerald-500/15 text-emerald-300 border-emerald-500/35",
  },
  duvida: {
    label: "Dúvida",
    dot: "bg-amber-400",
    badge: "bg-amber-500/15 text-amber-300 border-amber-500/35",
  },
  suspenso: {
    label: "Suspenso",
    dot: "bg-red-500",
    badge: "bg-red-500/15 text-red-300 border-red-500/35",
  },
  lesionado: {
    label: "Lesionado",
    dot: "bg-rose-500",
    badge: "bg-rose-500/15 text-rose-300 border-rose-500/35",
  },
};

export function getPositionAvatar(position: string): string {
  const key = position.toUpperCase() as PlayerPosition;
  return POSITION_META[key]?.avatar ?? "/images/avatar-mid.png";
}

export function getLevelFromXp(xp: number): {
  level: number;
  currentLevelXp: number;
  nextLevelXp: number;
  progressPct: number;
} {
  const safeXp = Math.max(0, Math.floor(xp));
  const level = Math.floor(safeXp / 250) + 1;
  const currentLevelXp = safeXp % 250;
  const nextLevelXp = 250;
  return {
    level,
    currentLevelXp,
    nextLevelXp,
    progressPct: Math.min(100, Math.round((currentLevelXp / nextLevelXp) * 100)),
  };
}

export function formatDateTimeBr(value: string | Date): string {
  const d = typeof value === "string" ? new Date(value) : value;
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(d);
}
