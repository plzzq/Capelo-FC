import { NextResponse } from "next/server";
import { db } from "@/db";
import {
  clubs,
  lineups,
  lineupPlayers,
  matches,
  matchEvents,
  players,
  playerRoundStats,
  rounds,
  users,
} from "@/db/schema";
import { and, asc, desc, eq, inArray } from "drizzle-orm";
import { getSessionUser, requireAdmin } from "@/lib/auth";
import {
  finalizeRound,
  getActiveRound,
  recalculateRoundLineups,
  syncCoachRoundPoints,
} from "@/lib/market-guard";
import { calculatePlayerPoints, round2 } from "@/lib/scoring";
import { recordAuditLog } from "@/lib/security";
import { seedDatabase } from "@/lib/seed";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    await seedDatabase(false);
    const { searchParams } = new URL(req.url);
    const roundIdParam = searchParams.get("roundId");

    const activeRound = await getActiveRound();
    const targetRound = roundIdParam
      ? (
          await db
            .select()
            .from(rounds)
            .where(eq(rounds.id, Number(roundIdParam)))
            .limit(1)
        )[0] ?? activeRound
      : activeRound;

    if (!targetRound) {
      return NextResponse.json({ error: "Nenhuma rodada encontrada." }, { status: 404 });
    }

    const [sessionUser, allClubs, roundMatches, events, statsRows, roundLineups, allUsers, allRounds] =
      await Promise.all([
        getSessionUser(),
        db.select().from(clubs),
        db
          .select()
          .from(matches)
          .where(eq(matches.roundId, targetRound.id))
          .orderBy(asc(matches.kickoffAt)),
        db
          .select({
            id: matchEvents.id,
            matchId: matchEvents.matchId,
            eventType: matchEvents.eventType,
            minute: matchEvents.minute,
            description: matchEvents.description,
            pointsDelta: matchEvents.pointsDelta,
            createdAt: matchEvents.createdAt,
            clubShort: clubs.shortName,
            clubColor: clubs.primaryColor,
            playerNickname: players.nickname,
          })
          .from(matchEvents)
          .innerJoin(clubs, eq(matchEvents.clubId, clubs.id))
          .leftJoin(players, eq(matchEvents.playerId, players.id))
          .where(eq(matchEvents.roundId, targetRound.id))
          .orderBy(desc(matchEvents.id))
          .limit(35),
        db
          .select({
            stat: playerRoundStats,
            player: players,
          })
          .from(playerRoundStats)
          .innerJoin(players, eq(playerRoundStats.playerId, players.id))
          .where(eq(playerRoundStats.roundId, targetRound.id))
          .orderBy(desc(playerRoundStats.calculatedPoints))
          .limit(24),
        db
          .select()
          .from(lineups)
          .where(eq(lineups.roundId, targetRound.id))
          .orderBy(desc(lineups.totalPoints)),
        db
          .select({
            id: users.id,
            name: users.name,
            clubName: users.clubName,
            crestConfig: users.crestConfig,
          })
          .from(users),
        db.select().from(rounds).orderBy(desc(rounds.number)),
      ]);

    const clubMap = new Map(allClubs.map((c) => [c.id, c]));
    const userMap = new Map(allUsers.map((u) => [u.id, u]));

    const enrichedMatches = roundMatches.map((m) => ({
      ...m,
      homeClub: clubMap.get(m.homeClubId),
      awayClub: clubMap.get(m.awayClubId),
    }));

    const topPlayers = statsRows.map((r) => ({
      ...r.player,
      club: clubMap.get(r.player.clubId),
      stats: r.stat,
      points: round2(r.stat.calculatedPoints),
      isProvisional: r.stat.isProvisional,
    }));

    const liveRanking = roundLineups.map((l, idx) => ({
      rank: idx + 1,
      userId: l.userId,
      name: userMap.get(l.userId)?.name ?? "Técnico",
      clubName: userMap.get(l.userId)?.clubName ?? "Clube",
      crestConfig: userMap.get(l.userId)?.crestConfig,
      formation: l.formation,
      coachBonusPoints: round2(l.coachBonusPoints),
      totalPoints: round2(l.totalPoints),
    }));

    let myLiveLineup = null;
    if (sessionUser) {
      const mine = roundLineups.find((l) => l.userId === sessionUser.id);
      if (mine) {
        const items = await db
          .select({
            slotKey: lineupPlayers.slotKey,
            player: players,
          })
          .from(lineupPlayers)
          .innerJoin(players, eq(lineupPlayers.playerId, players.id))
          .where(eq(lineupPlayers.lineupId, mine.id));
        const pIds = items.map((i) => i.player.id);
        const myStats =
          pIds.length > 0
            ? await db
                .select()
                .from(playerRoundStats)
                .where(
                  and(
                    eq(playerRoundStats.roundId, targetRound.id),
                    inArray(playerRoundStats.playerId, pIds)
                  )
                )
            : [];
        const myStatMap = new Map(myStats.map((s) => [s.playerId, s]));
        myLiveLineup = {
          formation: mine.formation,
          captainPlayerId: mine.captainPlayerId,
          coachBonusPoints: round2(mine.coachBonusPoints),
          totalPoints: round2(mine.totalPoints),
          players: items.map((it) => ({
            slotKey: it.slotKey,
            player: it.player,
            club: clubMap.get(it.player.clubId),
            isCaptain: mine.captainPlayerId === it.player.id,
            stats: myStatMap.get(it.player.id) ?? null,
            points: round2(myStatMap.get(it.player.id)?.calculatedPoints ?? 0),
          })),
        };
      }
    }

    return NextResponse.json({
      round: targetRound,
      rounds: allRounds,
      matches: enrichedMatches,
      events,
      topPlayers,
      liveRanking,
      myLiveLineup,
      isAdmin: sessionUser?.role === "admin",
      isDemo: true,
    });
  } catch (err) {
    console.error("[live GET]", err);
    return NextResponse.json({ error: "Erro ao carregar central ao vivo." }, { status: 500 });
  }
}

