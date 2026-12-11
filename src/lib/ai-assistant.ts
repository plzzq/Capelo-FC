import { FORMATIONS, getMinPointsToAppreciate, round2 } from "./scoring";
import type { PlayerPosition } from "./utils";

export interface AiCandidatePlayer {
  id: number;
  name: string;
  nickname: string;
  position: PlayerPosition;
  status: string;
  price: number;
  priceVariation: number;
  avgPoints: number;
  lastPoints: number;
  gamesPlayed: number;
  tacticalStyle: string | null;
  clubId: number;
  clubShort: string;
  clubName: string;
  clubColor: string;
  photoUrl: string | null;
}

export interface AiMatchContext {
  homeClubId: number;
  awayClubId: number;
  homeShort: string;
  awayShort: string;
  homeAttack: number;
  homeDefense: number;
  awayAttack: number;
  awayDefense: number;
}

export interface EvaluatedPlayer extends AiCandidatePlayer {
  aiScore: number;
  expectedGain: number;
  minToAppreciate: number;
  fdr: number; // 1 (muito favorável) to 5 (muito difícil)
  matchLabel: string;
  isHome: boolean;
  reason: string;
}

export type AiStrategy = "equilibrada" | "pontuacao" | "valorizacao" | "ousada";

export function evaluatePlayersForRound(
  candidates: AiCandidatePlayer[],
  fixtures: AiMatchContext[],
  strategy: AiStrategy = "equilibrada"
): EvaluatedPlayer[] {
  const fixtureByClub = new Map<
    number,
    {
      isHome: boolean;
      oppShort: string;
      oppAttack: number;
      oppDefense: number;
      ownAttack: number;
      ownDefense: number;
    }
  >();

  for (const f of fixtures) {
    fixtureByClub.set(f.homeClubId, {
      isHome: true,
      oppShort: f.awayShort,
      oppAttack: f.awayAttack,
      oppDefense: f.awayDefense,
      ownAttack: f.homeAttack,
      ownDefense: f.homeDefense,
    });
    fixtureByClub.set(f.awayClubId, {
      isHome: false,
      oppShort: f.homeShort,
      oppAttack: f.homeAttack,
      oppDefense: f.homeDefense,
      ownAttack: f.awayAttack,
      ownDefense: f.awayDefense,
    });
  }

  return candidates.map((p) => {
    const fx = fixtureByClub.get(p.clubId);
    const isHome = fx?.isHome ?? true;
    const isDefensive = p.position === "GOL" || p.position === "LAT" || p.position === "ZAG";

    // Difficulty rating 1 (easy) -> 5 (hard)
    let fdr = 3;
    if (fx) {
      const oppStrength = isDefensive ? fx.oppAttack : fx.oppDefense;
      const homeShift = isHome ? -5 : 5;
      const adjusted = oppStrength + homeShift;
      if (adjusted <= 70) fdr = 1;
      else if (adjusted <= 76) fdr = 2;
      else if (adjusted <= 82) fdr = 3;
      else if (adjusted <= 87) fdr = 4;
      else fdr = 5;
    }

    const matchLabel = fx ? `${isHome ? "CASA" : "FORA"} vs ${fx.oppShort}` : "Rodada aberta";
    const minToAppreciate = getMinPointsToAppreciate(p.price, p.lastPoints, p.gamesPlayed);
    const expectedGain = round2(p.avgPoints - minToAppreciate);
    const valueRatio = p.price > 0 ? p.avgPoints / p.price : 0;
    const fdrBonus = (3 - fdr) * 1.15;

    let statusPenalty = 0;
    if (p.status === "duvida") statusPenalty = -4.5;
    if (p.status === "suspenso" || p.status === "lesionado") statusPenalty = -40;

    let score = p.avgPoints * 0.6 + p.lastPoints * 0.25 + fdrBonus + (isHome ? 0.65 : -0.2);

    if (strategy === "pontuacao") {
      score = p.avgPoints * 0.78 + p.lastPoints * 0.3 + fdrBonus * 1.3 + (isHome ? 0.9 : 0);
    } else if (strategy === "valorizacao") {
      score =
        p.avgPoints * 0.42 +
        expectedGain * 1.45 +
        valueRatio * 2.2 +
        (p.priceVariation < 0 ? Math.abs(p.priceVariation) * 0.65 : 0) +
        fdrBonus * 0.7;
    } else if (strategy === "ousada") {
      score =
        p.avgPoints * 0.45 +
        p.lastPoints * 0.4 +
        fdrBonus * 1.4 +
        (p.price <= 10.5 ? 1.8 : 0);
    } else {
      score += expectedGain * 0.35 + valueRatio * 0.9;
    }

    const aiScore = round2(score + statusPenalty);

    // Clear Portuguese explanation
    const reasons: string[] = [];
    if (p.status !== "provavel") {
      reasons.push(`atenção ao status (${p.status})`);
    } else if (isHome && fdr <= 2) {
      reasons.push(`mando de campo muito favorável contra ${fx?.oppShort}`);
    } else if (isHome) {
      reasons.push(`atua em casa diante do ${fx?.oppShort}`);
    } else if (fdr <= 2) {
      reasons.push(`confronto acessível mesmo fora contra ${fx?.oppShort}`);
    } else {
      reasons.push(`duelo exigente (${matchLabel})`);
    }

    if (p.avgPoints >= 7.5) {
      reasons.push(`média de elite (${p.avgPoints.toFixed(1)} pts)`);
    } else if (p.avgPoints >= 5.2) {
      reasons.push(`boa regularidade (${p.avgPoints.toFixed(1)} pts/j)`);
    }

    if (expectedGain >= 1.0) {
      reasons.push(`ótimo potencial de valorização (precisa de ${minToAppreciate.toFixed(1)} pts)`);
    } else if (valueRatio >= 0.65) {
      reasons.push(`excelente custo-benefício por F$ ${p.price.toFixed(2)}`);
    }

    if (p.position === "TEC" && p.tacticalStyle) {
      reasons.push(`estilo ${p.tacticalStyle} com bônus tático limitado até +2,0 pts`);
    }

    const reason =
      reasons.length > 0
        ? reasons[0].charAt(0).toUpperCase() + reasons[0].slice(1) + (reasons.length > 1 ? ` e ${reasons.slice(1).join("; ")}.` : ".")
        : `Opção sólida para ${p.position}.`;

    return {
      ...p,
      aiScore,
      expectedGain,
      minToAppreciate,
      fdr,
      matchLabel,
      isHome,
      reason,
    };
  });
}

