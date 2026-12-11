import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import {
  auditLogs,
  clubs,
  leagues,
  matches,
  players,
  playerRoundStats,
  rounds,
  securityAlerts,
  users,
} from "@/db/schema";
import { and, asc, desc, eq } from "drizzle-orm";
import { requireAdmin } from "@/lib/auth";
import {
  finalizeRound,
  recalculateRoundLineups,
  syncCoachRoundPoints,
} from "@/lib/market-guard";
import { calculatePlayerPoints, round2 } from "@/lib/scoring";
import { recordAuditLog, recordSecurityAlert } from "@/lib/security";
import { fetchExternalFixtures, getFootballProviderStatus } from "@/lib/football-api";
import { getPositionAvatar } from "@/lib/utils";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const { error } = await requireAdmin();
  if (error) return error;

  try {
    const { searchParams } = new URL(req.url);
    const roundIdParam = searchParams.get("roundId");

    const [
      allUsers,
      allClubs,
      allPlayers,
      allRounds,
      allLeagues,
      logs,
      alerts,
    ] = await Promise.all([
      db
        .select({
          id: users.id,
          name: users.name,
          email: users.email,
          role: users.role,
          clubName: users.clubName,
          budget: users.budget,
          level: users.level,
          isSuspended: users.isSuspended,
          createdAt: users.createdAt,
        })
        .from(users)
        .orderBy(desc(users.createdAt)),
      db.select().from(clubs).orderBy(asc(clubs.name)),
      db.select().from(players).orderBy(asc(players.position), desc(players.price)),
      db.select().from(rounds).orderBy(desc(rounds.number)),
      db.select().from(leagues).orderBy(desc(leagues.createdAt)),
      db.select().from(auditLogs).orderBy(desc(auditLogs.createdAt)).limit(50),
      db.select().from(securityAlerts).orderBy(desc(securityAlerts.createdAt)).limit(30),
    ]);

    const selectedRoundId = roundIdParam
      ? Number(roundIdParam)
      : allRounds.find((r) => r.status === "live" || r.status === "open")?.id ?? allRounds[0]?.id;

    const [roundMatches, roundStats] = selectedRoundId
      ? await Promise.all([
          db.select().from(matches).where(eq(matches.roundId, selectedRoundId)).orderBy(asc(matches.kickoffAt)),
          db.select().from(playerRoundStats).where(eq(playerRoundStats.roundId, selectedRoundId)),
        ])
      : [[], []];

    return NextResponse.json({
      users: allUsers,
      clubs: allClubs,
      players: allPlayers,
      rounds: allRounds,
      selectedRoundId,
      matches: roundMatches,
      roundStats,
      leagues: allLeagues,
      auditLogs: logs,
      securityAlerts: alerts,
      provider: getFootballProviderStatus(),
    });
  } catch (err) {
    console.error("[admin GET]", err);
    return NextResponse.json({ error: "Erro ao carregar painel administrativo." }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const { user, error } = await requireAdmin();
  if (error) return error;

  try {
    const body = await req.json();
    const action = String(body?.action || "");

    // 1. UPDATE USER (role, suspend, adjust virtual budget)
    if (action === "update_user") {
      const schema = z.object({
        userId: z.string().uuid(),
        role: z.enum(["user", "admin"]).optional(),
        isSuspended: z.boolean().optional(),
        budget: z.number().min(0).max(500).optional(),
      });
      const parsed = schema.safeParse(body);
      if (!parsed.success) return NextResponse.json({ error: "Dados de usuário inválidos." }, { status: 400 });

      const [before] = await db.select().from(users).where(eq(users.id, parsed.data.userId)).limit(1);
      if (!before) return NextResponse.json({ error: "Usuário não encontrado." }, { status: 404 });

      const updates: Partial<typeof users.$inferInsert> = { updatedAt: new Date() };
      if (parsed.data.role !== undefined) updates.role = parsed.data.role;
      if (parsed.data.isSuspended !== undefined) updates.isSuspended = parsed.data.isSuspended;
      if (parsed.data.budget !== undefined) updates.budget = round2(parsed.data.budget);

      await db.update(users).set(updates).where(eq(users.id, before.id));
      await recordAuditLog({
        actorId: user.id,
        actorEmail: user.email,
        action: "ADMIN_UPDATE_USER",
        entityType: "user",
        entityId: before.id,
        beforeData: { role: before.role, isSuspended: before.isSuspended, budget: before.budget },
        afterData: updates,
      });
      return NextResponse.json({ ok: true, message: "Usuário atualizado." });
    }

    // 2. CREATE CLUB
    if (action === "create_club") {
      const schema = z.object({
        name: z.string().trim().min(2).max(40),
        shortName: z.string().trim().min(2).max(5),
        city: z.string().trim().min(2).max(40).default("Brasil"),
        stadium: z.string().trim().min(2).max(60).default("Arena"),
        primaryColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).default("#00e676"),
        secondaryColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).default("#ffffff"),
        strengthAttack: z.number().int().min(50).max(99).default(75),
        strengthDefense: z.number().int().min(50).max(99).default(75),
      });
      const parsed = schema.safeParse(body);
      if (!parsed.success) return NextResponse.json({ error: "Dados do clube inválidos." }, { status: 400 });
      const d = parsed.data;
      const [created] = await db
        .insert(clubs)
        .values({ ...d, shortName: d.shortName.toUpperCase(), isDemo: true })
        .returning();
      await recordAuditLog({
        actorId: user.id,
        actorEmail: user.email,
        action: "ADMIN_CREATE_CLUB",
        entityType: "club",
        entityId: created.id,
        afterData: created,
      });
      return NextResponse.json({ ok: true, club: created, message: `Clube ${created.name} cadastrado.` }, { status: 201 });
    }

    // 3. CREATE / UPDATE / DELETE PLAYER
    if (action === "create_player") {
      const schema = z.object({
        clubId: z.number().int().positive(),
        name: z.string().trim().min(2).max(80),
        nickname: z.string().trim().min(2).max(40),
        position: z.enum(["GOL", "LAT", "ZAG", "MEI", "ATA", "TEC"]),
        status: z.enum(["provavel", "duvida", "suspenso", "lesionado"]).default("provavel"),
        price: z.number().min(1).max(35).default(8),
        shirtNumber: z.number().int().min(0).max(99).default(10),
        tacticalStyle: z.enum(["ofensivo", "equilibrado", "defensivo"]).nullable().optional(),
      });
      const parsed = schema.safeParse(body);
      if (!parsed.success) return NextResponse.json({ error: "Dados do atleta inválidos." }, { status: 400 });
      const d = parsed.data;
      const [created] = await db
        .insert(players)
        .values({
          ...d,
          price: round2(d.price),
          previousPrice: round2(d.price),
          photoUrl: getPositionAvatar(d.position),
          tacticalStyle: d.position === "TEC" ? d.tacticalStyle ?? "equilibrado" : null,
          coachBonusDesc:
            d.position === "TEC"
              ? "Bônus tático limitado até +2,0 pts conforme estilo."
              : null,
          isDemo: true,
        })
        .returning();
      await recordAuditLog({
        actorId: user.id,
        actorEmail: user.email,
        action: "ADMIN_CREATE_PLAYER",
        entityType: "player",
        entityId: created.id,
        afterData: created,
      });
      return NextResponse.json({ ok: true, player: created, message: `${created.nickname} adicionado ao mercado.` }, { status: 201 });
    }

    if (action === "update_player") {
      const schema = z.object({
        playerId: z.number().int().positive(),
        nickname: z.string().trim().min(2).max(40).optional(),
        clubId: z.number().int().positive().optional(),
        position: z.enum(["GOL", "LAT", "ZAG", "MEI", "ATA", "TEC"]).optional(),
        status: z.enum(["provavel", "duvida", "suspenso", "lesionado"]).optional(),
        price: z.number().min(1).max(35).optional(),
      });
      const parsed = schema.safeParse(body);
      if (!parsed.success) return NextResponse.json({ error: "Atualização inválida." }, { status: 400 });

      const [before] = await db.select().from(players).where(eq(players.id, parsed.data.playerId)).limit(1);
      if (!before) return NextResponse.json({ error: "Atleta não encontrado." }, { status: 404 });

      const updates: Partial<typeof players.$inferInsert> = { updatedAt: new Date() };
      if (parsed.data.nickname) updates.nickname = parsed.data.nickname;
      if (parsed.data.clubId) updates.clubId = parsed.data.clubId;
      if (parsed.data.position) {
        updates.position = parsed.data.position;
        updates.photoUrl = getPositionAvatar(parsed.data.position);
      }
      if (parsed.data.status) updates.status = parsed.data.status;
      if (parsed.data.price !== undefined) {
        updates.previousPrice = before.price;
        updates.price = round2(parsed.data.price);
        updates.priceVariation = round2(parsed.data.price - before.price);
      }

      await db.update(players).set(updates).where(eq(players.id, before.id));
      await recordAuditLog({
        actorId: user.id,
        actorEmail: user.email,
        action: "ADMIN_UPDATE_PLAYER",
        entityType: "player",
        entityId: before.id,
        beforeData: { status: before.status, price: before.price, position: before.position },
        afterData: updates,
      });
      return NextResponse.json({ ok: true, message: `${before.nickname} atualizado.` });
    }

    if (action === "delete_player") {
      const playerId = Number(body.playerId);
      const [before] = await db.select().from(players).where(eq(players.id, playerId)).limit(1);
      if (!before) return NextResponse.json({ error: "Atleta não encontrado." }, { status: 404 });
      await db.delete(players).where(eq(players.id, playerId));
      await recordAuditLog({
        actorId: user.id,
        actorEmail: user.email,
        action: "ADMIN_DELETE_PLAYER",
        entityType: "player",
        entityId: playerId,
        beforeData: { nickname: before.nickname, position: before.position },
      });
      return NextResponse.json({ ok: true, message: `${before.nickname} removido do mercado.` });
    }

    // 4. ROUND & MARKET MANAGEMENT
    if (action === "update_round") {
      const schema = z.object({
        roundId: z.number().int().positive(),
        status: z.enum(["open", "closed", "live", "finished"]).optional(),
        autoCloseEnabled: z.boolean().optional(),
        marketClosesAt: z.string().optional(),
      });
      const parsed = schema.safeParse(body);
      if (!parsed.success) return NextResponse.json({ error: "Dados da rodada inválidos." }, { status: 400 });

      const [before] = await db.select().from(rounds).where(eq(rounds.id, parsed.data.roundId)).limit(1);
      if (!before) return NextResponse.json({ error: "Rodada não encontrada." }, { status: 404 });

      if (parsed.data.status === "finished") {
        const summary = await finalizeRound(before.id);
        await recordAuditLog({
          actorId: user.id,
          actorEmail: user.email,
          action: "ADMIN_FINALIZE_ROUND",
          entityType: "round",
          entityId: before.number,
          beforeData: { status: before.status },
          afterData: summary,
        });
        return NextResponse.json({
          ok: true,
          summary,
          message: `Rodada ${before.number} encerrada e processada!`,
        });
      }

      const updates: Partial<typeof rounds.$inferInsert> = {};
      if (parsed.data.status) updates.status = parsed.data.status;
      if (parsed.data.autoCloseEnabled !== undefined)
        updates.autoCloseEnabled = parsed.data.autoCloseEnabled;
      if (parsed.data.marketClosesAt) updates.marketClosesAt = new Date(parsed.data.marketClosesAt);

      await db.update(rounds).set(updates).where(eq(rounds.id, before.id));
      await recordAuditLog({
        actorId: user.id,
        actorEmail: user.email,
        action: "ADMIN_UPDATE_ROUND",
        entityType: "round",
        entityId: before.number,
        beforeData: { status: before.status, autoCloseEnabled: before.autoCloseEnabled },
        afterData: updates,
      });
      return NextResponse.json({ ok: true, message: `${before.name} atualizada.` });
    }

    if (action === "create_round") {
      const all = await db.select({ n: rounds.number }).from(rounds).orderBy(desc(rounds.number)).limit(1);
      const nextNum = (all[0]?.n ?? 12) + 1;
      const monthLabel = String(body.monthLabel || "Julho").trim();
      const closeDate = body.marketClosesAt
        ? new Date(body.marketClosesAt)
        : new Date(Date.now() + 14 * 24 * 60 * 60 * 1000);
      const [created] = await db
        .insert(rounds)
        .values({
          number: nextNum,
          name: `Rodada ${nextNum}`,
          monthLabel,
          status: "open",
          marketClosesAt: closeDate,
          autoCloseEnabled: true,
          isDemo: true,
        })
        .returning();
      await recordAuditLog({
        actorId: user.id,
        actorEmail: user.email,
        action: "ADMIN_CREATE_ROUND",
        entityType: "round",
        entityId: created.number,
        afterData: created,
      });
      return NextResponse.json({ ok: true, round: created, message: `${created.name} criada.` }, { status: 201 });
    }

    // 5. UPDATE PLAYER ROUND STATS & SCORE CORRECTION
    if (action === "upsert_stats") {
      const schema = z.object({
        roundId: z.number().int().positive(),
        playerId: z.number().int().positive(),
        goals: z.number().int().min(0).max(10).default(0),
        assists: z.number().int().min(0).max(10).default(0),
        shotsSaved: z.number().int().min(0).max(20).default(0),
        tackles: z.number().int().min(0).max(25).default(0),
        saves: z.number().int().min(0).max(25).default(0),
        penaltiesSaved: z.number().int().min(0).max(5).default(0),
        goalsConceded: z.number().int().min(0).max(15).default(0),
        yellowCards: z.number().int().min(0).max(2).default(0),
        redCards: z.number().int().min(0).max(1).default(0),
        fouls: z.number().int().min(0).max(20).default(0),
        adminAdjustment: z.number().min(-20).max(20).default(0),
        adminNote: z.string().trim().max(180).optional(),
      });
      const parsed = schema.safeParse(body);
      if (!parsed.success) return NextResponse.json({ error: "Estatísticas inválidas." }, { status: 400 });

      const d = parsed.data;
      const [player] = await db.select().from(players).where(eq(players.id, d.playerId)).limit(1);
      if (!player) return NextResponse.json({ error: "Atleta não encontrado." }, { status: 404 });

      const [before] = await db
        .select()
        .from(playerRoundStats)
        .where(and(eq(playerRoundStats.playerId, d.playerId), eq(playerRoundStats.roundId, d.roundId)))
        .limit(1);

      const calculatedPoints = calculatePlayerPoints(player.position, d);

      await db
        .insert(playerRoundStats)
        .values({
          playerId: d.playerId,
          roundId: d.roundId,
          goals: d.goals,
          assists: d.assists,
          shotsSaved: d.shotsSaved,
          tackles: d.tackles,
          saves: d.saves,
          penaltiesSaved: d.penaltiesSaved,
          goalsConceded: d.goalsConceded,
          yellowCards: d.yellowCards,
          redCards: d.redCards,
          fouls: d.fouls,
          adminAdjustment: round2(d.adminAdjustment),
          adminNote: d.adminNote || null,
          calculatedPoints,
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: [playerRoundStats.playerId, playerRoundStats.roundId],
          set: {
            goals: d.goals,
            assists: d.assists,
            shotsSaved: d.shotsSaved,
            tackles: d.tackles,
            saves: d.saves,
            penaltiesSaved: d.penaltiesSaved,
            goalsConceded: d.goalsConceded,
            yellowCards: d.yellowCards,
            redCards: d.redCards,
            fouls: d.fouls,
            adminAdjustment: round2(d.adminAdjustment),
            adminNote: d.adminNote || null,
            calculatedPoints,
            updatedAt: new Date(),
          },
        });

      await syncCoachRoundPoints(d.roundId);
      const lineupsUpdated = await recalculateRoundLineups(d.roundId);

      await recordAuditLog({
        actorId: user.id,
        actorEmail: user.email,
        action: d.adminAdjustment !== 0 ? "ADMIN_SCORE_CORRECTION" : "ADMIN_UPDATE_STATS",
        entityType: "player_round_stats",
        entityId: `${d.playerId}:R${d.roundId}`,
        beforeData: before ? { calculatedPoints: before.calculatedPoints, goals: before.goals } : null,
        afterData: { calculatedPoints, adminAdjustment: d.adminAdjustment, note: d.adminNote },
      });

      if (Math.abs(d.adminAdjustment) >= 5) {
        await recordSecurityAlert({
          userId: user.id,
          severity: "high",
          ruleCode: "LARGE_SCORE_ADJUSTMENT",
          description: `Correção manual expressiva (${d.adminAdjustment > 0 ? "+" : ""}${d.adminAdjustment} pts) aplicada a ${player.nickname}. Motivo: ${d.adminNote || "Não informado"}.`,
        });
      }

      return NextResponse.json({
        ok: true,
        calculatedPoints,
        lineupsUpdated,
        message: `Pontuação de ${player.nickname} atualizada para ${calculatedPoints.toFixed(2)} pts (${lineupsUpdated} escalações recalculadas).`,
      });
    }

    // 6. UPDATE MATCH SCORE / STATUS
    if (action === "update_match") {
      const matchId = Number(body.matchId);
      const [before] = await db.select().from(matches).where(eq(matches.id, matchId)).limit(1);
      if (!before) return NextResponse.json({ error: "Partida não encontrada." }, { status: 404 });
      await db
        .update(matches)
        .set({
          homeScore: Math.max(0, Number(body.homeScore ?? before.homeScore)),
          awayScore: Math.max(0, Number(body.awayScore ?? before.awayScore)),
          status: body.status ?? before.status,
          minute: Math.max(0, Math.min(130, Number(body.minute ?? before.minute))),
          lineupConfirmed:
            body.lineupConfirmed !== undefined ? Boolean(body.lineupConfirmed) : before.lineupConfirmed,
        })
        .where(eq(matches.id, matchId));
      await recordAuditLog({
        actorId: user.id,
        actorEmail: user.email,
        action: "ADMIN_UPDATE_MATCH",
        entityType: "match",
        entityId: matchId,
        beforeData: { homeScore: before.homeScore, awayScore: before.awayScore, status: before.status },
        afterData: body,
      });
      return NextResponse.json({ ok: true, message: "Placar/status da partida atualizado." });
    }

    // 7. TOGGLE LEAGUE ACTIVE
    if (action === "toggle_league") {
      const leagueId = Number(body.leagueId);
      const [l] = await db.select().from(leagues).where(eq(leagues.id, leagueId)).limit(1);
      if (!l) return NextResponse.json({ error: "Liga não encontrada." }, { status: 404 });
      await db.update(leagues).set({ isActive: !l.isActive }).where(eq(leagues.id, leagueId));
      await recordAuditLog({
        actorId: user.id,
        actorEmail: user.email,
        action: "ADMIN_TOGGLE_LEAGUE",
        entityType: "league",
        entityId: leagueId,
        afterData: { isActive: !l.isActive },
      });
      return NextResponse.json({ ok: true, message: `Liga ${l.isActive ? "desativada" : "reativada"}.` });
    }

    // 8. SECURITY ALERT RESOLUTION
    if (action === "resolve_alert") {
      const alertId = Number(body.alertId);
      const status = body.status === "dismissed" ? "dismissed" : "reviewed";
      await db.update(securityAlerts).set({ status }).where(eq(securityAlerts.id, alertId));
      await recordAuditLog({
        actorId: user.id,
        actorEmail: user.email,
        action: "ADMIN_RESOLVE_ALERT",
        entityType: "security_alert",
        entityId: alertId,
        afterData: { status },
      });
      return NextResponse.json({ ok: true, message: "Alerta atualizado." });
    }

    // 9. SYNC EXTERNAL FOOTBALL API
    if (action === "sync_external_api") {
      const syncResult = await fetchExternalFixtures(2025);
      await recordAuditLog({
        actorId: user.id,
        actorEmail: user.email,
        action: "EXTERNAL_API_SYNC_CHECK",
        entityType: "integration",
        entityId: "api-football",
        afterData: { ok: syncResult.ok, mode: syncResult.mode, count: syncResult.fixtures.length },
      });
      return NextResponse.json(syncResult);
    }

    return NextResponse.json({ error: "Ação administrativa inválida." }, { status: 400 });
  } catch (err) {
    console.error("[admin POST]", err);
    return NextResponse.json({ error: "Erro ao executar operação administrativa." }, { status: 500 });
  }
}
