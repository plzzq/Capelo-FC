import { NextResponse } from "next/server";
import { db } from "@/db";
import {
  leagueMembers,
  lineups,
  rounds,
  userFollows,
  users,
} from "@/db/schema";
import { and, desc, eq } from "drizzle-orm";
import { getSessionUser } from "@/lib/auth";
import { round2 } from "@/lib/scoring";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const type = searchParams.get("type") || "overall"; // overall | round | league
    const roundParam = searchParams.get("round");
    const leagueIdParam = searchParams.get("league_id");
    const limitParam = Math.min(Number(searchParams.get("limit") || 50), 200);

    const sessionUser = await getSessionUser();

    // friends scope requires auth
    if (type === "friends" && !sessionUser) {
      return NextResponse.json({ error: "Autenticação necessária." }, { status: 401 });
    }

    const [allUsers, allRounds, allLineups, allMembers] = await Promise.all([
      db
        .select({
          id: users.id,
          name: users.name,
          clubName: users.clubName,
          crestConfig: users.crestConfig,
          activeTitle: users.activeTitle,
          level: users.level,
        })
        .from(users)
        .where(eq(users.isSuspended, false)),
      db.select().from(rounds).orderBy(desc(rounds.number)),
      db.select().from(lineups),
      db.select().from(leagueMembers),
    ]);

    // Determine eligible users
    let eligibleIds = new Set(allUsers.map((u) => u.id));
    if (type === "league" && leagueIdParam) {
      const lid = Number(leagueIdParam);
      eligibleIds = new Set(allMembers.filter((m) => m.leagueId === lid).map((m) => m.userId));
    } else if (type === "friends" && sessionUser) {
      const follows = await db
        .select({ followingId: userFollows.followingId })
        .from(userFollows)
        .where(eq(userFollows.followerId, sessionUser.id));
      eligibleIds = new Set([sessionUser.id, ...follows.map((f) => f.followingId)]);
    }

    // Determine eligible rounds
    let eligibleRoundIds = new Set(allRounds.map((r) => r.id));
    let targetRound: (typeof allRounds)[0] | null = null;
    if (type === "round") {
      const roundNumber = roundParam ? Number(roundParam) : null;
      if (roundNumber) {
        const found = allRounds.find((r) => r.number === roundNumber);
        if (found) {
          eligibleRoundIds = new Set([found.id]);
          targetRound = found;
        }
      } else {
        // Default to latest scored round
        const latest = allRounds.find((r) => r.status === "live" || r.status === "finished");
        if (latest) {
          eligibleRoundIds = new Set([latest.id]);
          targetRound = latest;
        }
      }
    }

    // Aggregate points
    const pointsByUser = new Map<
      string,
      { total: number; best: number; roundsCount: number; roundPoints: number }
    >();
    for (const l of allLineups) {
      if (!eligibleRoundIds.has(l.roundId)) continue;
      const cur = pointsByUser.get(l.userId) ?? { total: 0, best: 0, roundsCount: 0, roundPoints: 0 };
      cur.total = round2(cur.total + l.totalPoints);
      cur.best = Math.max(cur.best, l.totalPoints);
      cur.roundsCount += 1;
      if (eligibleRoundIds.size === 1) {
        cur.roundPoints = round2(l.totalPoints);
      }
      pointsByUser.set(l.userId, cur);
    }

    const ranking = allUsers
      .filter((u) => eligibleIds.has(u.id))
      .map((u) => {
        const stats = pointsByUser.get(u.id) ?? { total: 0, best: 0, roundsCount: 0, roundPoints: 0 };
        return {
          userId: u.id,
          name: u.name,
          clubName: u.clubName,
          crestConfig: u.crestConfig,
          activeTitle: u.activeTitle,
          level: u.level,
          totalPoints: round2(stats.total),
          roundPoints: type === "round" ? round2(stats.roundPoints) : undefined,
          bestRound: round2(stats.best),
          avgPoints: stats.roundsCount > 0 ? round2(stats.total / stats.roundsCount) : 0,
        };
      })
      .sort((a, b) => b.totalPoints - a.totalPoints || b.bestRound - a.bestRound)
      .slice(0, limitParam)
      .map((row, idx) => ({ ...row, rank: idx + 1 }));

    return NextResponse.json({
      ranking,
      type,
      total: ranking.length,
      rounds: allRounds,
      targetRound,
    });
  } catch (err) {
    console.error("[rankings GET]", err);
    return NextResponse.json({ error: "Erro ao carregar rankings." }, { status: 500 });
  }
}
