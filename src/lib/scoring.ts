import type { PlayerPosition } from "./utils";

export const SCORING_WEIGHTS = {
  goals: 8.0,
  assists: 5.0,
  shotsSaved: 1.2,
  tackles: 1.5,
  saves: 1.0,
  penaltiesSaved: 7.0,
  goalsConceded: -2.0, // Applies strictly to GOL, LAT, ZAG
  yellowCards: -1.0,
  redCards: -3.0,
  fouls: -0.5,
} as const;

export const SCORING_RULES_TABLE = [
  { code: "G", key: "goals", label: "Gol marcado", points: 8.0, note: "Qualquer posição" },
  { code: "A", key: "assists", label: "Assistência", points: 5.0, note: "Passe direto para gol" },
  { code: "DP", key: "penaltiesSaved", label: "Pênalti defendido", points: 7.0, note: "Goleiros" },
  { code: "DS", key: "tackles", label: "Desarme certo", points: 1.5, note: "Recuperação de posse" },
  { code: "FD", key: "shotsSaved", label: "Finalização defendida", points: 1.2, note: "Chute no alvo" },
  { code: "DE", key: "saves", label: "Defesa de goleiro", points: 1.0, note: "Defesa difícil/simples" },
  { code: "FC", key: "fouls", label: "Falta cometida", points: -0.5, note: "Qualquer posição" },
  { code: "CA", key: "yellowCards", label: "Cartão amarelo", points: -1.0, note: "Advertência" },
  { code: "GS", key: "goalsConceded", label: "Gol sofrido", points: -2.0, note: "Apenas GOL, LAT e ZAG" },
  { code: "CV", key: "redCards", label: "Cartão vermelho", points: -3.0, note: "Expulsão" },
] as const;

export const CAPTAIN_MULTIPLIER = 1.5;

export interface RawMatchStats {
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
  adminAdjustment?: number;
}

const DEFENSIVE_POSITIONS = new Set(["GOL", "LAT", "ZAG"]);

export function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

/**
 * Official Capelo FC match score calculation.
 */
export function calculatePlayerPoints(
  position: string,
  stats: RawMatchStats
): number {
  const pos = position.toUpperCase();
  const defensivePenalty = DEFENSIVE_POSITIONS.has(pos)
    ? (stats.goalsConceded || 0) * SCORING_WEIGHTS.goalsConceded
    : 0;

  const raw =
    (stats.goals || 0) * SCORING_WEIGHTS.goals +
    (stats.assists || 0) * SCORING_WEIGHTS.assists +
    (stats.shotsSaved || 0) * SCORING_WEIGHTS.shotsSaved +
    (stats.tackles || 0) * SCORING_WEIGHTS.tackles +
    (stats.saves || 0) * SCORING_WEIGHTS.saves +
    (stats.penaltiesSaved || 0) * SCORING_WEIGHTS.penaltiesSaved +
    defensivePenalty +
    (stats.yellowCards || 0) * SCORING_WEIGHTS.yellowCards +
    (stats.redCards || 0) * SCORING_WEIGHTS.redCards +
    (stats.fouls || 0) * SCORING_WEIGHTS.fouls +
    (stats.adminAdjustment || 0);

  return round2(raw);
}

/**
 * Limited strategic bonus awarded by the selected coach's tactical style.
 * Capped strictly (default +2.0 pts) to keep the game fair and skill-based.
 */
export function calculateCoachTacticalBonus(
  tacticalStyle: string | null | undefined,
  starterPoints: Array<{ position: string; points: number }>,
  cap = 2.0
): number {
  if (!tacticalStyle) return 0;
  const maxBonus = Math.min(2.5, Math.max(0, cap));
  let base = 0;
  let rate = 0;

  if (tacticalStyle === "ofensivo") {
    base = starterPoints
      .filter((p) => p.position === "ATA" && p.points > 0)
      .reduce((sum, p) => sum + p.points, 0);
    rate = 0.05;
  } else if (tacticalStyle === "defensivo") {
    base = starterPoints
      .filter((p) => DEFENSIVE_POSITIONS.has(p.position) && p.points > 0)
      .reduce((sum, p) => sum + p.points, 0);
    rate = 0.06;
  } else if (tacticalStyle === "equilibrado") {
    base = starterPoints
      .filter((p) => p.position === "MEI" && p.points > 0)
      .reduce((sum, p) => sum + p.points, 0);
    rate = 0.04;
  }

  return round2(Math.min(maxBonus, Math.max(0, base * rate)));
}

