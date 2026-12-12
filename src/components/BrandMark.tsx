"use client";

import React, { useId } from "react";
import type { CrestConfig, JerseyConfig } from "@/db/schema";
import { DEFAULT_CREST, DEFAULT_JERSEY } from "@/db/schema";
import { proxyImg } from "@/lib/img-proxy";

export function CapeloLogo({ size = 34 }: { size?: number }) {
  const uid = useId();
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="shrink-0 drop-shadow-[0_0_12px_rgba(0,230,118,0.4)]"
    >
      <defs>
        <linearGradient id={`${uid}-grad`} x1="6" y1="4" x2="42" y2="44" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#00e676" />
          <stop offset="55%" stopColor="#00b85e" />
          <stop offset="100%" stopColor="#065f46" />
        </linearGradient>
        <linearGradient id={`${uid}-bg`} x1="10" y1="6" x2="38" y2="42" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#12281f" />
          <stop offset="100%" stopColor="#070f0c" />
        </linearGradient>
      </defs>
      <path
        d="M24 3L41 10V23.5C41 34.4 33.6 41.9 24 45C14.4 41.9 7 34.4 7 23.5V10L24 3Z"
        fill={`url(#${uid}-bg)`}
        stroke={`url(#${uid}-grad)`}
        strokeWidth="2.8"
      />
      {/* Capa esvoaçante formando um "C" */}
      <path
        d="M32.5 16.5C27.5 12.6 18.6 13.6 16.4 20.4C14.6 26.2 16.8 32.6 23.6 34.2C27.2 35 30.4 33.6 32.2 31"
        stroke={`url(#${uid}-grad)`}
        strokeWidth="4.2"
        strokeLinecap="round"
        fill="none"
      />
      {/* Ponta da capa ao vento */}
      <path d="M16.4 20.4L10.6 29.6L16.8 27.6Z" fill="#00e676" opacity="0.9" />
      {/* Bola na abertura do "C" */}
      <circle cx="34" cy="27" r="4.6" fill="#f8fafc" />
      <path d="M34 24.6L35.6 25.8L35 27.7H33L32.4 25.8Z" fill="#00b85e" />
    </svg>
  );
}

export function ClubBadge({
  shortName,
  primaryColor = "#00e676",
  secondaryColor = "#ffffff",
  logoUrl,
  size = 28,
}: {
  shortName: string;
  primaryColor?: string;
  secondaryColor?: string;
  logoUrl?: string | null;
  size?: number;
}) {
  const fontSize = Math.max(8, Math.round(size * 0.33));
  const code = shortName.slice(0, 3).toUpperCase();
  const [failed, setFailed] = React.useState(false);

  // Use Wikipedia CDN logo if provided, then try local /images/clubs/<SIGLA>.png,
  // with a colored initials fallback for clubs without any image.
  const imgSrc = !failed ? (logoUrl ? proxyImg(logoUrl) : `/images/clubs/${code}.png`) : null;

  if (imgSrc) {
    return (
      <span
        style={{
          width: size,
          height: size,
          background: `linear-gradient(145deg, ${primaryColor}22 0%, #090d12 90%)`,
          borderColor: `${secondaryColor}55`,
        }}
        className="inline-flex shrink-0 items-center justify-center overflow-hidden rounded-lg border shadow-sm select-none"
        title={shortName}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={imgSrc}
          alt={`Escudo ${shortName}`}
          width={size}
          height={size}
          onError={() => setFailed(true)}
          style={{ width: size * 0.86, height: size * 0.86, objectFit: "contain" }}
          className="drop-shadow-sm"
        />
      </span>
    );
  }

  return (
    <span
      style={{
        width: size,
        height: size,
        background: `linear-gradient(145deg, ${primaryColor} 0%, ${primaryColor}cc 68%, #090d12 100%)`,
        borderColor: `${secondaryColor}70`,
        fontSize,
      }}
      className="inline-flex shrink-0 items-center justify-center rounded-lg border font-display font-extrabold tracking-tight text-white shadow-sm select-none"
      title={shortName}
    >
      {code}
    </span>
  );
}

