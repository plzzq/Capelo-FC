import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import {
  clubs,
  friendGroupMembers,
  friendGroups,
  lineups,
  lineupPlayers,
  players,
  socialComments,
  socialLikes,
  socialPosts,
  userFollows,
  users,
  type LineupSnapshot,
} from "@/db/schema";
import { and, desc, eq, sql } from "drizzle-orm";
import { getSessionUser, requireUser } from "@/lib/auth";
import { getActiveRound } from "@/lib/market-guard";
import { round2 } from "@/lib/scoring";
import { generateCode } from "@/lib/utils";
import { trackMissionProgress } from "@/lib/missions";
import { seedDatabase } from "@/lib/seed";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    await seedDatabase(false);
    const { searchParams } = new URL(req.url);
    const groupIdParam = searchParams.get("groupId");

    const [
      sessionUser,
      allUsers,
      allPosts,
      allComments,
      allLikes,
      allFollows,
      allGroups,
      allGroupMembers,
      lineupTotals,
    ] = await Promise.all([
      getSessionUser(),
      db
        .select({
          id: users.id,
          name: users.name,
          clubName: users.clubName,
          crestConfig: users.crestConfig,
          activeTitle: users.activeTitle,
          activeFrame: users.activeFrame,
          level: users.level,
          x1Wins: users.x1Wins,
          predictionPoints: users.predictionPoints,
        })
        .from(users)
        .where(eq(users.isSuspended, false)),
      db.select().from(socialPosts).orderBy(desc(socialPosts.createdAt)).limit(40),
      db.select().from(socialComments).orderBy(socialComments.createdAt),
      db.select().from(socialLikes),
      db.select().from(userFollows),
      db.select().from(friendGroups).orderBy(desc(friendGroups.createdAt)),
      db.select().from(friendGroupMembers),
      db
        .select({
          userId: lineups.userId,
          totalPoints: sql<number>`COALESCE(SUM(${lineups.totalPoints}), 0)::double precision`,
          bestRound: sql<number>`COALESCE(MAX(${lineups.totalPoints}), 0)::double precision`,
          roundsPlayed: sql<number>`COUNT(*)::int`,
        })
        .from(lineups)
        .groupBy(lineups.userId),
    ]);

    const userMap = new Map(allUsers.map((u) => [u.id, u]));
    const scoreMap = new Map(lineupTotals.map((s) => [s.userId, s]));
    const likedPostIds = new Set(
      sessionUser
        ? allLikes.filter((l) => l.userId === sessionUser.id).map((l) => l.postId)
        : []
    );
    const followingIds = new Set(
      sessionUser
        ? allFollows.filter((f) => f.followerId === sessionUser.id).map((f) => f.followingId)
        : []
    );

    const filteredPosts =
      groupIdParam && groupIdParam !== "ALL"
        ? allPosts.filter((p) => p.groupId === Number(groupIdParam))
        : allPosts.filter((p) => p.groupId === null || (sessionUser && allGroupMembers.some((m) => m.groupId === p.groupId && m.userId === sessionUser.id)));

    const posts = filteredPosts.map((p) => ({
      ...p,
      author: userMap.get(p.userId),
      likedByMe: likedPostIds.has(p.id),
      comments: allComments
        .filter((c) => c.postId === p.id)
        .map((c) => ({ ...c, author: userMap.get(c.userId) })),
    }));

    const managers = allUsers.map((u) => {
      const sc = scoreMap.get(u.id);
      const followers = allFollows.filter((f) => f.followingId === u.id).length;
      return {
        ...u,
        followers,
        isFollowing: followingIds.has(u.id),
        isMe: sessionUser?.id === u.id,
        totalPoints: round2(sc?.totalPoints ?? 0),
        bestRound: round2(sc?.bestRound ?? 0),
        roundsPlayed: sc?.roundsPlayed ?? 0,
      };
    });

    const groups = allGroups.map((g) => {
      const members = allGroupMembers.filter((m) => m.groupId === g.id);
      return {
        ...g,
        memberCount: members.length,
        isMember: sessionUser ? members.some((m) => m.userId === sessionUser.id) : false,
      };
    });

    return NextResponse.json({ posts, managers, groups });
  } catch (err) {
    console.error("[social GET]", err);
    return NextResponse.json({ error: "Erro ao carregar rede social." }, { status: 500 });
  }
}

const postSchema = z.object({
  content: z.string().trim().min(2, "Escreva algo para publicar.").max(420),
  shareLineup: z.boolean().optional(),
  groupId: z.number().int().positive().nullable().optional(),
});

