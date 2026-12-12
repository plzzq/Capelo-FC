import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import {
  clubs,
  lineups,
  lineupPlayers,
  players,
  playerRoundStats,
  users,
} from "@/db/schema";
import { and, eq, inArray } from "drizzle-orm";
import { requireUser } from "@/lib/auth";
import { getActiveRound } from "@/lib/market-guard";
import { FORMATIONS, round2 } from "@/lib/scoring";
import { trackMissionProgress } from "@/lib/missions";
import { checkRateLimit, recordSecurityAlert } from "@/lib/security";

// LAT slots accept ZAG players because the import pipeline maps all
// defenders to ZAG and does not distinguish lateral from centre-back.
const SLOT_ACCEPTED_POSITIONS: Record<string, string[]> = {
  LAT: ["LAT", "ZAG"],
  ZAG: ["ZAG", "LAT"],
  GOL: ["GOL"],
  MEI: ["MEI"],
  ATA: ["ATA"],
  TEC: ["TEC"],
};

export const dynamic = "force-dynamic";

export async function GET() {
  const { user, error } = await requireUser();
  if (error) return error;

  try {
    const activeRound = await getActiveRound();
    if (!activeRound) {
      return NextResponse.json({ error: "Nenhuma rodada configurada." }, { status: 404 });
    }

    const [lineup] = await db
      .select()
      .from(lineups)
      .where(and(eq(lineups.userId, user.id), eq(lineups.roundId, activeRound.id)))
      .limit(1);

    const allClubs = await db.select().from(clubs);
    const clubMap = new Map(allClubs.map((c) => [c.id, c]));

    const roundStats = await db
      .select()
      .from(playerRoundStats)
      .where(eq(playerRoundStats.roundId, activeRound.id));
    const statsMap = new Map(roundStats.map((s) => [s.playerId, s.calculatedPoints]));

    let slots: Record<
      string,
      typeof players.$inferSelect & {
        club: typeof clubs.$inferSelect;
        roundPoints: number;
      }
    > = {};
    let squadValue = 0;

    if (lineup) {
      const items = await db
        .select({
          slotKey: lineupPlayers.slotKey,
          purchasePrice: lineupPlayers.purchasePrice,
          player: players,
        })
        .from(lineupPlayers)
        .innerJoin(players, eq(lineupPlayers.playerId, players.id))
        .where(eq(lineupPlayers.lineupId, lineup.id));

      slots = {};
      for (const it of items) {
        squadValue += it.player.price;
        slots[it.slotKey] = {
          ...it.player,
          club: clubMap.get(it.player.clubId)!,
          roundPoints: round2(statsMap.get(it.player.id) ?? 0),
        };
      }
      squadValue = round2(squadValue);
    }

    const budget = round2(user.budget);
    const totalAvailable = lineup?.isLocked ? budget : round2(budget + squadValue);

    return NextResponse.json({
      round: activeRound,
      marketOpen: activeRound.status === "open",
      formation: lineup?.formation ?? "4-3-3",
      captainPlayerId: lineup?.captainPlayerId ?? null,
      totalCost: squadValue,
      coachBonusPoints: round2(lineup?.coachBonusPoints ?? 0),
      totalPoints: round2(lineup?.totalPoints ?? 0),
      budget,
      patrimony: totalAvailable,
      savedAt: lineup?.savedAt ?? null,
      slots,
    });
  } catch (err) {
    console.error("[lineup GET]", err);
    return NextResponse.json({ error: "Erro ao carregar escalação." }, { status: 500 });
  }
}

const saveLineupSchema = z.object({
  formation: z.string().refine((f) => Boolean(FORMATIONS[f]), "Formação tática inválida."),
  captainPlayerId: z.number().int().positive().nullable().optional(),
  slots: z.record(z.string(), z.number().int().positive()),
});

