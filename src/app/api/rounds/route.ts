import { NextResponse } from "next/server";
import { db } from "@/db";
import { clubs, matches, rounds } from "@/db/schema";
import { asc, eq } from "drizzle-orm";
import { getActiveRound } from "@/lib/market-guard";
import { seedDatabase } from "@/lib/seed";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    await seedDatabase(false);
    const leagueId = Number(new URL(req.url).searchParams.get("league") ?? "71");
    const activeRound = await getActiveRound();
    const [allRounds, allMatches, leagueClubs] = await Promise.all([
      db.select().from(rounds).orderBy(asc(rounds.number)),
      db.select().from(matches).orderBy(asc(matches.kickoffAt)),
      db.select().from(clubs).where(eq(clubs.leagueId, leagueId)),
    ]);

    const allClubs = await db.select().from(clubs);
    const clubMap = new Map(allClubs.map((c) => [c.id, c]));
    const roundsWithMatches = allRounds.map((r) => ({
      ...r,
      matches: allMatches
        .filter((m) => m.roundId === r.id)
        .map((m) => ({
          ...m,
          homeClub: clubMap.get(m.homeClubId),
          awayClub: clubMap.get(m.awayClubId),
        })),
    }));

    return NextResponse.json({
      activeRoundId: activeRound?.id ?? null,
      rounds: roundsWithMatches,
      clubs: leagueClubs.sort(
        (a, b) =>
          b.wins * 3 + b.draws - (a.wins * 3 + a.draws) ||
          b.goalsFor - b.goalsAgainst - (a.goalsFor - a.goalsAgainst)
      ),
    });
  } catch (err) {
    console.error("[rounds GET]", err);
    return NextResponse.json({ error: "Erro ao carregar rodadas." }, { status: 500 });
  }
}
