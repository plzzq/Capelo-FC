import { db } from "@/db";
import {
  rounds,
  lineups,
  lineupPlayers,
  players,
  playerRoundStats,
  playerPriceHistory,
  matches,
  predictions,
  x1Challenges,
  users,
} from "@/db/schema";
import { and, asc, desc, eq, inArray, lte, sql } from "drizzle-orm";
import {
  calculateLineupTotal,
  calculateNewPlayerPrice,
  calculatePlayerPoints,
  round2,
  scorePrediction,
} from "./scoring";
import { getLevelFromXp } from "./utils";

/**
 * Automatically closes any open round whose marketClosesAt deadline has elapsed.
 */
export async function syncRoundMarketStatuses(): Promise<void> {
  const now = new Date();
  await db
    .update(rounds)
    .set({ status: "closed" })
    .where(
      and(
        eq(rounds.status, "open"),
        eq(rounds.autoCloseEnabled, true),
        lte(rounds.marketClosesAt, now)
      )
    );
}

/**
 * Returns the primary "active" round: prioritizes live, then closed, then earliest open, else latest finished.
 */
export async function getActiveRound() {
  await syncRoundMarketStatuses();
  const all = await db.select().from(rounds).orderBy(asc(rounds.number));
  if (all.length === 0) return null;

  const live = all.find((r) => r.status === "live");
  if (live) return live;

  const open = all.find((r) => r.status === "open");
  if (open) return open;

  const closed = all.find((r) => r.status === "closed");
  if (closed) return closed;

  return all[all.length - 1];
}

/**
 * Returns the next round whose market is open for lineup edits.
 */
export async function getEditableRound() {
  await syncRoundMarketStatuses();
  const [open] = await db
    .select()
    .from(rounds)
    .where(eq(rounds.status, "open"))
    .orderBy(asc(rounds.number))
    .limit(1);
  return open ?? null;
}

/**
 * Recalculates every user's lineup total points (including captain 1.5x and coach tactical bonus)
 * for a given round using player_round_stats.
 */
export async function recalculateRoundLineups(roundId: number): Promise<number> {
  const roundStats = await db
    .select()
    .from(playerRoundStats)
    .where(eq(playerRoundStats.roundId, roundId));

  const pointsByPlayer = new Map<number, number>();
  for (const st of roundStats) {
    pointsByPlayer.set(st.playerId, st.calculatedPoints);
  }

  const allRoundLineups = await db
    .select()
    .from(lineups)
    .where(eq(lineups.roundId, roundId));

  if (allRoundLineups.length === 0) return 0;

  const lineupIds = allRoundLineups.map((l) => l.id);
  const allSlots = await db
    .select({
      lineupId: lineupPlayers.lineupId,
      playerId: lineupPlayers.playerId,
      position: players.position,
      tacticalStyle: players.tacticalStyle,
      coachBonusCap: players.coachBonusCap,
    })
    .from(lineupPlayers)
    .innerJoin(players, eq(lineupPlayers.playerId, players.id))
    .where(inArray(lineupPlayers.lineupId, lineupIds));

  const slotsByLineup = new Map<number, typeof allSlots>();
  for (const s of allSlots) {
    const arr = slotsByLineup.get(s.lineupId) ?? [];
    arr.push(s);
    slotsByLineup.set(s.lineupId, arr);
  }

  for (const lineup of allRoundLineups) {
    const slots = slotsByLineup.get(lineup.id) ?? [];
    const { totalPoints, coachBonusPoints } = calculateLineupTotal(
      slots.map((s) => ({
        playerId: s.playerId,
        position: s.position,
        basePoints: pointsByPlayer.get(s.playerId) ?? 0,
        tacticalStyle: s.tacticalStyle,
        coachBonusCap: s.coachBonusCap,
      })),
      lineup.captainPlayerId
    );

    await db
      .update(lineups)
      .set({ totalPoints, coachBonusPoints })
      .where(eq(lineups.id, lineup.id));
  }

  return allRoundLineups.length;
}

