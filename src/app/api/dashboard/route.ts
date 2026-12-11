import { NextResponse } from "next/server";
import { db } from "@/db";
import {
  clubs,
  lineups,
  lineupPlayers,
  matches,
  players,
  rounds,
  users,
  x1Challenges,
  userMissions,
  matchEvents,
} from "@/db/schema";
import { and, asc, desc, eq, or, sql } from "drizzle-orm";
import { getSessionUser } from "@/lib/auth";
import { getActiveRound, getUserPatrimony } from "@/lib/market-guard";
import { getFootballProviderStatus } from "@/lib/football-api";
import { seedDatabase } from "@/lib/seed";
import { round2 } from "@/lib/scoring";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await seedDatabase(false);
    const [sessionUser, activeRound, allClubs] = await Promise.all([
      getSessionUser(),
      getActiveRound(),
      db.select().from(clubs),
    ]);

    const clubMap = new Map(allClubs.map((c) => [c.id, c]));

    const roundMatches = activeRound
      ? (
          await db
            .select()
            .from(matches)
            .where(eq(matches.roundId, activeRound.id))
            .orderBy(asc(matches.kickoffAt))
        ).map((m) => ({
          ...m,
          homeClub: clubMap.get(m.homeClubId),
          awayClub: clubMap.get(m.awayClubId),
        }))
      : [];

    // Top market risers
    const topRisers = (
      await db.select().from(players).orderBy(desc(players.priceVariation)).limit(6)
    ).map((p) => ({
      ...p,
      club: clubMap.get(p.clubId),
    }));

    // Top average performers
    const topPerformers = (
      await db.select().from(players).orderBy(desc(players.avgPoints)).limit(5)
    ).map((p) => ({
      ...p,
      club: clubMap.get(p.clubId),
    }));

    // Overall ranking top 6
    const allUsers = await db
      .select({
        id: users.id,
        name: users.name,
        clubName: users.clubName,
        crestConfig: users.crestConfig,
        activeTitle: users.activeTitle,
        level: users.level,
        x1Wins: users.x1Wins,
        predictionPoints: users.predictionPoints,
      })
      .from(users)
      .where(eq(users.isSuspended, false));

    const scoreSums = await db
      .select({
        userId: lineups.userId,
        totalPoints: sql<number>`COALESCE(SUM(${lineups.totalPoints}), 0)::double precision`,
        lastPoints: sql<number>`COALESCE(MAX(CASE WHEN ${rounds.status} = 'finished' THEN ${lineups.totalPoints} ELSE 0 END), 0)::double precision`,
      })
      .from(lineups)
      .innerJoin(rounds, eq(lineups.roundId, rounds.id))
      .groupBy(lineups.userId);

    const sumMap = new Map(scoreSums.map((s) => [s.userId, s]));
    const ranking = allUsers
      .map((u) => ({
        ...u,
        totalPoints: round2(sumMap.get(u.id)?.totalPoints ?? 0),
        bestRound: round2(sumMap.get(u.id)?.lastPoints ?? 0),
      }))
      .sort((a, b) => b.totalPoints - a.totalPoints)
      .map((u, i) => ({ ...u, rank: i + 1 }));

    // Recent live events if any
    const recentEvents = activeRound
      ? await db
          .select({
            id: matchEvents.id,
            eventType: matchEvents.eventType,
            minute: matchEvents.minute,
            description: matchEvents.description,
            pointsDelta: matchEvents.pointsDelta,
            createdAt: matchEvents.createdAt,
            clubShort: clubs.shortName,
            clubColor: clubs.primaryColor,
          })
          .from(matchEvents)
          .innerJoin(clubs, eq(matchEvents.clubId, clubs.id))
          .where(eq(matchEvents.roundId, activeRound.id))
          .orderBy(desc(matchEvents.createdAt))
          .limit(5)
      : [];

    // User-specific stats
    let userSummary = null;
    if (sessionUser) {
      const [patrimony, history, activeLineup] = await Promise.all([
        getUserPatrimony(sessionUser.id),
        db
          .select({
            roundNumber: rounds.number,
            roundName: rounds.name,
            totalPoints: lineups.totalPoints,
            status: rounds.status,
          })
          .from(lineups)
          .innerJoin(rounds, eq(lineups.roundId, rounds.id))
          .where(eq(lineups.userId, sessionUser.id))
          .orderBy(asc(rounds.number)),
        activeRound
          ? db
              .select()
              .from(lineups)
              .where(
                and(eq(lineups.userId, sessionUser.id), eq(lineups.roundId, activeRound.id))
              )
              .limit(1)
          : Promise.resolve([]),
      ]);

      const lineupRow = activeLineup[0] ?? null;
      const lineupCount = lineupRow
        ? (
            await db
              .select({ count: sql<number>`count(*)::int` })
              .from(lineupPlayers)
              .where(eq(lineupPlayers.lineupId, lineupRow.id))
          )[0]?.count ?? 0
        : 0;

      const [pendingX1Count, claimableMissionsCount] = await Promise.all([
        db
          .select({ count: sql<number>`count(*)::int` })
          .from(x1Challenges)
          .where(
            and(
              eq(x1Challenges.status, "pending"),
              or(eq(x1Challenges.opponentId, sessionUser.id))
            )
          ),
        db
          .select({ count: sql<number>`count(*)::int` })
          .from(userMissions)
          .where(
            and(
              eq(userMissions.userId, sessionUser.id),
              eq(userMissions.completed, true),
              eq(userMissions.claimed, false)
            )
          ),
      ]);

      const userRank = ranking.find((r) => r.id === sessionUser.id)?.rank ?? ranking.length;
      const finishedHist = history.filter((h) => h.status === "finished");
      const lastScore = finishedHist.length > 0 ? finishedHist[finishedHist.length - 1].totalPoints : 0;

      userSummary = {
        patrimony,
        rank: userRank,
        totalManagers: ranking.length,
        totalPoints: round2(ranking.find((r) => r.id === sessionUser.id)?.totalPoints ?? 0),
        lastScore: round2(lastScore),
        livePoints: round2(lineupRow?.totalPoints ?? 0),
        formation: lineupRow?.formation ?? "4-3-3",
        lineupCount,
        pendingX1: pendingX1Count[0]?.count ?? 0,
        claimableMissions: claimableMissionsCount[0]?.count ?? 0,
        history,
      };
    }

    return NextResponse.json({
      activeRound,
      matches: roundMatches,
      topRisers,
      topPerformers,
      ranking: ranking.slice(0, 6),
      totalManagers: ranking.length,
      recentEvents,
      userSummary,
      provider: getFootballProviderStatus(),
    });
  } catch (err) {
    console.error("[dashboard GET]", err);
    return NextResponse.json({ error: "Erro ao carregar painel." }, { status: 500 });
  }
}
