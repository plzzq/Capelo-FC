import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { rounds, users, x1Challenges } from "@/db/schema";
import { desc, eq } from "drizzle-orm";
import { getSessionUser, requireUser } from "@/lib/auth";
import { getActiveRound } from "@/lib/market-guard";
import { generateCode } from "@/lib/utils";
import { trackMissionProgress } from "@/lib/missions";
import { seedDatabase } from "@/lib/seed";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await seedDatabase(false);
    const [sessionUser, activeRound, allUsers, allRounds, allDuels] = await Promise.all([
      getSessionUser(),
      getActiveRound(),
      db
        .select({
          id: users.id,
          name: users.name,
          clubName: users.clubName,
          crestConfig: users.crestConfig,
          x1Wins: users.x1Wins,
          x1Losses: users.x1Losses,
          x1Draws: users.x1Draws,
          level: users.level,
        })
        .from(users)
        .where(eq(users.isSuspended, false)),
      db.select().from(rounds),
      db.select().from(x1Challenges).orderBy(desc(x1Challenges.createdAt)).limit(60),
    ]);

    const userMap = new Map(allUsers.map((u) => [u.id, u]));
    const roundMap = new Map(allRounds.map((r) => [r.id, r]));

    const enriched = allDuels.map((d) => ({
      ...d,
      challenger: userMap.get(d.challengerId) ?? null,
      opponent: d.opponentId ? userMap.get(d.opponentId) ?? null : null,
      winner: d.winnerId ? userMap.get(d.winnerId) ?? null : null,
      roundNumber: roundMap.get(d.roundId)?.number ?? 0,
      roundName: roundMap.get(d.roundId)?.name ?? "Rodada",
    }));

    const myDuels = sessionUser
      ? enriched.filter(
          (d) => d.challengerId === sessionUser.id || d.opponentId === sessionUser.id
        )
      : [];

    const openLobby = enriched.filter(
      (d) => d.status === "pending" && d.opponentId === null
    );

    const leaderboard = [...allUsers]
      .sort((a, b) => b.x1Wins - a.x1Wins || a.x1Losses - b.x1Losses)
      .map((u, idx) => ({
        ...u,
        rank: idx + 1,
        winRate:
          u.x1Wins + u.x1Losses + u.x1Draws > 0
            ? Math.round((u.x1Wins / (u.x1Wins + u.x1Losses + u.x1Draws)) * 100)
            : 0,
      }));

    return NextResponse.json({
      activeRound,
      myDuels,
      openLobby,
      rivals: allUsers.filter((u) => u.id !== sessionUser?.id),
      leaderboard,
    });
  } catch (err) {
    console.error("[x1 GET]", err);
    return NextResponse.json({ error: "Erro ao carregar Modo X1." }, { status: 500 });
  }
}

const createX1Schema = z.object({
  action: z.literal("create"),
  opponentId: z.string().uuid().nullable().optional(),
  rewardCoins: z.number().min(2).max(20).default(5),
  message: z.string().trim().max(120).optional(),
});

export async function POST(req: Request) {
  const { user, error } = await requireUser();
  if (error) return error;

  try {
    const body = await req.json();
    const activeRound = await getActiveRound();
    if (!activeRound) {
      return NextResponse.json({ error: "Nenhuma rodada disponível." }, { status: 404 });
    }

    if (body?.action === "create") {
      const parsed = createX1Schema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json({ error: parsed.error.issues[0]?.message }, { status: 400 });
      }
      if (parsed.data.opponentId === user.id) {
        return NextResponse.json({ error: "Você não pode desafiar a si mesmo." }, { status: 400 });
      }

      const inviteCode = generateCode("X1", 5);
      const [created] = await db
        .insert(x1Challenges)
        .values({
          challengerId: user.id,
          opponentId: parsed.data.opponentId ?? null,
          roundId: activeRound.id,
          status: "pending",
          rewardCoins: parsed.data.rewardCoins,
          rewardXp: Math.round(parsed.data.rewardCoins * 30),
          inviteCode,
          message: parsed.data.message || `Duelo na ${activeRound.name}!`,
        })
        .returning();

      await trackMissionProgress(user.id, "CREATE_X1", 1);
      return NextResponse.json({ ok: true, challenge: created }, { status: 201 });
    }

    if (body?.action === "join_code") {
      const code = String(body.inviteCode || "").trim().toUpperCase();
      const [duel] = await db
        .select()
        .from(x1Challenges)
        .where(eq(x1Challenges.inviteCode, code))
        .limit(1);
      if (!duel || duel.status !== "pending") {
        return NextResponse.json({ error: "Desafio não encontrado ou já encerrado." }, { status: 404 });
      }
      if (duel.challengerId === user.id) {
        return NextResponse.json({ error: "Este convite foi criado por você." }, { status: 400 });
      }
      await db
        .update(x1Challenges)
        .set({ opponentId: user.id, status: "accepted" })
        .where(eq(x1Challenges.id, duel.id));
      await trackMissionProgress(user.id, "CREATE_X1", 1);
      return NextResponse.json({ ok: true, message: "Duelo X1 aceito! Boa sorte na rodada." });
    }

    if (body?.action === "respond") {
      const id = Number(body.id);
      const decision = body.decision as "accepted" | "declined" | "cancelled";
      const [duel] = await db
        .select()
        .from(x1Challenges)
        .where(eq(x1Challenges.id, id))
        .limit(1);
      if (!duel || duel.status !== "pending") {
        return NextResponse.json({ error: "Desafio indisponível." }, { status: 404 });
      }

      if (decision === "cancelled") {
        if (duel.challengerId !== user.id) {
          return NextResponse.json({ error: "Sem permissão para cancelar." }, { status: 403 });
        }
        await db.update(x1Challenges).set({ status: "cancelled" }).where(eq(x1Challenges.id, id));
        return NextResponse.json({ ok: true, message: "Desafio cancelado." });
      }

      if (duel.challengerId === user.id) {
        return NextResponse.json({ error: "Aguarde seu adversário responder." }, { status: 400 });
      }
      if (duel.opponentId && duel.opponentId !== user.id) {
        return NextResponse.json({ error: "Este desafio foi enviado a outro técnico." }, { status: 403 });
      }

      await db
        .update(x1Challenges)
        .set({ opponentId: user.id, status: decision })
        .where(eq(x1Challenges.id, id));

      if (decision === "accepted") {
        await trackMissionProgress(user.id, "CREATE_X1", 1);
      }

      return NextResponse.json({
        ok: true,
        message: decision === "accepted" ? "Duelo confirmado!" : "Convite recusado.",
      });
    }

    return NextResponse.json({ error: "Ação inválida." }, { status: 400 });
  } catch (err) {
    console.error("[x1 POST]", err);
    return NextResponse.json({ error: "Erro ao processar desafio X1." }, { status: 500 });
  }
}