export function UserCrestSvg({
  config,
  size = 44,
  frame,
}: {
  config?: Partial<CrestConfig> | null;
  size?: number;
  frame?: string;
}) {
  const uid = useId();
  const c: CrestConfig = { ...DEFAULT_CREST, ...(config ?? {}) };

  const clipPathElement = () => {
    switch (c.shape) {
      case "hexagon":
        return <polygon points="32,4 56,18 56,46 32,60 8,46 8,18" />;
      case "circle":
        return <circle cx="32" cy="32" r="27" />;
      case "diamond":
        return <polygon points="32,3 59,32 32,61 5,32" />;
      case "classic":
        return <path d="M10 8H54V30C54 45 43 56 32 60C21 56 10 45 10 30V8Z" />;
      default:
        return <path d="M32 4L55 13V30C55 45 45 55 32 60C19 55 9 45 9 30V13L32 4Z" />;
    }
  };

  const renderPattern = () => {
    switch (c.pattern) {
      case "vertical":
        return (
          <>
            <rect x="0" y="0" width="64" height="64" fill={c.secondaryColor} />
            <rect x="14" y="0" width="10" height="64" fill={c.primaryColor} />
            <rect x="40" y="0" width="10" height="64" fill={c.primaryColor} />
          </>
        );
      case "horizontal":
        return (
          <>
            <rect x="0" y="0" width="64" height="64" fill={c.secondaryColor} />
            <rect x="0" y="16" width="64" height="12" fill={c.primaryColor} />
            <rect x="0" y="38" width="64" height="12" fill={c.primaryColor} />
          </>
        );
      case "diagonal":
        return (
          <>
            <rect x="0" y="0" width="64" height="64" fill={c.secondaryColor} />
            <polygon points="-8,52 52,-8 68,8 8,68" fill={c.primaryColor} />
          </>
        );
      case "split":
        return (
          <>
            <rect x="0" y="0" width="32" height="64" fill={c.primaryColor} />
            <rect x="32" y="0" width="32" height="64" fill={c.secondaryColor} />
          </>
        );
      default:
        return <rect x="0" y="0" width="64" height="64" fill={c.primaryColor} />;
    }
  };

  const renderIcon = () => {
    switch (c.icon) {
      case "crown":
        return <path d="M23 23L26 16L32 20L38 16L41 23H23Z" fill="#ffffff" opacity="0.92" />;
      case "bolt":
        return <polygon points="34,12 25,24 31,24 29,31 39,20 33,20" fill="#ffffff" opacity="0.95" />;
      case "flame":
        return <path d="M32 12C35 16 39 19 37 24C36 27 34 28 32 28C29 28 27 26 27 23C27 19 30 16 32 12Z" fill="#ffffff" opacity="0.92" />;
      case "ball":
        return (
          <g opacity="0.92">
            <circle cx="32" cy="20" r="6" fill="#ffffff" />
            <polygon points="32,16 35,19 34,23 30,23 29,19" fill={c.secondaryColor} />
          </g>
        );
      default:
        return (
          <polygon
            points="32,13 34.4,18 40,18.7 36,22.4 37,28 32,25.2 27,28 28,22.4 24,18.7 29.6,18"
            fill="#ffffff"
            opacity="0.95"
          />
        );
    }
  };

  const frameClass =
    frame === "gold"
      ? "ring-2 ring-amber-400 shadow-[0_0_16px_rgba(251,191,36,0.45)] rounded-full p-0.5"
      : frame === "cyan"
      ? "ring-2 ring-cyan-400 shadow-[0_0_16px_rgba(34,211,238,0.4)] rounded-full p-0.5"
      : frame === "violet"
      ? "ring-2 ring-purple-400 shadow-[0_0_16px_rgba(168,85,247,0.4)] rounded-full p-0.5"
      : frame === "flame"
      ? "ring-2 ring-orange-500 shadow-[0_0_16px_rgba(249,115,22,0.45)] rounded-full p-0.5"
      : "";

  return (
    <span className={`inline-flex shrink-0 items-center justify-center ${frameClass}`}>
      <svg width={size} height={size} viewBox="0 0 64 64" fill="none">
        <defs>
          <clipPath id={`${uid}-clip`}>{clipPathElement()}</clipPath>
        </defs>
        <g clipPath={`url(#${uid}-clip)`}>
          {renderPattern()}
          <rect x="0" y="29" width="64" height="17" fill="rgba(5,10,16,0.68)" />
          {renderIcon()}
          <text
            x="32"
            y="42"
            textAnchor="middle"
            fill="#ffffff"
            fontSize="13.5"
            fontWeight="800"
            fontFamily="system-ui, sans-serif"
            letterSpacing="0.8"
          >
            {(c.abbr || "FPR").slice(0, 3).toUpperCase()}
          </text>
        </g>
        <g fill="none" stroke="rgba(255,255,255,0.72)" strokeWidth="2.4">
          {clipPathElement()}
        </g>
      </svg>
    </span>
  );
}

