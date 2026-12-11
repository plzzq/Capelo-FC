import { NextResponse } from "next/server";
import { db } from "@/db";
import { clubs, lineups, lineupPlayers, matches, players } from "@/db/schema";
import { and, eq } from "drizzle-orm";
import { getSessionUser } from "@/lib/auth";
import { getActiveRound, getUserPatrimony } from "@/lib/market-guard";
import {
  buildOptimalAiLineup,
  evaluatePlayersForRound,
  suggestLineupSwaps,
  type AiStrategy,
} from "@/lib/ai-assistant";
import { FORMATIONS, round2 } from "@/lib/scoring";
import { trackMissionProgress } from "@/lib/missions";
import type { PlayerPosition } from "@/lib/utils";
import { seedDatabase } from "@/lib/seed";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    await seedDatabase(false);
    const { searchParams } = new URL(req.url);
    const formationParam = searchParams.get("formation") || "4-3-3";
    const formation = FORMATIONS[formationParam] ? formationParam : "4-3-3";
    const strategyParam = (searchParams.get("strategy") || "equilibrada") as AiStrategy;
    const strategy: AiStrategy = ["equilibrada", "pontuacao", "valorizacao", "ousada"].includes(
      strategyParam
    )
      ? strategyParam
      : "equilibrada";
    const customBudget = Number(searchParams.get("budget") || 0);

    const [sessionUser, activeRound, allClubs, allPlayers] = await Promise.all([
      getSessionUser(),
      getActiveRound(),
      db.select().from(clubs),
      db.select().from(players),
    ]);

    const clubMap = new Map(allClubs.map((c) => [c.id, c]));
    const roundMatches = activeRound
      ? await db.select().from(matches).where(eq(matches.roundId, activeRound.id))
      : [];

    const fixtureContexts = roundMatches
      .map((m) => {
        const h = clubMap.get(m.homeClubId);
        const a = clubMap.get(m.awayClubId);
        if (!h || !a) return null;
        return {
          homeClubId: h.id,
          awayClubId: a.id,
          homeShort: h.shortName,
          awayShort: a.shortName,
          homeAttack: h.strengthAttack,
          homeDefense: h.strengthDefense,
          awayAttack: a.strengthAttack,
          awayDefense: a.strengthDefense,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);

    const candidates = allPlayers.map((p) => {
      const c = clubMap.get(p.clubId)!;
      return {
        id: p.id,
        name: p.name,
        nickname: p.nickname,
        position: p.position as PlayerPosition,
        status: p.status,
        price: p.price,
        priceVariation: p.priceVariation,
        avgPoints: p.avgPoints,
        lastPoints: p.lastPoints,
        gamesPlayed: p.gamesPlayed,
        tacticalStyle: p.tacticalStyle,
        clubId: c.id,
        clubShort: c.shortName,
        clubName: c.name,
        clubColor: c.primaryColor,
        photoUrl: p.photoUrl,
      };
    });

    const evaluated = evaluatePlayersForRound(candidates, fixtureContexts, strategy);

    let maxBudget = customBudget > 40 ? round2(customBudget) : 100.0;
    let remainingBudget = maxBudget;
    let swaps: ReturnType<typeof suggestLineupSwaps> = [];

    if (sessionUser) {
      const pat = await getUserPatrimony(sessionUser.id);
      if (!(customBudget > 40)) {
        maxBudget = round2(Math.max(60, pat.patrimony));
      }
      remainingBudget = pat.budget;

      if (activeRound) {
        const [cur] = await db
          .select()
          .from(lineups)
          .where(and(eq(lineups.userId, sessionUser.id), eq(lineups.roundId, activeRound.id)))
          .limit(1);
        if (cur) {
          const items = await db
            .select({ slotKey: lineupPlayers.slotKey, playerId: lineupPlayers.playerId })
            .from(lineupPlayers)
            .where(eq(lineupPlayers.lineupId, cur.id));
          swaps = suggestLineupSwaps({
            currentLineup: items,
            evaluated,
            remainingBudget: pat.budget,
          });
        }
      }

      await trackMissionProgress(sessionUser.id, "USE_AI", 1);
    }

    const suggestedLineup = buildOptimalAiLineup({
      evaluated,
      formation,
      maxBudget,
    });

    const probable = evaluated.filter((p) => p.status === "provavel");
    const bargains = [...probable]
      .filter((p) => p.price <= 8.5 && p.position !== "TEC")
      .sort((a, b) => b.avgPoints / b.price - a.avgPoints / a.price)
      .slice(0, 6);

    const profitPicks = [...probable]
      .filter((p) => p.position !== "TEC")
      .sort((a, b) => b.expectedGain - a.expectedGain)
      .slice(0, 6);

    const differentials = [...probable]
      .filter((p) => p.price <= 11 && p.fdr <= 2 && p.position !== "TEC")
      .sort((a, b) => b.aiScore - a.aiScore)
      .slice(0, 6);

    const matchupInsights = fixtureContexts.map((fx) => {
      const fav =
        fx.homeAttack + fx.homeDefense + 6 >= fx.awayAttack + fx.awayDefense
          ? fx.homeShort
          : fx.awayShort;
      const expectedGoals = round2((fx.homeAttack + fx.awayAttack - fx.homeDefense - fx.awayDefense) * 0.04 + 2.35);
      return {
        label: `${fx.homeShort} x ${fx.awayShort}`,
        favorite: fav,
        expectedGoals: Math.max(1.4, Math.min(3.8, expectedGoals)),
        cleanSheetLean: fx.homeDefense >= 82 ? fx.homeShort : fx.awayDefense >= 84 ? fx.awayShort : "Equilibrado",
      };
    });

    return NextResponse.json({
      round: activeRound,
      formation,
      strategy,
      maxBudget,
      remainingBudget,
      suggestedLineup,
      swaps,
      bargains,
      profitPicks,
      differentials,
      matchupInsights,
    });
  } catch (err) {
    console.error("[ai-assistant GET]", err);
    return NextResponse.json({ error: "Erro no assistente de escalação." }, { status: 500 });
  }
}