export interface LineupScoreInput {
  playerId: number;
  position: string;
  basePoints: number;
  tacticalStyle?: string | null;
  coachBonusCap?: number;
}

export function calculateLineupTotal(
  members: LineupScoreInput[],
  captainPlayerId: number | null
): { totalPoints: number; coachBonusPoints: number } {
  let subtotal = 0;
  let coach: LineupScoreInput | undefined;

  for (const m of members) {
    if (m.position === "TEC") {
      coach = m;
    }
    const isCap = captainPlayerId !== null && m.playerId === captainPlayerId && m.position !== "TEC";
    subtotal += isCap ? m.basePoints * CAPTAIN_MULTIPLIER : m.basePoints;
  }

  const coachBonusPoints = coach
    ? calculateCoachTacticalBonus(
        coach.tacticalStyle,
        members.map((m) => ({ position: m.position, points: m.basePoints })),
        coach.coachBonusCap ?? 2.0
      )
    : 0;

  return {
    coachBonusPoints: round2(coachBonusPoints),
    totalPoints: round2(subtotal + coachBonusPoints),
  };
}

/**
 * Expected score used by the market valuation algorithm.
 */
export function getExpectedPointsForPrice(currentPrice: number): number {
  return round2(Math.max(1.0, currentPrice * 0.45));
}

/**
 * Minimum score needed in the next round for a player to gain price (valorizar).
 */
export function getMinPointsToAppreciate(
  currentPrice: number,
  lastPoints: number,
  gamesPlayed: number
): number {
  const expected = getExpectedPointsForPrice(currentPrice);
  const momentumAnchor = gamesPlayed > 0 ? lastPoints * 0.35 + expected * 0.65 : expected;
  return round2(momentumAnchor);
}

/**
 * Dynamic player price valuation algorithm based on performance,
 * current price, recent baseline, and games-played volatility smoothing.
 */
export function calculateNewPlayerPrice(params: {
  currentPrice: number;
  roundPoints: number;
  lastPoints: number;
  gamesPlayed: number;
}): { newPrice: number; variation: number; expectedPoints: number } {
  const { currentPrice, roundPoints, lastPoints, gamesPlayed } = params;
  const expectedPoints = getMinPointsToAppreciate(currentPrice, lastPoints, gamesPlayed);
  const delta = roundPoints - expectedPoints;

  // Higher volatility earlier in the season, smoother once games accumulate
  const volatility = gamesPlayed <= 2 ? 0.36 : gamesPlayed <= 5 ? 0.27 : 0.21;
  // Gentle price tier scaling so expensive stars need stronger scores to surge
  const tierFactor = currentPrice >= 15 ? 0.85 : currentPrice <= 6 ? 1.15 : 1.0;

  let rawVariation = delta * volatility * tierFactor;
  rawVariation = Math.max(-3.5, Math.min(4.0, rawVariation));

  const newPrice = round2(Math.max(1.0, Math.min(35.0, currentPrice + rawVariation)));
  const variation = round2(newPrice - currentPrice);

  return {
    newPrice,
    variation,
    expectedPoints,
  };
}

/**
 * Score a user's match prediction (Modo Palpites - virtual points only).
 */
export function scorePrediction(params: {
  predictedHome: number;
  predictedAway: number;
  predictedWinner: string;
  predictedTotalGoals: string;
  actualHome: number;
  actualAway: number;
}): { points: number; exactScore: boolean; rightWinner: boolean; rightGoalsLine: boolean } {
  const actualWinner =
    params.actualHome > params.actualAway
      ? "home"
      : params.actualHome < params.actualAway
      ? "away"
      : "draw";
  const actualTotal = params.actualHome + params.actualAway;
  const actualLine = actualTotal >= 3 ? "over_2_5" : "under_2_5";

  const exactScore =
    params.predictedHome === params.actualHome &&
    params.predictedAway === params.actualAway;
  const rightWinner = params.predictedWinner === actualWinner;
  const rightGoalsLine = params.predictedTotalGoals === actualLine;

  let points = 0;
  if (exactScore) {
    points += 10;
  } else if (rightWinner) {
    points += 4;
  }
  if (rightGoalsLine) {
    points += 3;
  }

  return { points, exactScore, rightWinner, rightGoalsLine };
}