export async function POST(req: Request) {
  const { user, error } = await requireUser();
  if (error) return error;

  try {
    const activeRound = await getActiveRound();
    if (!activeRound) {
      return NextResponse.json({ error: "Nenhuma rodada ativa." }, { status: 404 });
    }
    if (activeRound.status !== "open") {
      return NextResponse.json(
        {
          error:
            "Mercado fechado! Não é possível alterar a escalação após o fechamento da rodada.",
        },
        { status: 403 }
      );
    }

    // Anomaly monitor for excessive lineup bursts
    const rate = checkRateLimit(`lineup:${user.id}`, 30, 60_000);
    if (!rate.allowed) {
      await recordSecurityAlert({
        userId: user.id,
        severity: "low",
        ruleCode: "LINEUP_SAVE_BURST",
        description: `Usuário ${user.email} ultrapassou 30 salvamentos de escalação em 1 minuto.`,
      });
      return NextResponse.json(
        { error: "Muitas alterações seguidas. Aguarde alguns segundos." },
        { status: 429 }
      );
    }

    const body = await req.json();
    const parsed = saveLineupSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Escalação inválida." },
        { status: 400 }
      );
    }

    const { formation, slots } = parsed.data;
    const def = FORMATIONS[formation];
    const validSlotMap = new Map(def.slots.map((s) => [s.key, s.position]));

    const entries = Object.entries(slots).filter(([k]) => validSlotMap.has(k));
    const playerIds = entries.map(([, pid]) => pid);
    const uniqueIds = new Set(playerIds);
    if (uniqueIds.size !== playerIds.length) {
      return NextResponse.json(
        { error: "Não é permitido escalar o mesmo jogador em duas posições." },
        { status: 400 }
      );
    }

    const dbPlayers =
      playerIds.length > 0
        ? await db.select().from(players).where(inArray(players.id, playerIds))
        : [];
    if (dbPlayers.length !== playerIds.length) {
      return NextResponse.json(
        { error: "Um ou mais atletas selecionados não existem." },
        { status: 400 }
      );
    }
    const playerMap = new Map(dbPlayers.map((p) => [p.id, p]));

    // Restrict to Série A clubs only
    const clubIdSet = [...new Set(dbPlayers.map((p) => p.clubId))];
    if (clubIdSet.length > 0) {
      const dbClubs = await db.select().from(clubs).where(inArray(clubs.id, clubIdSet));
      const clubLeagueMap = new Map(dbClubs.map((c) => [c.id, c.leagueId]));
      for (const player of dbPlayers) {
        const lg = clubLeagueMap.get(player.clubId);
        if (lg !== null && lg !== undefined && lg !== 71) {
          return NextResponse.json(
            { error: "Apenas jogadores de clubes da Série A podem ser escalados." },
            { status: 400 }
          );
        }
      }
    }

    let newTotalCost = 0;
    for (const [slotKey, pid] of entries) {
      const expectedPos = validSlotMap.get(slotKey)!;
      const player = playerMap.get(pid)!;
      const accepted = SLOT_ACCEPTED_POSITIONS[expectedPos] ?? [expectedPos];
      if (!accepted.includes(player.position)) {
        return NextResponse.json(
          {
            error: `${player.nickname} (${player.position}) não pode ocupar a vaga ${slotKey} (${expectedPos}).`,
          },
          { status: 400 }
        );
      }
      newTotalCost += player.price;
    }
    newTotalCost = round2(newTotalCost);

    // Server-side authoritative patrimony check (current cash + currently owned round lineup market value)
    const [existingLineup] = await db
      .select()
      .from(lineups)
      .where(and(eq(lineups.userId, user.id), eq(lineups.roundId, activeRound.id)))
      .limit(1);

    let ownedValue = 0;
    if (existingLineup && !existingLineup.isLocked) {
      const existingItems = await db
        .select({ price: players.price })
        .from(lineupPlayers)
        .innerJoin(players, eq(lineupPlayers.playerId, players.id))
        .where(eq(lineupPlayers.lineupId, existingLineup.id));
      ownedValue = round2(existingItems.reduce((sum, it) => sum + it.price, 0));
    }

    const totalPatrimony = round2(user.budget + ownedValue);
    if (newTotalCost > totalPatrimony + 0.001) {
      return NextResponse.json(
        {
          error: `Saldo insuficiente! Elenco custa F$ ${newTotalCost.toFixed(
            2
          )}, mas seu patrimônio disponível é F$ ${totalPatrimony.toFixed(2)}.`,
        },
        { status: 400 }
      );
    }

    let captainId = parsed.data.captainPlayerId ?? null;
    if (captainId !== null) {
      const cap = playerMap.get(captainId);
      if (!cap || cap.position === "TEC") {
        captainId = null;
      }
    }
    if (captainId === null) {
      const firstField = dbPlayers.find((p) => p.position !== "TEC");
      captainId = firstField?.id ?? null;
    }

    const newBudget = round2(totalPatrimony - newTotalCost);

    let lineupId: number;
    if (existingLineup) {
      await db
        .update(lineups)
        .set({
          formation,
          captainPlayerId: captainId,
          totalCost: newTotalCost,
          savedAt: new Date(),
        })
        .where(eq(lineups.id, existingLineup.id));
      await db.delete(lineupPlayers).where(eq(lineupPlayers.lineupId, existingLineup.id));
      lineupId = existingLineup.id;
    } else {
      const [created] = await db
        .insert(lineups)
        .values({
          userId: user.id,
          roundId: activeRound.id,
          formation,
          captainPlayerId: captainId,
          totalCost: newTotalCost,
          isLocked: false,
        })
        .returning();
      lineupId = created.id;
    }

    if (entries.length > 0) {
      await db.insert(lineupPlayers).values(
        entries.map(([slotKey, pid]) => ({
          lineupId,
          playerId: pid,
          slotKey,
          purchasePrice: playerMap.get(pid)!.price,
        }))
      );
    }

    await db
      .update(users)
      .set({ budget: newBudget, updatedAt: new Date() })
      .where(eq(users.id, user.id));

    if (entries.length === def.slots.length) {
      await trackMissionProgress(user.id, "SAVE_LINEUP", 1);
    }

    return NextResponse.json({
      ok: true,
      lineupId,
      formation,
      captainPlayerId: captainId,
      slotsCount: entries.length,
      totalCost: newTotalCost,
      budget: newBudget,
      patrimony: totalPatrimony,
      isComplete: entries.length === def.slots.length,
    });
  } catch (err) {
    console.error("[lineup POST]", err);
    return NextResponse.json({ error: "Erro ao salvar escalação." }, { status: 500 });
  }
}
