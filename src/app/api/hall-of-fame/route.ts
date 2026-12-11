import { NextResponse } from "next/server";
import { db } from "@/db";
import { leagueChampions, lineups, rounds, users } from "@/db/schema";
import { desc, eq } from "drizzle-orm";
import { round2 } from "@/lib/scoring";
import { seedDatabase } from "@/lib/seed";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await seedDatabase(false);
    const [champions, allUsers, allLineups, allRounds] = await Promise.all([
      db.select().from(leagueChampions).orderBy(desc(leagueChampions.season), desc(leagueChampions.totalPoints)),
      db
        .select({
          id: users.id,
          name: users.name,
          clubName: users.clubName,
          crestConfig: users.crestConfig,
          activeTitle: users.activeTitle,
          activeFrame: users.activeFrame,
          level: users.level,
          xp: users.xp,
          x1Wins: users.x1Wins,
          x1Losses: users.x1Losses,
          x1Draws: users.x1Draws,
          predictionPoints: users.predictionPoints,
          budget: users.budget,
        })
        .from(users)
        .where(eq(users.isSuspended, false)),
      db.select().from(lineups),
      db.select().from(rounds),
    ]);

    const roundNumMap = new Map(allRounds.map((r) => [r.id, r.number]));
    const userMap = new Map(allUsers.map((u) => [u.id, u]));

    const highestRounds = [...allLineups]
      .filter((l) => l.totalPoints > 0)
      .sort((a, b) => b.totalPoints - a.totalPoints)
      .slice(0, 6)
      .map((l, idx) => ({
        rank: idx + 1,
        roundNumber: roundNumMap.get(l.roundId) ?? 0,
        formation: l.formation,
        totalPoints: round2(l.totalPoints),
        user: userMap.get(l.userId),
      }));

    const managerProfiles = allUsers
      .map((u) => {
        const ul = allLineups.filter((l) => l.userId === u.id && l.totalPoints > 0);
        const totalPoints = round2(ul.reduce((s, l) => s + l.totalPoints, 0));
        const bestRound = round2(ul.reduce((m, l) => Math.max(m, l.totalPoints), 0));
        const avgRound = ul.length > 0 ? round2(totalPoints / ul.length) : 0;
        const titlesCount = champions.filter((c) => c.winnerUserId === u.id).length;
        return {
          ...u,
          totalPoints,
          bestRound,
          avgRound,
          roundsPlayed: ul.length,
          titlesCount,
        };
      })
      .sort((a, b) => b.titlesCount - a.titlesCount || b.totalPoints - a.totalPoints);

    return NextResponse.json({
      seasonChampions: champions.filter((c) => c.category === "season" || c.category === "league"),
      records: champions.filter(
        (c) => c.category === "round_record" || c.category === "x1_king" || c.category === "oracle"
      ),
      highestRounds,
      managerProfiles,
      isDemo: true,
    });
  } catch (err) {
    console.error("[hall-of-fame GET]", err);
    return NextResponse.json({ error: "Erro ao carregar Hall da Fama." }, { status: 500 });
  }
}