export interface PitchSlot {
  key: string;
  position: PlayerPosition;
  label: string;
  x: number; // 0-100% left
  y: number; // 0-100% top (ATA near top, GOL near bottom)
}

export interface FormationDef {
  id: string;
  label: string;
  counts: Record<PlayerPosition, number>;
  slots: PitchSlot[];
}

export const FORMATIONS: Record<string, FormationDef> = {
  "4-3-3": {
    id: "4-3-3",
    label: "4-3-3 (Clássica)",
    counts: { GOL: 1, LAT: 2, ZAG: 2, MEI: 3, ATA: 3, TEC: 1 },
    slots: [
      { key: "ATA_1", position: "ATA", label: "ATA", x: 22, y: 15 },
      { key: "ATA_2", position: "ATA", label: "ATA", x: 50, y: 11 },
      { key: "ATA_3", position: "ATA", label: "ATA", x: 78, y: 15 },
      { key: "MEI_1", position: "MEI", label: "MEI", x: 24, y: 40 },
      { key: "MEI_2", position: "MEI", label: "MEI", x: 50, y: 45 },
      { key: "MEI_3", position: "MEI", label: "MEI", x: 76, y: 40 },
      { key: "LAT_1", position: "LAT", label: "LAT", x: 13, y: 65 },
      { key: "ZAG_1", position: "ZAG", label: "ZAG", x: 37, y: 69 },
      { key: "ZAG_2", position: "ZAG", label: "ZAG", x: 63, y: 69 },
      { key: "LAT_2", position: "LAT", label: "LAT", x: 87, y: 65 },
      { key: "GOL_1", position: "GOL", label: "GOL", x: 50, y: 88 },
      { key: "TEC_1", position: "TEC", label: "TEC", x: 14, y: 88 },
    ],
  },
  "4-4-2": {
    id: "4-4-2",
    label: "4-4-2 (Equilibrada)",
    counts: { GOL: 1, LAT: 2, ZAG: 2, MEI: 4, ATA: 2, TEC: 1 },
    slots: [
      { key: "ATA_1", position: "ATA", label: "ATA", x: 35, y: 14 },
      { key: "ATA_2", position: "ATA", label: "ATA", x: 65, y: 14 },
      { key: "MEI_1", position: "MEI", label: "MEI", x: 16, y: 39 },
      { key: "MEI_2", position: "MEI", label: "MEI", x: 39, y: 44 },
      { key: "MEI_3", position: "MEI", label: "MEI", x: 61, y: 44 },
      { key: "MEI_4", position: "MEI", label: "MEI", x: 84, y: 39 },
      { key: "LAT_1", position: "LAT", label: "LAT", x: 13, y: 66 },
      { key: "ZAG_1", position: "ZAG", label: "ZAG", x: 37, y: 70 },
      { key: "ZAG_2", position: "ZAG", label: "ZAG", x: 63, y: 70 },
      { key: "LAT_2", position: "LAT", label: "LAT", x: 87, y: 66 },
      { key: "GOL_1", position: "GOL", label: "GOL", x: 50, y: 88 },
      { key: "TEC_1", position: "TEC", label: "TEC", x: 14, y: 88 },
    ],
  },
  "3-5-2": {
    id: "3-5-2",
    label: "3-5-2 (Domínio Meio)",
    counts: { GOL: 1, LAT: 0, ZAG: 3, MEI: 5, ATA: 2, TEC: 1 },
    slots: [
      { key: "ATA_1", position: "ATA", label: "ATA", x: 34, y: 14 },
      { key: "ATA_2", position: "ATA", label: "ATA", x: 66, y: 14 },
      { key: "MEI_1", position: "MEI", label: "MEI", x: 14, y: 37 },
      { key: "MEI_2", position: "MEI", label: "MEI", x: 34, y: 46 },
      { key: "MEI_3", position: "MEI", label: "MEI", x: 50, y: 34 },
      { key: "MEI_4", position: "MEI", label: "MEI", x: 66, y: 46 },
      { key: "MEI_5", position: "MEI", label: "MEI", x: 86, y: 37 },
      { key: "ZAG_1", position: "ZAG", label: "ZAG", x: 24, y: 68 },
      { key: "ZAG_2", position: "ZAG", label: "ZAG", x: 50, y: 70 },
      { key: "ZAG_3", position: "ZAG", label: "ZAG", x: 76, y: 68 },
      { key: "GOL_1", position: "GOL", label: "GOL", x: 50, y: 88 },
      { key: "TEC_1", position: "TEC", label: "TEC", x: 14, y: 88 },
    ],
  },
  "3-4-3": {
    id: "3-4-3",
    label: "3-4-3 (Super Ofensiva)",
    counts: { GOL: 1, LAT: 0, ZAG: 3, MEI: 4, ATA: 3, TEC: 1 },
    slots: [
      { key: "ATA_1", position: "ATA", label: "ATA", x: 22, y: 15 },
      { key: "ATA_2", position: "ATA", label: "ATA", x: 50, y: 11 },
      { key: "ATA_3", position: "ATA", label: "ATA", x: 78, y: 15 },
      { key: "MEI_1", position: "MEI", label: "MEI", x: 16, y: 41 },
      { key: "MEI_2", position: "MEI", label: "MEI", x: 39, y: 44 },
      { key: "MEI_3", position: "MEI", label: "MEI", x: 61, y: 44 },
      { key: "MEI_4", position: "MEI", label: "MEI", x: 84, y: 41 },
      { key: "ZAG_1", position: "ZAG", label: "ZAG", x: 24, y: 68 },
      { key: "ZAG_2", position: "ZAG", label: "ZAG", x: 50, y: 70 },
      { key: "ZAG_3", position: "ZAG", label: "ZAG", x: 76, y: 68 },
      { key: "GOL_1", position: "GOL", label: "GOL", x: 50, y: 88 },
      { key: "TEC_1", position: "TEC", label: "TEC", x: 14, y: 88 },
    ],
  },
  "4-5-1": {
    id: "4-5-1",
    label: "4-5-1 (Compacta)",
    counts: { GOL: 1, LAT: 2, ZAG: 2, MEI: 5, ATA: 1, TEC: 1 },
    slots: [
      { key: "ATA_1", position: "ATA", label: "ATA", x: 50, y: 13 },
      { key: "MEI_1", position: "MEI", label: "MEI", x: 14, y: 37 },
      { key: "MEI_2", position: "MEI", label: "MEI", x: 34, y: 46 },
      { key: "MEI_3", position: "MEI", label: "MEI", x: 50, y: 33 },
      { key: "MEI_4", position: "MEI", label: "MEI", x: 66, y: 46 },
      { key: "MEI_5", position: "MEI", label: "MEI", x: 86, y: 37 },
      { key: "LAT_1", position: "LAT", label: "LAT", x: 13, y: 66 },
      { key: "ZAG_1", position: "ZAG", label: "ZAG", x: 37, y: 70 },
      { key: "ZAG_2", position: "ZAG", label: "ZAG", x: 63, y: 70 },
      { key: "LAT_2", position: "LAT", label: "LAT", x: 87, y: 66 },
      { key: "GOL_1", position: "GOL", label: "GOL", x: 50, y: 88 },
      { key: "TEC_1", position: "TEC", label: "TEC", x: 14, y: 88 },
    ],
  },
  "5-3-2": {
    id: "5-3-2",
    label: "5-3-2 (Muralha)",
    counts: { GOL: 1, LAT: 2, ZAG: 3, MEI: 3, ATA: 2, TEC: 1 },
    slots: [
      { key: "ATA_1", position: "ATA", label: "ATA", x: 34, y: 15 },
      { key: "ATA_2", position: "ATA", label: "ATA", x: 66, y: 15 },
      { key: "MEI_1", position: "MEI", label: "MEI", x: 24, y: 41 },
      { key: "MEI_2", position: "MEI", label: "MEI", x: 50, y: 44 },
      { key: "MEI_3", position: "MEI", label: "MEI", x: 76, y: 41 },
      { key: "LAT_1", position: "LAT", label: "LAT", x: 11, y: 62 },
      { key: "ZAG_1", position: "ZAG", label: "ZAG", x: 31, y: 69 },
      { key: "ZAG_2", position: "ZAG", label: "ZAG", x: 50, y: 71 },
      { key: "ZAG_3", position: "ZAG", label: "ZAG", x: 69, y: 69 },
      { key: "LAT_2", position: "LAT", label: "LAT", x: 89, y: 62 },
      { key: "GOL_1", position: "GOL", label: "GOL", x: 50, y: 88 },
      { key: "TEC_1", position: "TEC", label: "TEC", x: 14, y: 88 },
    ],
  },
};

export const FORMATION_LIST = Object.values(FORMATIONS);
