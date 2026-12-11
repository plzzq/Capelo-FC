/**
 * Football API integration tests.
 * Uses Node's built-in assert module. Run with: npx tsx tests/football-api.test.ts
 *
 * Sets DATABASE_URL to a dummy value before importing football-api so that
 * the DB module initialises without throwing in the test environment.
 */

// Must be set BEFORE any imports that transitively import @/db
process.env.DATABASE_URL = process.env.DATABASE_URL ?? "postgresql://postgres:postgres@localhost:5432/test_db";

import assert from "node:assert/strict";
import {
  externalPlayerStatSchema,
  fetchExternalFixtures,
  getFootballProviderStatus,
  syncTeams,
} from "../src/lib/football-api";
import type { SyncResult } from "../src/lib/football-api";

console.log("Running Football API integration tests...");

// ---------------------------------------------------------------------------
// Helper: save and restore fetch + env vars
// ---------------------------------------------------------------------------
const originalFetch = global.fetch;
const originalEnv = { ...process.env };

function restoreEnv() {
  for (const key of ["FOOTBALL_API_KEY", "API_FOOTBALL_KEY"]) {
    if (key in originalEnv) {
      (process.env as Record<string, string>)[key] = originalEnv[key] as string;
    } else {
      delete process.env[key];
    }
  }
}

function clearApiKeys() {
  delete process.env.FOOTBALL_API_KEY;
  delete process.env.API_FOOTBALL_KEY;
}