/**
 * Admin-only demo live simulation controls (start round live, emit real scout events, finalize round).
 */
export async function POST(req: Request) {
  const { user, error } = await requireAdmin();
  if (error) return error;

  try {
    const body = (await req.json()) as {
      action: "start_live" | "simulate_event" | "reopen_market" | "finalize";
      roundId?: number;
    };

    const active = body.roundId
      ? (await db.select().from(rounds).where(eq(rounds.id, body.roundId)).limit(1))[0]
      : await getActiveRound();
    if (!active) {
      return NextResponse.json({ error: "Rodada não encontrada." }, { status: 404 });
    }

    if (body.action === "reopen_market") {
      await db
        .update(rounds)
        .set({ status: "open", autoCloseEnabled: false })
        .where(eq(rounds.id, active.id));
      await recordAuditLog({
        actorId: user.id,
        actorEmail: user.email,
        action: "MARKET_REOPENED",
        entityType: "round",
        entityId: active.number,
      });
      return NextResponse.json({ ok: true, message: `Mercado da ${active.name} reaberto.` });
    }

    if (body.action === "start_live") {
      await db
        .update(rounds)
        .set({ status: "live", startedAt: new Date() })
        .where(eq(rounds.id, active.id));
      const rMatches = await db.select().from(matches).where(eq(matches.roundId, active.id));
      for (const m of rMatches) {
        await db
          .update(matches)
          .set({ status: "live", minute: Math.max(1, m.minute || 12), lineupConfirmed: true })
          .where(eq(matches.id, m.id));
      }
      if (rMatches[0]) {
        await db.insert(matchEvents).values({
          matchId: rMatches[0].id,
          roundId: active.id,
          clubId: rMatches[0].homeClubId,
          eventType: "kickoff",
          minute: 1,
          description: `[DEMO] Bola rolando na ${active.name}! Mercado fechado e pontuação provisória ativa.`,
          pointsDelta: 0,
        });
      }
      await recordAuditLog({
        actorId: user.id,
        actorEmail: user.email,
        action: "ROUND_LIVE_STARTED",
        entityType: "round",
        entityId: active.number,
      });
      return NextResponse.json({ ok: true, message: `${active.name} iniciada em modo AO VIVO (Demo).` });
    }

    if (body.action === "simulate_event") {
      if (active.status === "open") {
        await db
          .update(rounds)
          .set({ status: "live", startedAt: new Date() })
          .where(eq(rounds.id, active.id));
      }

      const rMatches = await db.select().from(matches).where(eq(matches.roundId, active.id));
      if (rMatches.length === 0) {
        return NextResponse.json({ error: "Rodada sem partidas." }, { status: 400 });
      }

      const chosenMatch = rMatches[Math.floor(Math.random() * rMatches.length)];
      const nextMinute = Math.min(90, (chosenMatch.minute || 10) + Math.floor(Math.random() * 11) + 4);
      const isHomeTeam = Math.random() >= 0.44;
      const actingClubId = isHomeTeam ? chosenMatch.homeClubId : chosenMatch.awayClubId;
      const concedingClubId = isHomeTeam ? chosenMatch.awayClubId : chosenMatch.homeClubId;

      const [actingPlayers, concedingPlayers] = await Promise.all([
        db
          .select()
          .from(players)
          .where(and(eq(players.clubId, actingClubId), eq(players.status, "provavel"))),
        db
          .select()
          .from(players)
          .where(and(eq(players.clubId, concedingClubId), eq(players.status, "provavel"))),
      ]);

      const fieldActing = actingPlayers.filter((p) => p.position !== "TEC");
      const roll = Math.random();
      const createdDescriptions: string[] = [];

      const bumpStat = async (
        player: typeof players.$inferSelect,
        delta: Partial<Record<"goals" | "assists" | "shotsSaved" | "tackles" | "saves" | "penaltiesSaved" | "goalsConceded" | "yellowCards" | "redCards" | "fouls", number>>
      ) => {
        const [prev] = await db
          .select()
          .from(playerRoundStats)
          .where(and(eq(playerRoundStats.playerId, player.id), eq(playerRoundStats.roundId, active.id)))
          .limit(1);

        const next = {
          goals: (prev?.goals ?? 0) + (delta.goals ?? 0),
          assists: (prev?.assists ?? 0) + (delta.assists ?? 0),
          shotsSaved: (prev?.shotsSaved ?? 0) + (delta.shotsSaved ?? 0),
          tackles: (prev?.tackles ?? 0) + (delta.tackles ?? 0),
          saves: (prev?.saves ?? 0) + (delta.saves ?? 0),
          penaltiesSaved: (prev?.penaltiesSaved ?? 0) + (delta.penaltiesSaved ?? 0),
          goalsConceded: (prev?.goalsConceded ?? 0) + (delta.goalsConceded ?? 0),
          yellowCards: (prev?.yellowCards ?? 0) + (delta.yellowCards ?? 0),
          redCards: (prev?.redCards ?? 0) + (delta.redCards ?? 0),
          fouls: (prev?.fouls ?? 0) + (delta.fouls ?? 0),
          adminAdjustment: prev?.adminAdjustment ?? 0,
        };
        const calculatedPoints = calculatePlayerPoints(player.position, next);
        await db
          .insert(playerRoundStats)
          .values({
            playerId: player.id,
            roundId: active.id,
            matchId: chosenMatch.id,
            ...next,
            calculatedPoints,
            isProvisional: true,
            updatedAt: new Date(),
          })
          .onConflictDoUpdate({
            target: [playerRoundStats.playerId, playerRoundStats.roundId],
            set: { ...next, calculatedPoints, isProvisional: true, updatedAt: new Date() },
          });
      };

      if (roll < 0.36 && fieldActing.length > 0) {
        // GOAL + optional ASSIST + opponent defenders GS
        const attackers = fieldActing.filter((p) => p.position === "ATA" || p.position === "MEI");
        const scorer = (attackers.length > 0 ? attackers : fieldActing)[
          Math.floor(Math.random() * (attackers.length || fieldActing.length))
        ];
        await bumpStat(scorer, { goals: 1 });
        await db
          .update(matches)
          .set({
            status: "live",
            minute: nextMinute,
            lineupConfirmed: true,
            homeScore: isHomeTeam ? chosenMatch.homeScore + 1 : chosenMatch.homeScore,
            awayScore: !isHomeTeam ? chosenMatch.awayScore + 1 : chosenMatch.awayScore,
          })
          .where(eq(matches.id, chosenMatch.id));

        const descText = `[DEMO] GOOOL! ${scorer.nickname} balança as redes (+8,0 pts)`;
        await db.insert(matchEvents).values({
          matchId: chosenMatch.id,
          roundId: active.id,
          playerId: scorer.id,
          clubId: actingClubId,
          eventType: "goal",
          minute: nextMinute,
          description: descText,
          pointsDelta: 8.0,
        });
        createdDescriptions.push(descText);

        const assisters = fieldActing.filter((p) => p.id !== scorer.id && p.position !== "GOL");
        if (assisters.length > 0 && Math.random() < 0.78) {
          const assister = assisters[Math.floor(Math.random() * assisters.length)];
          await bumpStat(assister, { assists: 1 });
          await db.insert(matchEvents).values({
            matchId: chosenMatch.id,
            roundId: active.id,
            playerId: assister.id,
            clubId: actingClubId,
            eventType: "assist",
            minute: nextMinute,
            description: `[DEMO] Assistência de ${assister.nickname} para o gol de ${scorer.nickname} (+5,0 pts)`,
            pointsDelta: 5.0,
          });
        }

        // Apply -2 goal conceded to opposing GOL/LAT/ZAG
        const defenders = concedingPlayers.filter(
          (p) => p.position === "GOL" || p.position === "LAT" || p.position === "ZAG"
        );
        for (const def of defenders) {
          await bumpStat(def, { goalsConceded: 1 });
        }
      } else if (roll < 0.56) {
        // Goalkeeper save + shot saved
        const gk = actingPlayers.find((p) => p.position === "GOL");
        const shooter = concedingPlayers.find((p) => p.position === "ATA" || p.position === "MEI");
        await db
          .update(matches)
          .set({ status: "live", minute: nextMinute, lineupConfirmed: true })
          .where(eq(matches.id, chosenMatch.id));
        if (gk) {
          await bumpStat(gk, { saves: 2 });
          const text = `[DEMO] Duas grandes defesas de ${gk.nickname}! (+2,0 pts)`;
          await db.insert(matchEvents).values({
            matchId: chosenMatch.id,
            roundId: active.id,
            playerId: gk.id,
            clubId: actingClubId,
            eventType: "save",
            minute: nextMinute,
            description: text,
            pointsDelta: 2.0,
          });
          createdDescriptions.push(text);
        }
        if (shooter) {
          await bumpStat(shooter, { shotsSaved: 1 });
        }
      } else if (roll < 0.76 && fieldActing.length > 0) {
        // Key tackles
        const defs = fieldActing.filter((p) => p.position === "LAT" || p.position === "ZAG" || p.position === "MEI");
        const actor = (defs.length > 0 ? defs : fieldActing)[
          Math.floor(Math.random() * (defs.length || fieldActing.length))
        ];
        await db
          .update(matches)
          .set({ status: "live", minute: nextMinute, lineupConfirmed: true })
          .where(eq(matches.id, chosenMatch.id));
        await bumpStat(actor, { tackles: 2 });
        const text = `[DEMO] ${actor.nickname} crava 2 desarmes seguidos (+3,0 pts)`;
        await db.insert(matchEvents).values({
          matchId: chosenMatch.id,
          roundId: active.id,
          playerId: actor.id,
          clubId: actingClubId,
          eventType: "tackle",
          minute: nextMinute,
          description: text,
          pointsDelta: 3.0,
        });
        createdDescriptions.push(text);
      } else if (roll < 0.85) {
        // Penalty saved!
        const gk = actingPlayers.find((p) => p.position === "GOL");
        await db
          .update(matches)
          .set({ status: "live", minute: nextMinute, lineupConfirmed: true })
          .where(eq(matches.id, chosenMatch.id));
        if (gk) {
          await bumpStat(gk, { penaltiesSaved: 1 });
          const text = `[DEMO] PÊNALTI DEFENDIDO! ${gk.nickname} voa no canto (+7,0 pts)`;
          await db.insert(matchEvents).values({
            matchId: chosenMatch.id,
            roundId: active.id,
            playerId: gk.id,
            clubId: actingClubId,
            eventType: "penalty_saved",
            minute: nextMinute,
            description: text,
            pointsDelta: 7.0,
          });
          createdDescriptions.push(text);
        }
      } else if (fieldActing.length > 0) {
        // Yellow card + foul
        const actor = fieldActing[Math.floor(Math.random() * fieldActing.length)];
        await db
          .update(matches)
          .set({ status: "live", minute: nextMinute, lineupConfirmed: true })
          .where(eq(matches.id, chosenMatch.id));
        await bumpStat(actor, { yellowCards: 1, fouls: 1 });
        const text = `[DEMO] Cartão amarelo + falta cometida por ${actor.nickname} (-1,5 pts)`;
        await db.insert(matchEvents).values({
          matchId: chosenMatch.id,
          roundId: active.id,
          playerId: actor.id,
          clubId: actingClubId,
          eventType: "yellow_card",
          minute: nextMinute,
          description: text,
          pointsDelta: -1.5,
        });
        createdDescriptions.push(text);
      }

      await syncCoachRoundPoints(active.id);
      await recalculateRoundLineups(active.id);

      return NextResponse.json({
        ok: true,
        message: createdDescriptions[0] ?? "Lance demonstrativo processado e rankings atualizados.",
      });
    }

    if (body.action === "finalize") {
      const summary = await finalizeRound(active.id);
      await db.update(playerRoundStats).set({ isProvisional: false }).where(eq(playerRoundStats.roundId, active.id));
      await recordAuditLog({
        actorId: user.id,
        actorEmail: user.email,
        action: "ROUND_FINALIZED",
        entityType: "round",
        entityId: active.number,
        afterData: summary,
      });
      return NextResponse.json({
        ok: true,
        summary,
        message: `Rodada ${summary.roundNumber} encerrada! ${summary.playersValued} jogadores valorizados, ${summary.predictionsScored} palpites apurados e ${summary.x1Resolved} duelos X1 decididos.`,
      });
    }

    return NextResponse.json({ error: "Ação inválida." }, { status: 400 });
  } catch (err) {
    console.error("[live POST]", err);
    return NextResponse.json({ error: "Erro ao processar ação ao vivo." }, { status: 500 });
  }
}