export function JerseySvg({
  config,
  size = 136,
  number = "10",
}: {
  config?: Partial<JerseyConfig> | null;
  size?: number;
  number?: string;
}) {
  const uid = useId();
  const j: JerseyConfig = { ...DEFAULT_JERSEY, ...(config ?? {}) };
  const bodyPath =
    "M34 14L48 8H72L86 14L108 32L96 52L84 44V108H36V44L24 52L12 32L34 14Z";

  return (
    <svg width={size} height={size} viewBox="0 0 120 116" fill="none" className="drop-shadow-[0_14px_22px_rgba(0,0,0,0.6)]">
      <defs>
        <clipPath id={`${uid}-body`}>
          <path d={bodyPath} />
        </clipPath>
      </defs>
      <g clipPath={`url(#${uid}-body)`}>
        <rect x="0" y="0" width="120" height="120" fill={j.primaryColor} />
        {j.pattern === "stripes" && (
          <>
            <rect x="42" y="0" width="10" height="120" fill={j.secondaryColor} />
            <rect x="68" y="0" width="10" height="120" fill={j.secondaryColor} />
          </>
        )}
        {j.pattern === "hoops" && (
          <>
            <rect x="0" y="28" width="120" height="14" fill={j.secondaryColor} />
            <rect x="0" y="56" width="120" height="14" fill={j.secondaryColor} />
            <rect x="0" y="84" width="120" height="14" fill={j.secondaryColor} />
          </>
        )}
        {j.pattern === "sash" && (
          <polygon points="24,12 46,12 96,112 74,112" fill={j.secondaryColor} />
        )}
        {j.pattern === "sleeves" && (
          <>
            <rect x="0" y="0" width="36" height="60" fill={j.secondaryColor} />
            <rect x="84" y="0" width="36" height="60" fill={j.secondaryColor} />
          </>
        )}
        {/* Sleeve cuffs */}
        <path d="M12 32L24 52" stroke={j.accentColor} strokeWidth="5" />
        <path d="M108 32L96 52" stroke={j.accentColor} strokeWidth="5" />
        {/* Subtle torso lighting */}
        <rect x="36" y="8" width="48" height="100" fill="url(#fp-shirt-shade)" opacity="0.18" />
        {/* Collar */}
        {j.collar === "vneck" ? (
          <path d="M47 8L60 25L73 8" fill="#0b1016" stroke={j.accentColor} strokeWidth="3.5" />
        ) : (
          <path d="M46 8C48 20 72 20 74 8" fill="#0b1016" stroke={j.accentColor} strokeWidth="3.5" />
        )}
        {/* Crest badge dot */}
        <circle cx="72" cy="36" r="5" fill={j.accentColor} opacity="0.9" />
        {/* Jersey Number */}
        <text
          x="60"
          y="78"
          textAnchor="middle"
          fill={j.numberColor}
          fontSize="30"
          fontWeight="900"
          fontFamily="system-ui, sans-serif"
          stroke="rgba(0,0,0,0.45)"
          strokeWidth="1.2"
        >
          {number}
        </text>
      </g>
      <defs>
        <linearGradient id="fp-shirt-shade" x1="36" y1="0" x2="84" y2="0" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#000" />
          <stop offset="50%" stopColor="#fff" />
          <stop offset="100%" stopColor="#000" />
        </linearGradient>
      </defs>
      <path d={bodyPath} stroke="rgba(255,255,255,0.22)" strokeWidth="2" />
    </svg>
  );
}