/**
 * Computes average club points for coaches (TEC) based on their club's field players in the round.
 */
export async function syncCoachRoundPoints(roundId: number): Promise<void> {
  const coaches = await db.select().from(players).where(eq(players.position, "TEC"));
  const fieldPlayers = await db
    .select({
      id: players.id,
      clubId: players.clubId,
      points: playerRoundStats.calculatedPoints,
      matchId: playerRoundStats.matchId,
    })
    .from(playerRoundStats)
    .innerJoin(players, eq(playerRoundStats.playerId, players.id))
    .where(eq(playerRoundStats.roundId, roundId));

  for (const coach of coaches) {
    const clubStats = fieldPlayers.filter((fp) => fp.clubId === coach.clubId && fp.id !== coach.id);
    if (clubStats.length === 0) continue;
    const avg = round2(
      clubStats.reduce((sum, s) => sum + s.points, 0) / clubStats.length
    );
    await db
      .insert(playerRoundStats)
      .values({
        playerId: coach.id,
        roundId,
        matchId: clubStats[0].matchId,
        calculatedPoints: avg,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: [playerRoundStats.playerId, playerRoundStats.roundId],
        set: { calculatedPoints: avg, updatedAt: new Date() },
      });
  }
}

/**
 * Finalizes a round:
 * 1. Marks round & its matches finished.
 * 2. Syncs coach points and recalculates all lineups.
 * 3. Runs dynamic valuation algorithm on players with round stats and stores price history.
 * 4. Scores pending match predictions and updates users' predictionPoints.
 * 5. Resolves accepted X1 head-to-head challenges and awards virtual coins & XP.
 * 6. Refunds current lineup market value change to users' next-round budget naturally.
 */
