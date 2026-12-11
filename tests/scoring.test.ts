// Set a dummy DATABASE_URL so the db module initialises without throwing
// when this test is run without a real database connection.
process.env.DATABASE_URL = process.env.DATABASE_URL ?? "postgresql://postgres:postgres@localhost:5432/test_db";

import assert from "node:assert/strict";
import {
  calculateCoachTacticalBonus,
  calculateLineupTotal,
  calculateNewPlayerPrice,
  calculatePlayerPoints,
  FORMATIONS,
  scorePrediction,
} from "../src/lib/scoring";
import {
  buildOptimalAiLineup,
  evaluatePlayersForRound,
  type AiCandidatePlayer,
} from "../src/lib/ai-assistant";
import { externalPlayerStatSchema } from "../src/lib/football-api";

console.log("Running Capelo FC automated domain engine tests...");

// 1. Official Scoring Rules Tests
const strikerPts = calculatePlayerPoints("ATA", {
  goals: 2, // +16
  assists: 1, // +5
  shotsSaved: 1, // +1.2
  tackles: 1, // +1.5
  saves: 0,
  penaltiesSaved: 0,
  goalsConceded: 3, // Ignored for ATA!
  yellowCards: 1, // -1
  redCards: 0,
  fouls: 2, // -1
});
assert.equal(strikerPts, 21.7, "Striker scoring should ignore goalsConceded and sum scouts accurately");

const gkPts = calculatePlayerPoints("GOL", {
  goals: 0,
  assists: 0,
  shotsSaved: 0,
  tackles: 0,
  saves: 4, // +4
  penaltiesSaved: 1, // +7
  goalsConceded: 1, // -2
  yellowCards: 0,
  redCards: 0,
  fouls: 0,
});
assert.equal(gkPts, 9.0, "Goalkeeper scoring should deduct -2 for goals conceded");

const defWithAdminFix = calculatePlayerPoints("ZAG", {
  goals: 0,
  assists: 0,
  shotsSaved: 0,
  tackles: 2, // +3
  saves: 0,
  penaltiesSaved: 0,
  goalsConceded: 1, // -2
  yellowCards: 0,
  redCards: 1, // -3
  fouls: 0,
  adminAdjustment: 1.5,
});
assert.equal(defWithAdminFix, -0.5, "Defender scoring with admin adjustment");

// 2. Capped Tactical Coach Bonus
const offBonus = calculateCoachTacticalBonus(
  "ofensivo",
  [
    { position: "ATA", points: 30 },
    { position: "ATA", points: 30 },
  ],
  2.0
);
assert.equal(offBonus, 2.0, "Coach bonus must strictly obey its cap of +2.0 pts");

const lineupTotal = calculateLineupTotal(
  [
    { playerId: 1, position: "ATA", basePoints: 10 }, // captain -> 15
    { playerId: 2, position: "MEI", basePoints: 8 },
    { playerId: 3, position: "TEC", basePoints: 6, tacticalStyle: "ofensivo", coachBonusCap: 2.0 }, // bonus 10 * 0.05 = 0.5
  ],
  1
);
assert.equal(lineupTotal.coachBonusPoints, 0.5);
assert.equal(lineupTotal.totalPoints, 29.5);

// 3. Valuation Algorithm (appreciation, depreciation & clamps)
const surge = calculateNewPlayerPrice({
  currentPrice: 8.0,
  roundPoints: 14.0,
  lastPoints: 5.0,
  gamesPlayed: 5,
});
assert.ok(surge.variation > 0 && surge.newPrice > 8.0, "Strong round score must appreciate player price");

const drop = calculateNewPlayerPrice({
  currentPrice: 16.0,
  roundPoints: -1.5,
  lastPoints: 8.0,
  gamesPlayed: 6,
});
assert.ok(drop.variation < 0 && drop.newPrice < 16.0, "Negative score on expensive star must depreciate price");

// 4. Formations Integrity (every formation must total 12: 11 starters + 1 TEC)
for (const [key, def] of Object.entries(FORMATIONS)) {
  assert.equal(def.slots.length, 12, `Formation ${key} must have exactly 12 slots`);
  const sumCounts = Object.values(def.counts).reduce((a, b) => a + b, 0);
  assert.equal(sumCounts, 12, `Formation ${key} count sum must be 12`);
}

// 5. Prediction Scoring
const exact = scorePrediction({
  predictedHome: 2,
  predictedAway: 1,
  predictedWinner: "home",
  predictedTotalGoals: "over_2_5",
  actualHome: 2,
  actualAway: 1,
});
assert.equal(exact.points, 13, "Exact score (10) + right over/under line (3) = 13 pts");

const rightWinnerOnly = scorePrediction({
  predictedHome: 1,
  predictedAway: 0,
  predictedWinner: "home",
  predictedTotalGoals: "under_2_5",
  actualHome: 3,
  actualAway: 1,
});
assert.equal(rightWinnerOnly.points, 4, "Right winner alone = 4 pts");

// 6. AI Budget-Aware Lineup Optimizer
const positions = [
  ...Array(2).fill("GOL"),
  ...Array(3).fill("LAT"),
  ...Array(3).fill("ZAG"),
  ...Array(4).fill("MEI"),
  ...Array(4).fill("ATA"),
  ...Array(2).fill("TEC"),
] as AiCandidatePlayer["position"][];

const mockPool: AiCandidatePlayer[] = positions.map((position, i) => ({
  id: i + 1,
  name: `Player ${i + 1}`,
  nickname: `P${i + 1}`,
  position,
  status: "provavel",
  price: 5.5 + (i % 5) * 2.0,
  priceVariation: 0.4,
  avgPoints: 4.5 + (i % 5) * 1.3,
  lastPoints: 5.0,
  gamesPlayed: 8,
  tacticalStyle: position === "TEC" ? "ofensivo" : null,
  clubId: 1,
  clubShort: "PAL",
  clubName: "Palmeiras",
  clubColor: "#007a3d",
  photoUrl: null,
}));

const evaluated = evaluatePlayersForRound(mockPool, [], "equilibrada");
const optimal = buildOptimalAiLineup({ evaluated, formation: "4-3-3", maxBudget: 100 });
assert.equal(optimal.slots.length, 12, "AI optimizer must fill all 12 slots");
assert.ok(optimal.totalCost <= 100, `AI optimizer cost (${optimal.totalCost}) must stay within budget 100`);

// 7. External API Zod Payload Validation (Anti-manipulation guard)
const invalidPayload = externalPlayerStatSchema.safeParse({
  externalPlayerId: "123",
  goals: 99, // impossible -> rejected!
  assists: 0,
  shotsSaved: 0,
  tackles: 0,
  saves: 0,
  penaltiesSaved: 0,
  goalsConceded: 0,
  yellowCards: 0,
  redCards: 0,
  fouls: 0,
});
assert.equal(invalidPayload.success, false, "Abnormal external stat payloads must be rejected");

console.log("ALL CAPELO FC ENGINE TESTS PASSED!");