export function buildOptimalAiLineup(params: {
  evaluated: EvaluatedPlayer[];
  formation: string;
  maxBudget: number;
}): {
  formation: string;
  slots: Array<{ slotKey: string; player: EvaluatedPlayer }>;
  captain: EvaluatedPlayer | null;
  totalCost: number;
  remainingBudget: number;
  projectedPoints: number;
  summary: string;
} {
  const def = FORMATIONS[params.formation] ?? FORMATIONS["4-3-3"];
  const budget = Math.max(40, params.maxBudget);

  // Prefer provavel players; fallback to others only if pool is too tight
  const byPos = (pos: PlayerPosition) => {
    const probable = params.evaluated.filter((p) => p.position === pos && p.status === "provavel");
    return probable.length >= def.counts[pos]
      ? probable
      : params.evaluated.filter((p) => p.position === pos);
  };

  // Start with the cheapest valid player in every slot to guarantee budget feasibility
  const selected = new Map<string, EvaluatedPlayer>();
  const usedIds = new Set<number>();

  for (const slot of def.slots) {
    const cheapest = [...byPos(slot.position)]
      .filter((p) => !usedIds.has(p.id))
      .sort((a, b) => a.price - b.price || b.aiScore - a.aiScore)[0];
    if (cheapest) {
      selected.set(slot.key, cheapest);
      usedIds.add(cheapest.id);
    }
  }

  let currentCost = round2(
    Array.from(selected.values()).reduce((sum, p) => sum + p.price, 0)
  );

  // Greedy marginal-gain-per-coin upgrade loop within maxBudget
  for (let iter = 0; iter < 48; iter++) {
    let bestUpgrade: { slotKey: string; candidate: EvaluatedPlayer; efficiency: number } | null =
      null;

    for (const slot of def.slots) {
      const current = selected.get(slot.key);
      if (!current) continue;
      const pool = byPos(slot.position);

      for (const cand of pool) {
        if (usedIds.has(cand.id)) continue;
        const extraCost = round2(cand.price - current.price);
        const gain = cand.aiScore - current.aiScore;
        if (gain <= 0.05) continue;
        if (currentCost + extraCost > budget) continue;

        const efficiency = extraCost <= 0 ? gain * 10 : gain / Math.pow(extraCost, 0.72);
        if (!bestUpgrade || efficiency > bestUpgrade.efficiency) {
          bestUpgrade = { slotKey: slot.key, candidate: cand, efficiency };
        }
      }
    }

    if (!bestUpgrade) break;
    const prev = selected.get(bestUpgrade.slotKey);
    if (prev) usedIds.delete(prev.id);
    selected.set(bestUpgrade.slotKey, bestUpgrade.candidate);
    usedIds.add(bestUpgrade.candidate.id);
    currentCost = round2(
      Array.from(selected.values()).reduce((sum, p) => sum + p.price, 0)
    );
  }

  const slots = def.slots
    .map((slot) => {
      const player = selected.get(slot.key);
      return player ? { slotKey: slot.key, player } : null;
    })
    .filter((x): x is { slotKey: string; player: EvaluatedPlayer } => x !== null);

  const captain =
    [...slots]
      .filter((s) => s.player.position !== "TEC")
      .sort((a, b) => b.player.aiScore - a.player.aiScore)[0]?.player ?? null;

  const baseProjection = slots.reduce((sum, s) => {
    const fdrAdj = (3 - s.player.fdr) * 0.65;
    const est = Math.max(1.5, s.player.avgPoints + fdrAdj);
    const mult = captain && s.player.id === captain.id ? 1.5 : 1;
    return sum + est * mult;
  }, 0);

  const projectedPoints = round2(baseProjection + 1.15);
  const homeCount = slots.filter((s) => s.player.isHome).length;
  const remainingBudget = round2(budget - currentCost);

  const summary = `Escalação ${def.id} otimizada para o teto de F$ ${budget.toFixed(
    2
  )}, utilizando ${homeCount} nomes com mando de campo. Capitão sugerido: ${
    captain?.nickname ?? "N/A"
  } (${captain?.matchLabel ?? ""}), com projeção estimada de ${projectedPoints.toFixed(
    1
  )} pts e caixa livre de F$ ${remainingBudget.toFixed(2)}.`;

  return {
    formation: def.id,
    slots,
    captain,
    totalCost: currentCost,
    remainingBudget,
    projectedPoints,
    summary,
  };
}

