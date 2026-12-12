import { NextResponse } from "next/server";
import { db } from "@/db";
import { clubs, matches, players } from "@/db/schema";
import { asc, desc, eq } from "drizzle-orm";
import { getActiveRound } from "@/lib/market-guard";
import { getMinPointsToAppreciate, round2 } from "@/lib/scoring";
import { seedDatabase } from "@/lib/seed";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    await seedDatabase(false);
    const { searchParams } = new URL(req.url);
    const position = searchParams.get("position")?.toUpperCase() || "ALL";
    const clubIdParam = searchParams.get("clubId");
    const status = searchParams.get("status") || "ALL";
    const search = (searchParams.get("search") || "").trim().toLowerCase();
    const minPrice = Number(searchParams.get("minPrice") || 0);
    const maxPrice = Number(searchParams.get("maxPrice") || 999);
    const sortBy = searchParams.get("sortBy") || "avg_desc";

    const [allClubs, allPlayersRaw, activeRound] = await Promise.all([
      db.select().from(clubs).orderBy(asc(clubs.name)),
      db.select().from(players).orderBy(desc(players.avgPoints)),
      getActiveRound(),
    ]);

    // Prefer real players over demo players
    const realPlayers = allPlayersRaw.filter(p => !p.isDemo);
    const allPlayers = realPlayers.length > 0 ? realPlayers : allPlayersRaw;

    // Restrict to Série A clubs (leagueId 71 or null for legacy data)
    const serieAClubs = allClubs.filter(c => c.leagueId === 71 || c.leagueId == null);

    const clubMap = new Map(allClubs.map((c) => [c.id, c]));

    const nextFixtureByClub = new Map<
      number,
      { isHome: boolean; oppShort: string; oppColor: string; label: string }
    >();
    if (activeRound) {
      const roundMatches = await db
        .select()
        .from(matches)
        .where(eq(matches.roundId, activeRound.id));
      for (const m of roundMatches) {
        const home = clubMap.get(m.homeClubId);
        const away = clubMap.get(m.awayClubId);
        if (home && away) {
          nextFixtureByClub.set(home.id, {
            isHome: true,
            oppShort: away.shortName,
            oppColor: away.primaryColor,
            label: `${home.shortName} x ${away.shortName}`,
          });
          nextFixtureByClub.set(away.id, {
            isHome: false,
            oppShort: home.shortName,
            oppColor: home.primaryColor,
            label: `${away.shortName} @ ${home.shortName}`,
          });
        }
      }
    }

    let enriched = allPlayers
      .filter((p) => {
        const club = clubMap.get(p.clubId);
        return club?.leagueId === 71 || club?.leagueId == null;
      })
      .map((p) => {
      const club = clubMap.get(p.clubId)!;
      const minToAppreciate = getMinPointsToAppreciate(p.price, p.lastPoints, p.gamesPlayed);
      return {
        ...p,
        club,
        nextFixture: nextFixtureByClub.get(p.clubId) ?? null,
        minToAppreciate,
        valueIndex: p.price > 0 ? round2(p.avgPoints / p.price) : 0,
      };
    });

    if (position !== "ALL") {
      enriched = enriched.filter((p) => p.position === position);
    }
    if (clubIdParam && clubIdParam !== "ALL") {
      const cid = Number(clubIdParam);
      if (Number.isFinite(cid)) enriched = enriched.filter((p) => p.clubId === cid);
    }
    if (status !== "ALL") {
      enriched = enriched.filter((p) => p.status === status);
    }
    if (search) {
      enriched = enriched.filter(
        (p) =>
          p.name.toLowerCase().includes(search) ||
          p.nickname.toLowerCase().includes(search) ||
          p.club?.name.toLowerCase().includes(search) ||
          p.club?.shortName.toLowerCase().includes(search)
      );
    }
    if (Number.isFinite(minPrice) && minPrice > 0) {
      enriched = enriched.filter((p) => p.price >= minPrice);
    }
    if (Number.isFinite(maxPrice) && maxPrice < 999) {
      enriched = enriched.filter((p) => p.price <= maxPrice);
    }

    switch (sortBy) {
      case "price_desc":
        enriched.sort((a, b) => b.price - a.price);
        break;
      case "price_asc":
        enriched.sort((a, b) => a.price - b.price);
        break;
      case "last_desc":
        enriched.sort((a, b) => b.lastPoints - a.lastPoints);
        break;
      case "var_desc":
        enriched.sort((a, b) => b.priceVariation - a.priceVariation);
        break;
      case "var_asc":
        enriched.sort((a, b) => a.priceVariation - b.priceVariation);
        break;
      case "value_desc":
        enriched.sort((a, b) => b.valueIndex - a.valueIndex);
        break;
      case "min_asc":
        enriched.sort((a, b) => a.minToAppreciate - b.minToAppreciate);
        break;
      default:
        enriched.sort((a, b) => b.avgPoints - a.avgPoints);
        break;
    }

    return NextResponse.json({
      players: enriched,
      total: enriched.length,
      clubs: serieAClubs,
      activeRound,
    });
  } catch (err) {
    console.error("[market GET]", err);
    return NextResponse.json({ error: "Erro ao consultar mercado." }, { status: 500 });
  }
}