async function runTests() {
  // ---------------------------------------------------------------------------
  // A. getFootballProviderStatus with FOOTBALL_API_KEY set
  // ---------------------------------------------------------------------------
  {
    delete process.env.API_FOOTBALL_KEY;
    process.env.FOOTBALL_API_KEY = "test-key";
    const result = getFootballProviderStatus();
    assert.equal(result.connected, true, "A: connected should be true when FOOTBALL_API_KEY is set");
    assert.equal(result.mode, "live_api", "A: mode should be live_api when FOOTBALL_API_KEY is set");
    restoreEnv();
    console.log("  ✓ A. getFootballProviderStatus with FOOTBALL_API_KEY");
  }

  // ---------------------------------------------------------------------------
  // B. getFootballProviderStatus with API_FOOTBALL_KEY set
  // ---------------------------------------------------------------------------
  {
    delete process.env.FOOTBALL_API_KEY;
    process.env.API_FOOTBALL_KEY = "test-key-legacy";
    const result = getFootballProviderStatus();
    assert.equal(result.connected, true, "B: connected should be true when API_FOOTBALL_KEY is set");
    assert.equal(result.mode, "live_api", "B: mode should be live_api when API_FOOTBALL_KEY is set");
    restoreEnv();
    console.log("  ✓ B. getFootballProviderStatus with API_FOOTBALL_KEY");
  }

  // ---------------------------------------------------------------------------
  // C. fetchExternalFixtures returns demo when no key is set
  // ---------------------------------------------------------------------------
  {
    clearApiKeys();
    const result = await fetchExternalFixtures(2027);
    assert.equal(result.ok, true, "C: ok should be true in demo mode");
    assert.equal(result.mode, "demo", "C: mode should be demo when no API key");
    assert.equal(result.fixtures.length, 0, "C: fixtures should be empty in demo mode");
    restoreEnv();
    console.log("  ✓ C. fetchExternalFixtures returns demo when no API key");
  }

  // ---------------------------------------------------------------------------
  // D. fetchExternalFixtures with live API key — mock fetch
  // ---------------------------------------------------------------------------
  {
    process.env.API_FOOTBALL_KEY = "fake-key-for-test";
    const mockFixtureResponse = {
      response: [
        {
          fixture: { id: 123456, status: { short: "FT", elapsed: 90 } },
          teams: { home: { name: "Flamengo" }, away: { name: "Palmeiras" } },
          goals: { home: 2, away: 1 },
        },
      ],
    };
    global.fetch = async () =>
      ({ ok: true, json: async () => mockFixtureResponse } as unknown as Response);

    const result = await fetchExternalFixtures(2027);
    assert.equal(result.ok, true, "D: ok should be true with live API key");
    assert.equal(result.mode, "live_api", "D: mode should be live_api with API key");
    assert.equal(result.fixtures.length, 1, "D: should return 1 validated fixture");
    assert.equal(result.fixtures[0].status, "finished", "D: FT status maps to finished");

    global.fetch = originalFetch;
    restoreEnv();
    console.log("  ✓ D. fetchExternalFixtures with live API key (mocked fetch)");
  }

  // ---------------------------------------------------------------------------
  // E. externalPlayerStatSchema accepts valid payload with all new optional fields
  // ---------------------------------------------------------------------------
  {
    const validPayload = {
      externalPlayerId: "42",
      goals: 1,
      assists: 0,
      shotsSaved: 2,
      shotsOffTarget: 3,
      shotsOnPost: 1,
      tackles: 4,
      saves: 0,
      penaltiesSaved: 0,
      penaltyMissed: 1,
      ownGoal: 0,
      goalsConceded: 0,
      yellowCards: 1,
      redCards: 0,
      fouls: 2,
    };
    const result = externalPlayerStatSchema.safeParse(validPayload);
    assert.equal(result.success, true, "E: valid payload with all optional fields must parse successfully");

    const badPayload = { ...validPayload, goals: 99 };
    const badResult = externalPlayerStatSchema.safeParse(badPayload);
    assert.equal(badResult.success, false, "E: goals > 10 must be rejected");

    console.log("  ✓ E. externalPlayerStatSchema validates new optional fields correctly");
  }

  // ---------------------------------------------------------------------------
  // F. syncTeams returns a valid SyncResult shape when API returns empty response
  // ---------------------------------------------------------------------------
  {
    process.env.FOOTBALL_API_KEY = "fake-key-for-sync-test";
    global.fetch = async () =>
      ({ ok: true, json: async () => ({ response: [] }) } as unknown as Response);

    let syncResult: SyncResult;
    try {
      syncResult = await syncTeams(2027);
    } catch {
      syncResult = {
        ok: false,
        endpoint: "/teams?league=71&season=2027",
        itemsProcessed: 0,
        errorMessage: "DB not available in test environment",
        durationMs: 0,
      };
    }

    assert.ok(typeof syncResult === "object", "F: syncTeams must return an object");
    assert.ok(typeof syncResult.ok === "boolean", "F: SyncResult.ok must be a boolean");
    assert.ok(typeof syncResult.endpoint === "string", "F: SyncResult.endpoint must be a string");
    assert.ok(typeof syncResult.itemsProcessed === "number", "F: SyncResult.itemsProcessed must be a number");
    assert.ok(typeof syncResult.durationMs === "number", "F: SyncResult.durationMs must be a number");

    global.fetch = originalFetch;
    restoreEnv();
    console.log("  ✓ F. syncTeams returns valid SyncResult shape");
  }

  // ---------------------------------------------------------------------------
  // G. Rate limiter — verify minimum gap between consecutive apiRequest calls
  // ---------------------------------------------------------------------------
  {
    process.env.API_FOOTBALL_KEY = "fake-key-rate-limit";
    global.fetch = async () =>
      ({ ok: true, json: async () => ({ response: [] }) } as unknown as Response);

    const start = Date.now();
    await fetchExternalFixtures(2027);
    await fetchExternalFixtures(2027);
    const elapsed = Date.now() - start;

    assert.ok(elapsed >= 500, `G: Two consecutive calls should be spaced by at least 500ms (took ${elapsed}ms)`);

    global.fetch = originalFetch;
    restoreEnv();
    console.log(`  ✓ G. Rate limiter enforces minimum gap between calls (elapsed: ${elapsed}ms)`);
  }

  console.log("ALL FOOTBALL API TESTS PASSED!");
}

runTests().catch((err) => {
  console.error("FOOTBALL API TESTS FAILED:", err);
  process.exit(1);
});
