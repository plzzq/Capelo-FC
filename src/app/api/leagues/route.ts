import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import {
  leagueChampions,
  leagueMembers,
  leagues,
  lineups,
  rounds,
  userFollows,
  users,
} from "@/db/schema";
import { and, desc, eq, inArray } from "drizzle-orm";
import { getSessionUser, requireUser } from "@/lib/auth";
import { round2 } from "@/lib/scoring";
import { generateCode } from "@/lib/utils";
import { trackMissionProgress } from "@/lib/missions";
import { seedDatabase } from "@/lib/seed";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    await seedDatabase(false);
    const { searchParams } = new URL(req.url);
    const scope = searchParams.get("scope") || "overall"; // overall | monthly | round | friends | league
    const monthLabel = searchParams.get("month") || "Maio";
    const roundIdParam = searchParams.get("roundId");
    const leagueIdParam = searchParams.get("leagueId");

    const [sessionUser, allLeagues, allMembers, allUsers, allRounds, allLineups, champions] =
      await Promise.all([
        getSessionUser(),
        db.select().from(leagues).where(eq(leagues.isActive, true)).orderBy(desc(leagues.isOfficial), desc(leagues.createdAt)),
        db.select().from(leagueMembers),
        db
          .select({
            id: users.id,
            name: users.name,
            clubName: users.clubName,
            crestConfig: users.crestConfig,
            activeTitle: users.activeTitle,
            level: users.level,
            budget: users.budget,
            x1Wins: users.x1Wins,
          })
          .from(users)
          .where(eq(users.isSuspended, false)),
        db.select().from(rounds).orderBy(desc(rounds.number)),
        db.select().from(lineups),
        db.select().from(leagueChampions).orderBy(desc(leagueChampions.season), desc(leagueChampions.totalPoints)),
      ]);

    const myLeagueIds = new Set(
      sessionUser
        ? allMembers.filter((m) => m.userId === sessionUser.id).map((m) => m.leagueId)
        : []
    );

    const memberCountByLeague = new Map<number, number>();
    for (const m of allMembers) {
      memberCountByLeague.set(m.leagueId, (memberCountByLeague.get(m.leagueId) ?? 0) + 1);
    }

    const enrichedLeagues = allLeagues
      .filter((l) => l.type === "public" || myLeagueIds.has(l.id))
      .map((l) => ({
        ...l,
        memberCount: memberCountByLeague.get(l.id) ?? 0,
        isMember: myLeagueIds.has(l.id),
      }));

    // Determine eligible users based on scope
    let eligibleIds = new Set(allUsers.map((u) => u.id));
    if (scope === "friends" && sessionUser) {
      const follows = await db
        .select({ followingId: userFollows.followingId })
        .from(userFollows)
        .where(eq(userFollows.followerId, sessionUser.id));
      eligibleIds = new Set([sessionUser.id, ...follows.map((f) => f.followingId)]);
    } else if (scope === "league" && leagueIdParam) {
      const lid = Number(leagueIdParam);
      eligibleIds = new Set(
        allMembers.filter((m) => m.leagueId === lid).map((m) => m.userId)
      );
    }

    // Determine eligible rounds based on scope
    const latestScoredRound =
      allRounds.find((r) => r.status === "live" || r.status === "finished") ?? allRounds[0];
    const selectedRoundId = roundIdParam ? Number(roundIdParam) : latestScoredRound?.id;
    let eligibleRoundIds = new Set(allRounds.map((r) => r.id));
    if (scope === "monthly") {
      eligibleRoundIds = new Set(
        allRounds.filter((r) => r.monthLabel === monthLabel).map((r) => r.id)
      );
    } else if (scope === "round" && selectedRoundId) {
      eligibleRoundIds = new Set([selectedRoundId]);
    }

    const pointsByUser = new Map<string, { total: number; best: number; roundsCount: number }>();
    for (const l of allLineups) {
      if (!eligibleRoundIds.has(l.roundId)) continue;
      if (l.totalPoints === 0 && scope !== "round") continue;
      const cur = pointsByUser.get(l.userId) ?? { total: 0, best: 0, roundsCount: 0 };
      cur.total = round2(cur.total + l.totalPoints);
      cur.best = Math.max(cur.best, l.totalPoints);
      cur.roundsCount += 1;
      pointsByUser.set(l.userId, cur);
    }

    const ranking = allUsers
      .filter((u) => eligibleIds.has(u.id))
      .map((u) => {
        const stats = pointsByUser.get(u.id) ?? { total: 0, best: 0, roundsCount: 0 };
        return {
          ...u,
          totalPoints: round2(stats.total),
          bestRound: round2(stats.best),
          avgPoints: stats.roundsCount > 0 ? round2(stats.total / stats.roundsCount) : 0,
        };
      })
      .sort((a, b) => b.totalPoints - a.totalPoints || b.bestRound - a.bestRound)
      .map((row, idx) => ({ ...row, rank: idx + 1 }));

    const months = Array.from(new Set(allRounds.map((r) => r.monthLabel)));

    // Keep unused import clear
    void inArray;

    return NextResponse.json({
      leagues: enrichedLeagues,
      ranking,
      rounds: allRounds,
      months,
      selectedRoundId,
      champions: champions.filter((c) => c.category === "season" || c.category === "league"),
    });
  } catch (err) {
    console.error("[leagues GET]", err);
    return NextResponse.json({ error: "Erro ao carregar ligas." }, { status: 500 });
  }
}

