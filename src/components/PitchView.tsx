"use client";

import React from "react";
import { FORMATIONS, type PitchSlot } from "@/lib/scoring";
import { cn, formatCoins, formatPoints, getPositionAvatar, STATUS_META, type PlayerStatus } from "@/lib/utils";
import { proxyImg } from "@/lib/img-proxy";
import { Plus, Crown, X } from "lucide-react";
import { ClubBadge } from "./BrandMark";

export interface PitchPlayerData {
  id: number;
  nickname: string;
  position: string;
  status?: string;
  price: number;
  avgPoints?: number;
  lastPoints?: number;
  roundPoints?: number;
  photoUrl?: string | null;
  clubShort: string;
  clubColor: string;
  tacticalStyle?: string | null;
}

export function PitchView({
  formation,
  slots,
  selectedSlotKey,
  captainPlayerId,
  showLivePoints = false,
  compact = false,
  interactive = true,
  onSlotClick,
  onRemoveSlot,
  onSetCaptain,
}: {
  formation: string;
  slots: Record<string, PitchPlayerData | undefined>;
  selectedSlotKey?: string | null;
  captainPlayerId?: number | null;
  showLivePoints?: boolean;
  compact?: boolean;
  interactive?: boolean;
  onSlotClick?: (slot: PitchSlot) => void;
  onRemoveSlot?: (slotKey: string) => void;
  onSetCaptain?: (playerId: number) => void;
}) {
  const def = FORMATIONS[formation] ?? FORMATIONS["4-3-3"];

  return (
    <div
      className={cn(
        "fp-pitch-surface relative w-full overflow-hidden rounded-2xl border border-emerald-500/30 select-none",
        compact ? "aspect-[4/4.6] min-h-[340px]" : "aspect-[4/4.9] min-h-[540px] sm:aspect-[4/4.4] sm:min-h-[600px]"
      )}
    >
      {/* Crisp Architectural White Pitch Lines SVG */}
      <svg
        viewBox="0 0 400 460"
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-0 h-full w-full opacity-50"
      >
        <rect x="16" y="16" width="368" height="428" fill="none" stroke="#ffffff" strokeWidth="2" rx="3" />
        {/* Halfway line & center circle */}
        <line x1="16" y1="230" x2="384" y2="230" stroke="#ffffff" strokeWidth="1.8" />
        <circle cx="200" cy="230" r="46" fill="none" stroke="#ffffff" strokeWidth="1.8" />
        <circle cx="200" cy="230" r="3.2" fill="#ffffff" />
        {/* Top Penalty Area */}
        <rect x="104" y="16" width="192" height="68" fill="none" stroke="#ffffff" strokeWidth="1.8" />
        <rect x="150" y="16" width="100" height="26" fill="none" stroke="#ffffff" strokeWidth="1.6" />
        <circle cx="200" cy="64" r="2.6" fill="#ffffff" />
        <path d="M 164 84 A 42 36 0 0 0 236 84" fill="none" stroke="#ffffff" strokeWidth="1.6" />
        {/* Bottom Penalty Area */}
        <rect x="104" y="376" width="192" height="68" fill="none" stroke="#ffffff" strokeWidth="1.8" />
        <rect x="150" y="418" width="100" height="26" fill="none" stroke="#ffffff" strokeWidth="1.6" />
        <circle cx="200" cy="396" r="2.6" fill="#ffffff" />
        <path d="M 164 376 A 42 36 0 0 1 236 376" fill="none" stroke="#ffffff" strokeWidth="1.6" />
        {/* Corner arcs */}
        <path d="M 16 26 A 10 10 0 0 0 26 16" fill="none" stroke="#ffffff" strokeWidth="1.5" />
        <path d="M 374 16 A 10 10 0 0 0 384 26" fill="none" stroke="#ffffff" strokeWidth="1.5" />
        <path d="M 16 434 A 10 10 0 0 1 26 444" fill="none" stroke="#ffffff" strokeWidth="1.5" />
        <path d="M 384 434 A 10 10 0 0 0 374 444" fill="none" stroke="#ffffff" strokeWidth="1.5" />
        {/* Coach Technical Area Box */}
        <rect
          x="22"
          y="376"
          width="66"
          height="60"
          fill="rgba(0,0,0,0.22)"
          stroke="rgba(255,255,255,0.45)"
          strokeDasharray="4 4"
          strokeWidth="1.2"
          rx="6"
        />
      </svg>

      {/* Watermark Tag */}
      <div className="pointer-events-none absolute top-3 left-1/2 -translate-x-1/2 rounded-full bg-black/40 px-3 py-0.5 text-[10px] font-bold tracking-widest text-emerald-200/80 uppercase backdrop-blur-xs">
        {def.id} • CAPELO FC
      </div>

      {/* Player Tokens */}
      {def.slots.map((slot) => {
        const player = slots[slot.key];
        const isSelected = selectedSlotKey === slot.key;
        const isCaptain = Boolean(player && captainPlayerId === player.id && player.position !== "TEC");
        const statusDot = player?.status
          ? STATUS_META[player.status as PlayerStatus]?.dot
          : undefined;

        return (
          <div
            key={slot.key}
            style={{ left: `${slot.x}%`, top: `${slot.y}%` }}
            className="group absolute -translate-x-1/2 -translate-y-1/2"
          >
            {player ? (
              <div className="relative flex flex-col items-center">
                {/* Hover Actions when editable */}
                {interactive && onRemoveSlot && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onRemoveSlot(slot.key);
                    }}
                    title="Vender / Remover"
                    className="absolute -top-1.5 -right-2 z-20 flex h-5 w-5 items-center justify-center rounded-full border border-red-400/70 bg-red-600 text-white shadow-md opacity-100 transition hover:scale-110 sm:opacity-0 sm:group-hover:opacity-100"
                  >
                    <X className="h-3 w-3" />
                  </button>
                )}
                {interactive && onSetCaptain && player.position !== "TEC" && !isCaptain && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onSetCaptain(player.id);
                    }}
                    title="Definir como Capitão (1,5x)"
                    className="absolute -top-1.5 -left-2 z-20 flex h-5 w-5 items-center justify-center rounded-full border border-amber-300/80 bg-slate-950/90 text-amber-400 shadow-md opacity-0 transition hover:scale-110 hover:bg-amber-400 hover:text-black group-hover:opacity-100"
                  >
                    <Crown className="h-3 w-3" />
                  </button>
                )}

                <button
                  type="button"
                  disabled={!interactive}
                  onClick={() => interactive && onSlotClick?.(slot)}
                  className={cn(
                    "relative flex flex-col items-center transition-transform",
                    interactive && "cursor-pointer hover:scale-105",
                    isSelected && "scale-108"
                  )}
                >
                  <div
                    style={{ borderColor: isCaptain ? "#fbbf24" : player.clubColor }}
                    className={cn(
                      "relative overflow-hidden rounded-full border-[2.5px] bg-slate-950 shadow-[0_8px_18px_rgba(0,0,0,0.65)]",
                      compact ? "h-10 w-10" : "h-12 w-12 sm:h-14 sm:w-14",
                      isSelected && "ring-3 ring-[#00e676]",
                      isCaptain && "ring-2 ring-amber-400/70"
                    )}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={proxyImg(player.photoUrl) || getPositionAvatar(player.position)}
                      alt={player.nickname}
                      className="h-full w-full object-cover object-top"
                    />
                  </div>

                  {/* Captain Crown Badge */}
                  {isCaptain && (
                    <span className="absolute -top-1.5 -left-1 flex h-5 w-5 items-center justify-center rounded-full bg-amber-400 text-[10px] font-black text-slate-950 shadow-md ring-2 ring-slate-950">
                      C
                    </span>
                  )}

                  {/* Status Dot */}
                  {statusDot && !isCaptain && (
                    <span
                      className={`absolute top-0 left-0.5 h-2.5 w-2.5 rounded-full ring-2 ring-slate-950 ${statusDot}`}
                    />
                  )}

                  {/* Club tag on avatar bottom */}
                  <span
                    style={{ backgroundColor: player.clubColor }}
                    className="-mt-2 z-10 rounded px-1.5 py-[1px] text-[8.5px] font-black tracking-wide text-white shadow ring-1 ring-black/60"
                  >
                    {player.clubShort}
                  </span>

                  {/* Name & Metrics Pill */}
                  <div
                    className={cn(
                      "mt-0.5 flex flex-col items-center rounded-lg border border-slate-700/90 bg-[#0b121b]/95 px-2 py-0.5 shadow-lg backdrop-blur-xs",
                      compact ? "min-w-[66px] max-w-[82px]" : "min-w-[78px] max-w-[106px]"
                    )}
                  >
                    <span className="w-full truncate text-center text-[10px] font-bold leading-tight text-white sm:text-[11px]">
                      {player.nickname}
                    </span>
                    <span className="font-mono text-[9px] font-semibold leading-tight tabular-nums text-emerald-300">
                      {showLivePoints
                        ? `${formatPoints(player.roundPoints ?? 0)} pts`
                        : `${formatCoins(player.price)}`}
                    </span>
                  </div>
                </button>
              </div>
            ) : (
              <button
                type="button"
                disabled={!interactive}
                onClick={() => interactive && onSlotClick?.(slot)}
                className={cn(
                  "flex flex-col items-center gap-1 transition-transform",
                  interactive && "cursor-pointer hover:scale-105"
                )}
              >
                <span
                  className={cn(
                    "flex items-center justify-center rounded-full border-2 border-dashed bg-black/40 text-emerald-300 backdrop-blur-xs transition",
                    compact ? "h-10 w-10" : "h-12 w-12 sm:h-14 sm:w-14",
                    isSelected
                      ? "border-[#00e676] bg-emerald-500/25 ring-4 ring-emerald-500/25"
                      : "border-emerald-300/60 hover:border-[#00e676] hover:bg-emerald-500/15"
                  )}
                >
                  <Plus className="h-5 w-5" />
                </span>
                <span className="rounded-md bg-black/70 px-2 py-0.5 text-[10px] font-bold tracking-wide text-emerald-200 border border-white/10">
                  {slot.label}
                </span>
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}
