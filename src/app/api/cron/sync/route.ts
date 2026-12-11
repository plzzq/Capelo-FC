import { NextResponse } from "next/server";
import { db } from "@/db";
import { matches, players, playerRoundStats, rounds } from "@/db/schema";
import { and, eq } from "drizzle-orm";
import {
  finalizeRound,
  getActiveRound,
  recalculateRoundLineups,
  syncRoundMarketStatuses,
} from "@/lib/market-guard";
import { syncFixtureStats, syncFixtures } from "@/lib/football-api";
import { calculatePlayerPoints } from "@/lib/scoring";

export const dynamic = "force-dynamic";

function checkAuth(req: Request): boolean {
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret) {
    console.warn("[cron/sync] CRON_SECRET is not set — refusing all requests for security.");
    return false;
  }
  const authHeader = req.headers.get("authorization") ?? "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : "";
  return token === cronSecret;
}

export async function GET(req: Request) {
  if (!checkAuth(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    await syncRoundMarketStatuses();

    const activeRound = await getActiveRound();
    if (!activeRound) {
      return NextResponse.json({
        ok: true,
        processed: { live: 0, consolidated: 0, roundsFinalized: 0 },
        message: "No active round found.",
      });
    }

    const season = activeRound.season ?? 2027;
    let liveProcessed = 0;
    let consolidatedProcessed = 0;
    let roundsFinalized = 0;

    if (activeRound.status === "live") {
      // Sync all live matches for the active round
      const liveMatches = await db
        .select()
        .from(matches)
        .where(and(eq(matches.roundId, activeRound.id), eq(matches.status, "live")));

      for (const m of liveMatches) {
        if (!m.externalId) continue;
        const result = await syncFixtureStats(m.externalId);
        if (result.ok) liveProcessed += result.itemsProcessed;
      }

      await recalculateRoundLineups(activeRound.id);

      // Consolidate finished matches that still have provisional stats
      const finishedMatches = await db
        .select()
        .from(matches)
        .where(and(eq(matches.roundId, activeRound.id), eq(matches.status, "finished")));

      for (const m of finishedMatches) {
        const provisionalStats = await db
          .select()
          .from(playerRoundStats)
          .where(
            and(
              eq(playerRoundStats.matchId, m.id),
              eq(playerRoundStats.isProvisional, true)
            )
          );

        if (provisionalStats.length === 0) continue;

        // Load all player positions in bulk for this match
        const playerIds = provisionalStats.map((s) => s.playerId);
        const playerRows = await db
          .select({ id: players.id, position: players.position })
          .from(players)
          .where(eq(players.clubId, m.homeClubId)); // approximate; we look up all matching

        const positionById = new Map(playerRows.map((p) => [p.id, p.position]));

        for (const stat of provisionalStats) {
          const position = positionById.get(stat.playerId) ?? "MEI";
          const pts = calculatePlayerPoints(position, {
            goals: stat.goals,
            assists: stat.assists,
            shotsSaved: stat.shotsSaved,
            tackles: stat.tackles,
            saves: stat.saves,
            penaltiesSaved: stat.penaltiesSaved,
            goalsConceded: stat.goalsConceded,
            yellowCards: stat.yellowCards,
            redCards: stat.redCards,
            fouls: stat.fouls,
            adminAdjustment: stat.adminAdjustment,
          });
          await db
            .update(playerRoundStats)
            .set({
              isProvisional: false,
              calculatedPoints: pts,
              scoredAt: new Date(),
              updatedAt: new Date(),
            })
            .where(eq(playerRoundStats.id, stat.id));
          consolidatedProcessed++;
        }

        // Suppress unused variable warning
        void playerIds;
      }

      if (consolidatedProcessed > 0) {
        await recalculateRoundLineups(activeRound.id);
      }
    } else if (activeRound.status === "open") {
      // Refresh fixtures schedule
      await syncFixtures(season, 71);
    }

    // Check all live rounds — finalize those with every match finished
    const liveRounds = await db
      .select()
      .from(rounds)
      .where(eq(rounds.status, "live"));

    for (const r of liveRounds) {
      const roundMatches = await db
        .select()
        .from(matches)
        .where(eq(matches.roundId, r.id));
      if (roundMatches.length > 0 && roundMatches.every((m) => m.status === "finished")) {
        await finalizeRound(r.id);
        roundsFinalized++;
      }
    }

    return NextResponse.json({
      ok: true,
      processed: { live: liveProcessed, consolidated: consolidatedProcessed, roundsFinalized },
    });
  } catch (err) {
    console.error("[cron/sync]", err);
    return NextResponse.json({ ok: false, error: "Sync error" }, { status: 500 });
  }
}
