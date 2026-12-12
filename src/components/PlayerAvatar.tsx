"use client";

import React from "react";
import { getPositionAvatar, STATUS_META, type PlayerStatus } from "@/lib/utils";
import { ClubBadge } from "./BrandMark";
import { proxyImg } from "@/lib/img-proxy";

export function PlayerAvatar({
  nickname,
  position,
  photoUrl,
  clubShort,
  clubColor = "#00e676",
  clubSecondary = "#ffffff",
  clubLogoUrl,
  status,
  size = 44,
}: {
  nickname: string;
  position: string;
  photoUrl?: string | null;
  clubShort?: string;
  clubColor?: string;
  clubSecondary?: string;
  clubLogoUrl?: string | null;
  status?: string;
  size?: number;
}) {
  const src = proxyImg(photoUrl) || getPositionAvatar(position);
  const statusInfo = status ? STATUS_META[status as PlayerStatus] : null;

  return (
    <div
      style={{ width: size, height: size, borderColor: `${clubColor}90` }}
      className="relative shrink-0 rounded-full border-2 bg-slate-900 shadow-md"
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        alt={nickname}
        className="h-full w-full rounded-full object-cover object-top"
      />
      {clubShort && (
        <span className="absolute -right-1 -bottom-1">
          <ClubBadge
            shortName={clubShort}
            primaryColor={clubColor}
            secondaryColor={clubSecondary}
            logoUrl={clubLogoUrl}
            size={Math.max(17, Math.round(size * 0.42))}
          />
        </span>
      )}
      {statusInfo && (
        <span
          title={statusInfo.label}
          className={`absolute -top-0.5 -left-0.5 h-3 w-3 rounded-full ring-2 ring-[#0f1621] ${statusInfo.dot}`}
        />
      )}
    </div>
  );
}
