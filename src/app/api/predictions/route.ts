import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { clubs, matches, predictions, rounds, users } from "@/db/schema";
import { and, asc, desc, eq } from "drizzle-orm";
import { getSessionUser, requireUser } from "@/lib/auth";
import { getActiveRound } from "@/lib/market-guard";
import { trackMissionProgress } from "@/lib/missions";
import { seedDatabase } from "@/lib/seed";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await seedDatabase(false);
    const [sessionUser, activeRound, allClubs, leaderboard] = await Promise.all([
      getSessionUser(),
      getActiveRound(),
      db.select().from(clubs),
      db
        .select({
          id: users.id,
          name: users.name,
          clubName: users.clubName,
          crestConfig: users.crestConfig,
          predictionPoints: users.predictionPoints,
        })
        .from(users)
        .where(eq(users.isSuspended, false))
        .orderBy(desc(users.predictionPoints))
        .limit(15),
    ]);

    const clubMap = new Map(allClubs.map((c) => [c.id, c]));
    const roundMatches = activeRound
      ? await db
          .select()
          .from(matches)
          .where(eq(matches.roundId, activeRound.id))
          .orderBy(asc(matches.kickoffAt))
      : [];

    const myPreds =
      sessionUser && activeRound
        ? await db
            .select()
            .from(predictions)
            .where(and(eq(predictions.userId, sessionUser.id), eq(predictions.roundId, activeRound.id)))
        : [];
    const predMap = new Map(myPreds.map((p) => [p.matchId, p]));

    const myHistory = sessionUser
      ? await db
          .select({
            id: predictions.id,
            predictedHome: predictions.predictedHome,
            predictedAway: predictions.predictedAway,
            pointsEarned: predictions.pointsEarned,
            isScored: predictions.isScored,
            roundNumber: rounds.number,
            homeClubId: matches.homeClubId,
            awayClubId: matches.awayClubId,
            actualHome: matches.homeScore,
            actualAway: matches.awayScore,
          })
          .from(predictions)
          .innerJoin(matches, eq(predictions.matchId, matches.id))
          .innerJoin(rounds, eq(predictions.roundId, rounds.id))
          .where(eq(predictions.userId, sessionUser.id))
          .orderBy(desc(predictions.createdAt))
          .limit(20)
      : [];

    return NextResponse.json({
      activeRound,
      matches: roundMatches.map((m) => ({
        ...m,
        homeClub: clubMap.get(m.homeClubId),
        awayClub: clubMap.get(m.awayClubId),
        myPrediction: predMap.get(m.id) ?? null,
      })),
      history: myHistory.map((h) => ({
        ...h,
        homeShort: clubMap.get(h.homeClubId)?.shortName ?? "CAS",
        awayShort: clubMap.get(h.awayClubId)?.shortName ?? "FOR",
      })),
      leaderboard: leaderboard.map((u, idx) => ({ ...u, rank: idx + 1 })),
      notice:
        "Modo Palpites recreativo: utiliza apenas pontos e recompensas em moedas virtuais (F$) sem qualquer valor monetário real.",
    });
  } catch (err) {
    console.error("[predictions GET]", err);
    return NextResponse.json({ error: "Erro ao carregar palpites." }, { status: 500 });
  }
}

const predictionSchema = z.object({
  matchId: z.number().int().positive(),
  predictedHome: z.number().int().min(0).max(15),
  predictedAway: z.number().int().min(0).max(15),
  predictedTotalGoals: z.enum(["under_2_5", "over_2_5"]).optional(),
});

export async function POST(req: Request) {
  const { user, error } = await requireUser();
  if (error) return error;

  try {
    const body = await req.json();
    const parsed = predictionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Palpite inválido." }, { status: 400 });
    }

    const [match] = await db
      .select()
      .from(matches)
      .where(eq(matches.id, parsed.data.matchId))
      .limit(1);
    if (!match) {
      return NextResponse.json({ error: "Partida não encontrada." }, { status: 404 });
    }
    if (match.status !== "scheduled") {
      return NextResponse.json(
        { error: "Os palpites para esta partida já foram encerrados." },
        { status: 403 }
      );
    }

    const winner =
      parsed.data.predictedHome > parsed.data.predictedAway
        ? "home"
        : parsed.data.predictedHome < parsed.data.predictedAway
        ? "away"
        : "draw";
    const totalGoals =
      parsed.data.predictedTotalGoals ??
      (parsed.data.predictedHome + parsed.data.predictedAway >= 3 ? "over_2_5" : "under_2_5");

    const [existing] = await db
      .select({ id: predictions.id })
      .from(predictions)
      .where(and(eq(predictions.userId, user.id), eq(predictions.matchId, match.id)))
      .limit(1);

    await db
      .insert(predictions)
      .values({
        userId: user.id,
        matchId: match.id,
        roundId: match.roundId,
        predictedHome: parsed.data.predictedHome,
        predictedAway: parsed.data.predictedAway,
        predictedWinner: winner,
        predictedTotalGoals: totalGoals,
        virtualBonusCoins: 0,
      })
      .onConflictDoUpdate({
        target: [predictions.userId, predictions.matchId],
        set: {
          predictedHome: parsed.data.predictedHome,
          predictedAway: parsed.data.predictedAway,
          predictedWinner: winner,
          predictedTotalGoals: totalGoals,
        },
      });

    if (!existing) {
      await trackMissionProgress(user.id, "PLACE_PREDICTION", 1);
    }

    return NextResponse.json({ ok: true, message: "Palpite salvo com sucesso!" });
  } catch (err) {
    console.error("[predictions POST]", err);
    return NextResponse.json({ error: "Erro ao registrar palpite." }, { status: 500 });
  }
}