export function suggestLineupSwaps(params: {
  currentLineup: Array<{ slotKey: string; playerId: number }>;
  evaluated: EvaluatedPlayer[];
  remainingBudget: number;
}): Array<{
  slotKey: string;
  out: EvaluatedPlayer;
  in: EvaluatedPlayer;
  costDiff: number;
  scoreGain: number;
  reason: string;
}> {
  const map = new Map(params.evaluated.map((p) => [p.id, p]));
  const currentIds = new Set(params.currentLineup.map((l) => l.playerId));
  const suggestions: Array<{
    slotKey: string;
    out: EvaluatedPlayer;
    in: EvaluatedPlayer;
    costDiff: number;
    scoreGain: number;
    reason: string;
  }> = [];

  for (const slot of params.currentLineup) {
    const out = map.get(slot.playerId);
    if (!out) continue;

    const maxPrice = round2(out.price + params.remainingBudget);
    const bestIn = params.evaluated
      .filter(
        (c) =>
          c.position === out.position &&
          c.status === "provavel" &&
          !currentIds.has(c.id) &&
          c.price <= maxPrice &&
          c.aiScore > out.aiScore + 0.9
      )
      .sort((a, b) => b.aiScore - a.aiScore)[0];

    if (bestIn) {
      const costDiff = round2(bestIn.price - out.price);
      const urgent = out.status !== "provavel";
      suggestions.push({
        slotKey: slot.slotKey,
        out,
        in: bestIn,
        costDiff,
        scoreGain: round2(bestIn.aiScore - out.aiScore),
        reason: urgent
          ? `Substituição urgente: ${out.nickname} está como "${out.status}". ${bestIn.nickname} é provável e ${bestIn.reason.toLowerCase()}`
          : `Upgrade técnico (+${(bestIn.aiScore - out.aiScore).toFixed(1)} índice IA): ${bestIn.nickname} tem melhor confronto (${bestIn.matchLabel}) por ${
              costDiff > 0 ? `+F$ ${costDiff.toFixed(2)}` : `economia de F$ ${Math.abs(costDiff).toFixed(2)}`
            }.`,
      });
    }
  }

  return suggestions.sort((a, b) => b.scoreGain - a.scoreGain).slice(0, 4);
}