const createLeagueSchema = z.object({
  action: z.literal("create"),
  name: z.string().trim().min(3, "Nome deve ter pelo menos 3 caracteres.").max(50),
  description: z.string().trim().max(160).optional(),
  type: z.enum(["public", "private"]),
  badgeColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
});

export async function POST(req: Request) {
  const { user, error } = await requireUser();
  if (error) return error;

  try {
    const body = await req.json();

    if (body?.action === "create") {
      const parsed = createLeagueSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json({ error: parsed.error.issues[0]?.message }, { status: 400 });
      }
      const inviteCode = generateCode("LG", 6);
      const [created] = await db
        .insert(leagues)
        .values({
          name: parsed.data.name,
          description: parsed.data.description || "Liga criada no Capelo FC.",
          type: parsed.data.type,
          badgeColor: parsed.data.badgeColor || "#00e676",
          inviteCode,
          ownerId: user.id,
        })
        .returning();

      await db.insert(leagueMembers).values({ leagueId: created.id, userId: user.id });
      await trackMissionProgress(user.id, "JOIN_LEAGUE", 1);

      return NextResponse.json({ ok: true, league: created }, { status: 201 });
    }

    if (body?.action === "join_code") {
      const code = String(body.inviteCode || "").trim().toUpperCase();
      if (!code) {
        return NextResponse.json({ error: "Informe o código de convite." }, { status: 400 });
      }
      const [league] = await db
        .select()
        .from(leagues)
        .where(and(eq(leagues.inviteCode, code), eq(leagues.isActive, true)))
        .limit(1);
      if (!league) {
        return NextResponse.json({ error: "Liga não encontrada para este código." }, { status: 404 });
      }
      await db
        .insert(leagueMembers)
        .values({ leagueId: league.id, userId: user.id })
        .onConflictDoNothing();
      await trackMissionProgress(user.id, "JOIN_LEAGUE", 1);
      return NextResponse.json({ ok: true, league, message: `Você entrou na liga ${league.name}!` });
    }

    if (body?.action === "join_public") {
      const leagueId = Number(body.leagueId);
      const [league] = await db
        .select()
        .from(leagues)
        .where(and(eq(leagues.id, leagueId), eq(leagues.type, "public"), eq(leagues.isActive, true)))
        .limit(1);
      if (!league) {
        return NextResponse.json({ error: "Liga pública não encontrada." }, { status: 404 });
      }
      await db
        .insert(leagueMembers)
        .values({ leagueId: league.id, userId: user.id })
        .onConflictDoNothing();
      await trackMissionProgress(user.id, "JOIN_LEAGUE", 1);
      return NextResponse.json({ ok: true, league, message: `Inscrição confirmada em ${league.name}!` });
    }

    if (body?.action === "leave") {
      const leagueId = Number(body.leagueId);
      await db
        .delete(leagueMembers)
        .where(and(eq(leagueMembers.leagueId, leagueId), eq(leagueMembers.userId, user.id)));
      return NextResponse.json({ ok: true, message: "Você saiu da liga." });
    }

    return NextResponse.json({ error: "Ação inválida." }, { status: 400 });
  } catch (err) {
    console.error("[leagues POST]", err);
    return NextResponse.json({ error: "Erro ao processar liga." }, { status: 500 });
  }
}