export async function POST(req: Request) {
  const { user, error } = await requireUser();
  if (error) return error;

  try {
    const body = await req.json();

    if (body?.action === "create_post") {
      const parsed = postSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json({ error: parsed.error.issues[0]?.message }, { status: 400 });
      }

      let snapshot: LineupSnapshot | null = null;
      if (parsed.data.shareLineup) {
        const activeRound = await getActiveRound();
        if (activeRound) {
          const [lineup] = await db
            .select()
            .from(lineups)
            .where(and(eq(lineups.userId, user.id), eq(lineups.roundId, activeRound.id)))
            .limit(1);
          if (lineup) {
            const items = await db
              .select({
                slotKey: lineupPlayers.slotKey,
                player: players,
                club: clubs,
              })
              .from(lineupPlayers)
              .innerJoin(players, eq(lineupPlayers.playerId, players.id))
              .innerJoin(clubs, eq(players.clubId, clubs.id))
              .where(eq(lineupPlayers.lineupId, lineup.id));
            snapshot = {
              roundNumber: activeRound.number,
              formation: lineup.formation,
              totalCost: round2(lineup.totalCost),
              totalPoints: round2(lineup.totalPoints),
              clubName: user.clubName,
              players: items.map((i) => ({
                playerId: i.player.id,
                nickname: i.player.nickname,
                position: i.player.position,
                clubShort: i.club.shortName,
                clubColor: i.club.primaryColor,
                slotKey: i.slotKey,
                price: i.player.price,
                points: i.player.lastPoints,
                isCaptain: lineup.captainPlayerId === i.player.id,
              })),
            };
          }
        }
      }

      const [created] = await db
        .insert(socialPosts)
        .values({
          userId: user.id,
          content: parsed.data.content,
          groupId: parsed.data.groupId ?? null,
          lineupSnapshot: snapshot,
        })
        .returning();

      await trackMissionProgress(user.id, "SHARE_POST", 1);
      return NextResponse.json({ ok: true, post: created }, { status: 201 });
    }

    if (body?.action === "toggle_like") {
      const postId = Number(body.postId);
      const [existing] = await db
        .select()
        .from(socialLikes)
        .where(and(eq(socialLikes.postId, postId), eq(socialLikes.userId, user.id)))
        .limit(1);
      if (existing) {
        await db.delete(socialLikes).where(eq(socialLikes.id, existing.id));
        await db
          .update(socialPosts)
          .set({ likesCount: sql`GREATEST(0, ${socialPosts.likesCount} - 1)` })
          .where(eq(socialPosts.id, postId));
        return NextResponse.json({ ok: true, liked: false });
      }
      await db.insert(socialLikes).values({ postId, userId: user.id });
      await db
        .update(socialPosts)
        .set({ likesCount: sql`${socialPosts.likesCount} + 1` })
        .where(eq(socialPosts.id, postId));
      return NextResponse.json({ ok: true, liked: true });
    }

    if (body?.action === "comment") {
      const postId = Number(body.postId);
      const content = String(body.content || "").trim();
      if (content.length < 1 || content.length > 260) {
        return NextResponse.json({ error: "Comentário inválido." }, { status: 400 });
      }
      await db.insert(socialComments).values({ postId, userId: user.id, content });
      await db
        .update(socialPosts)
        .set({ commentsCount: sql`${socialPosts.commentsCount} + 1` })
        .where(eq(socialPosts.id, postId));
      return NextResponse.json({ ok: true }, { status: 201 });
    }

    if (body?.action === "toggle_follow") {
      const targetId = String(body.targetUserId || "");
      if (!targetId || targetId === user.id) {
        return NextResponse.json({ error: "Usuário inválido." }, { status: 400 });
      }
      const [existing] = await db
        .select()
        .from(userFollows)
        .where(and(eq(userFollows.followerId, user.id), eq(userFollows.followingId, targetId)))
        .limit(1);
      if (existing) {
        await db.delete(userFollows).where(eq(userFollows.id, existing.id));
        return NextResponse.json({ ok: true, following: false });
      }
      await db.insert(userFollows).values({ followerId: user.id, followingId: targetId });
      return NextResponse.json({ ok: true, following: true });
    }

    if (body?.action === "create_group") {
      const name = String(body.name || "").trim();
      if (name.length < 3 || name.length > 48) {
        return NextResponse.json({ error: "Nome do grupo deve ter 3 a 48 caracteres." }, { status: 400 });
      }
      const [grp] = await db
        .insert(friendGroups)
        .values({
          name,
          description: String(body.description || "Grupo de amigos no Capelo FC.").slice(0, 140),
          ownerId: user.id,
          inviteCode: generateCode("GR", 5),
        })
        .returning();
      await db.insert(friendGroupMembers).values({ groupId: grp.id, userId: user.id });
      return NextResponse.json({ ok: true, group: grp }, { status: 201 });
    }

    if (body?.action === "join_group") {
      const code = String(body.inviteCode || "").trim().toUpperCase();
      const [grp] = await db
        .select()
        .from(friendGroups)
        .where(eq(friendGroups.inviteCode, code))
        .limit(1);
      if (!grp) return NextResponse.json({ error: "Grupo não encontrado." }, { status: 404 });
      await db
        .insert(friendGroupMembers)
        .values({ groupId: grp.id, userId: user.id })
        .onConflictDoNothing();
      return NextResponse.json({ ok: true, group: grp });
    }

    return NextResponse.json({ error: "Ação inválida." }, { status: 400 });
  } catch (err) {
    console.error("[social POST]", err);
    return NextResponse.json({ error: "Erro na rede social." }, { status: 500 });
  }
}