export async function finalizeRound(roundId: number): Promise<{
  roundNumber: number;
  lineupsUpdated: number;
  playersValued: number;
  predictionsScored: number;
  x1Resolved: number;
}> {
  const [round] = await db.select().from(rounds).where(eq(rounds.id, roundId)).limit(1);
  if (!round) throw new Error("Rodada não encontrada.");

  // Ensure every match in round is finished
  const roundMatches = await db.select().from(matches).where(eq(matches.roundId, roundId));
  for (const m of roundMatches) {
    if (m.status !== "finished") {
      await db
        .update(matches)
        .set({ status: "finished", minute: 90, lineupConfirmed: true })
        .where(eq(matches.id, m.id));
    }
  }

  // Recompute any stat points defensively
  const stats = await db
    .select({ stat: playerRoundStats, position: players.position })
    .from(playerRoundStats)
    .innerJoin(players, eq(playerRoundStats.playerId, players.id))
    .where(eq(playerRoundStats.roundId, roundId));

  for (const row of stats) {
    if (row.position === "TEC") continue;
    const pts = calculatePlayerPoints(row.position, row.stat);
    if (pts !== row.stat.calculatedPoints) {
      await db
        .update(playerRoundStats)
        .set({ calculatedPoints: pts, updatedAt: new Date() })
        .where(eq(playerRoundStats.id, row.stat.id));
    }
  }

  await syncCoachRoundPoints(roundId);
  const lineupsUpdated = await recalculateRoundLineups(roundId);

  // Update player prices via valuation algorithm (only if round wasn't already finished)
  let playersValued = 0;
  if (round.status !== "finished") {
    const updatedStats = await db
      .select()
      .from(playerRoundStats)
      .where(eq(playerRoundStats.roundId, roundId));
    const statMap = new Map(updatedStats.map((s) => [s.playerId, s]));
    const allPlayers = await db.select().from(players);

    for (const p of allPlayers) {
      const st = statMap.get(p.id);
      if (!st) continue;
      const { newPrice, variation } = calculateNewPlayerPrice({
        currentPrice: p.price,
        roundPoints: st.calculatedPoints,
        lastPoints: p.lastPoints,
        gamesPlayed: p.gamesPlayed,
      });

      const newGames = p.gamesPlayed + 1;
      const newTotal = round2(p.totalPoints + st.calculatedPoints);
      const newAvg = round2(newTotal / newGames);

      const summary = p.statsSummary;
      await db
        .update(players)
        .set({
          previousPrice: p.price,
          price: newPrice,
          priceVariation: variation,
          lastPoints: st.calculatedPoints,
          totalPoints: newTotal,
          avgPoints: newAvg,
          gamesPlayed: newGames,
          statsSummary: {
            goals: (summary?.goals ?? 0) + st.goals,
            assists: (summary?.assists ?? 0) + st.assists,
            shotsSaved: (summary?.shotsSaved ?? 0) + st.shotsSaved,
            tackles: (summary?.tackles ?? 0) + st.tackles,
            saves: (summary?.saves ?? 0) + st.saves,
            penaltiesSaved: (summary?.penaltiesSaved ?? 0) + st.penaltiesSaved,
            goalsConceded: (summary?.goalsConceded ?? 0) + st.goalsConceded,
            yellowCards: (summary?.yellowCards ?? 0) + st.yellowCards,
            redCards: (summary?.redCards ?? 0) + st.redCards,
            fouls: (summary?.fouls ?? 0) + st.fouls,
          },
          updatedAt: new Date(),
        })
        .where(eq(players.id, p.id));

      await db
        .insert(playerPriceHistory)
        .values({
          playerId: p.id,
          roundNumber: round.number,
          price: newPrice,
          points: st.calculatedPoints,
          variation,
        })
        .onConflictDoUpdate({
          target: [playerPriceHistory.playerId, playerPriceHistory.roundNumber],
          set: { price: newPrice, points: st.calculatedPoints, variation },
        });

      playersValued += 1;
    }

    // Credit players' updated market value back to each user's liquid budget for the next round
    const rLineups = await db
      .select()
      .from(lineups)
      .where(and(eq(lineups.roundId, roundId), eq(lineups.isLocked, false)));

    for (const l of rLineups) {
      const members = await db
        .select({ currentPrice: players.price })
        .from(lineupPlayers)
        .innerJoin(players, eq(lineupPlayers.playerId, players.id))
        .where(eq(lineupPlayers.lineupId, l.id));
      const newSquadValue = round2(members.reduce((sum, m) => sum + m.currentPrice, 0));
      const diff = round2(newSquadValue - l.totalCost);
      await db
        .update(users)
        .set({
          budget: sql`GREATEST(10, ROUND((${users.budget} + ${l.totalCost} + ${diff})::numeric, 2)::double precision)`,
        })
        .where(eq(users.id, l.userId));
      await db.update(lineups).set({ isLocked: true }).where(eq(lineups.id, l.id));
    }
  }

  // Score predictions
  let predictionsScored = 0;
  const freshMatches = await db.select().from(matches).where(eq(matches.roundId, roundId));
  const matchMap = new Map(freshMatches.map((m) => [m.id, m]));
  const unscoredPredictions = await db
    .select()
    .from(predictions)
    .where(and(eq(predictions.roundId, roundId), eq(predictions.isScored, false)));

  for (const pred of unscoredPredictions) {
    const match = matchMap.get(pred.matchId);
    if (!match) continue;
    const res = scorePrediction({
      predictedHome: pred.predictedHome,
      predictedAway: pred.predictedAway,
      predictedWinner: pred.predictedWinner,
      predictedTotalGoals: pred.predictedTotalGoals,
      actualHome: match.homeScore,
      actualAway: match.awayScore,
    });

    await db
      .update(predictions)
      .set({ pointsEarned: res.points, isScored: true })
      .where(eq(predictions.id, pred.id));

    if (res.points > 0) {
      const coinBonus = res.exactScore ? 2.5 : res.rightWinner ? 1.0 : 0.5;
      const [u] = await db.select().from(users).where(eq(users.id, pred.userId)).limit(1);
      if (u) {
        const nextXp = u.xp + res.points * 5;
        await db
          .update(users)
          .set({
            predictionPoints: u.predictionPoints + res.points,
            budget: round2(u.budget + coinBonus),
            xp: nextXp,
            level: getLevelFromXp(nextXp).level,
          })
          .where(eq(users.id, u.id));
      }
    }
    predictionsScored += 1;
  }

  // Resolve accepted X1 challenges
  let x1Resolved = 0;
  const activeDuels = await db
    .select()
    .from(x1Challenges)
    .where(and(eq(x1Challenges.roundId, roundId), eq(x1Challenges.status, "accepted")));

  const finalLineups = await db.select().from(lineups).where(eq(lineups.roundId, roundId));
  const lineupPtsByUser = new Map(finalLineups.map((l) => [l.userId, l.totalPoints]));

  for (const duel of activeDuels) {
    if (!duel.opponentId) continue;
    const cScore = round2(lineupPtsByUser.get(duel.challengerId) ?? 0);
    const oScore = round2(lineupPtsByUser.get(duel.opponentId) ?? 0);
    let winnerId: string | null = null;
    if (cScore > oScore) winnerId = duel.challengerId;
    else if (oScore > cScore) winnerId = duel.opponentId;

    await db
      .update(x1Challenges)
      .set({
        challengerScore: cScore,
        opponentScore: oScore,
        winnerId,
        status: "finished",
      })
      .where(eq(x1Challenges.id, duel.id));

    if (winnerId) {
      const loserId = winnerId === duel.challengerId ? duel.opponentId : duel.challengerId;
      const [winner] = await db.select().from(users).where(eq(users.id, winnerId)).limit(1);
      if (winner) {
        const nextXp = winner.xp + duel.rewardXp;
        await db
          .update(users)
          .set({
            x1Wins: winner.x1Wins + 1,
            budget: round2(winner.budget + duel.rewardCoins),
            xp: nextXp,
            level: getLevelFromXp(nextXp).level,
          })
          .where(eq(users.id, winner.id));
      }
      await db
        .update(users)
        .set({ x1Losses: sql`${users.x1Losses} + 1` })
        .where(eq(users.id, loserId));
    } else {
      await db
        .update(users)
        .set({ x1Draws: sql`${users.x1Draws} + 1` })
        .where(inArray(users.id, [duel.challengerId, duel.opponentId]));
    }
    x1Resolved += 1;
  }

  // Mark round finished
  await db
    .update(rounds)
    .set({ status: "finished", finishedAt: new Date() })
    .where(eq(rounds.id, roundId));

  // Ensure the next round is open if one exists
  const [nextRound] = await db
    .select()
    .from(rounds)
    .where(eq(rounds.number, round.number + 1))
    .limit(1);
  if (nextRound && nextRound.status === "closed") {
    await db
      .update(rounds)
      .set({ status: "open" })
      .where(eq(rounds.id, nextRound.id));
  }

  return {
    roundNumber: round.number,
    lineupsUpdated,
    playersValued,
    predictionsScored,
    x1Resolved,
  };
}

export async function getUserPatrimony(userId: string): Promise<{
  budget: number;
  squadValue: number;
  patrimony: number;
}> {
  const [user] = await db
    .select({ budget: users.budget })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  const budget = round2(user?.budget ?? 0);

  const activeRound = await getActiveRound();
  if (!activeRound || activeRound.status === "finished") {
    return { budget, squadValue: 0, patrimony: budget };
  }

  const [lineup] = await db
    .select()
    .from(lineups)
    .where(and(eq(lineups.userId, userId), eq(lineups.roundId, activeRound.id)))
    .orderBy(desc(lineups.savedAt))
    .limit(1);

  if (!lineup || lineup.isLocked) {
    return { budget, squadValue: 0, patrimony: budget };
  }

  const members = await db
    .select({ price: players.price })
    .from(lineupPlayers)
    .innerJoin(players, eq(lineupPlayers.playerId, players.id))
    .where(eq(lineupPlayers.lineupId, lineup.id));

  const squadValue = round2(members.reduce((sum, m) => sum + m.price, 0));
  return { budget, squadValue, patrimony: round2(budget + squadValue) };
}
