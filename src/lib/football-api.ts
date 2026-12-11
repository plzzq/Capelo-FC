import { z } from "zod";
import { db } from "@/db";
import { apiSyncLog, clubs, matches, players, playerRoundStats, rounds } from "@/db/schema";
import { calculatePlayerPoints } from "@/lib/scoring";
import { desc, eq } from "drizzle-orm";

// ---------------------------------------------------------------------------
// API key resolution — supports both env var names
// ---------------------------------------------------------------------------

export function getApiKey(): string | undefined {
  return process.env.FOOTBALL_API_KEY ?? process.env.API_FOOTBALL_KEY;
}

const API_BASE = "https://v3.football.api-sports.io";
const LEAGUE_ID = 71;
const DEFAULT_SEASON = 2027;
const FALLBACK_SEASON = 2024;

// ---------------------------------------------------------------------------
// In-process rate limiter — 100 req/min free tier (1 req per 600 ms minimum)
// ---------------------------------------------------------------------------

let lastCallAt = 0;
const MIN_GAP_MS = 600;

export async function apiRequest(url: string): Promise<Response> {
  const now = Date.now();
  const elapsed = now - lastCallAt;
  if (elapsed < MIN_GAP_MS) {
    await new Promise<void>((r) => setTimeout(r, MIN_GAP_MS - elapsed));
  }
  lastCallAt = Date.now();
  const apiKey = getApiKey();
  return fetch(url, {
    headers: apiKey ? { "x-apisports-key": apiKey } : {},
    cache: "no-store",
  });
}

// ---------------------------------------------------------------------------
// Sync log helper
// ---------------------------------------------------------------------------

async function writeSyncLog(
  endpoint: string,
  status: "pending" | "success" | "error",
  itemsProcessed: number,
  errorMessage?: string,
  durationMs?: number
): Promise<void> {
  try {
    await db.insert(apiSyncLog).values({
      endpoint,
      status,
      itemsProcessed,
      errorMessage: errorMessage ?? null,
      durationMs: durationMs ?? null,
    });
  } catch {
    // Never let logging failures bubble up
  }
}

// ---------------------------------------------------------------------------
// Zod schemas
// ---------------------------------------------------------------------------

/**
 * Schema validation for external football provider payloads
 * to guard against malformed data or score manipulation (Segurança e Justiça).
 */
export const externalPlayerStatSchema = z.object({
  externalPlayerId: z.string().min(1).max(64),
  goals: z.number().int().min(0).max(10),
  assists: z.number().int().min(0).max(10),
  shotsSaved: z.number().int().min(0).max(25),
  shotsOffTarget: z.number().int().min(0).max(20).optional(),
  shotsOnPost: z.number().int().min(0).max(5).optional(),
  tackles: z.number().int().min(0).max(30),
  saves: z.number().int().min(0).max(30),
  penaltiesSaved: z.number().int().min(0).max(5),
  penaltyMissed: z.number().int().min(0).max(2).optional(),
  ownGoal: z.number().int().min(0).max(3).optional(),
  goalsConceded: z.number().int().min(0).max(15),
  yellowCards: z.number().int().min(0).max(2),
  redCards: z.number().int().min(0).max(1),
  fouls: z.number().int().min(0).max(20),
});

export type ExternalPlayerStat = z.infer<typeof externalPlayerStatSchema>;

export const externalFixtureSchema = z.object({
  externalMatchId: z.string().min(1),
  homeTeamCode: z.string().min(2).max(5),
  awayTeamCode: z.string().min(2).max(5),
  homeScore: z.number().int().min(0).max(20),
  awayScore: z.number().int().min(0).max(20),
  status: z.enum(["scheduled", "live", "finished"]),
  minute: z.number().int().min(0).max(130),
});

// ---------------------------------------------------------------------------
// Public types
// ---------------------------------------------------------------------------

export type SyncResult = {
  ok: boolean;
  endpoint: string;
  itemsProcessed: number;
  errorMessage?: string;
  durationMs: number;
};

export type FixtureStatus =
  | "NS"
  | "1H"
  | "HT"
  | "2H"
  | "FT"
  | "AET"
  | "PEN"
  | "PST"
  | "CANC";

export type FixtureEvent = {
  type: string;
  detail: string;
  minute: number;
  playerId: number | null;
  playerName: string | null;
  teamId: number;
};

export type LiveFixture = {
  externalId: number;
  homeTeamExternalId: number;
  awayTeamExternalId: number;
  homeScore: number;
  awayScore: number;
  status: FixtureStatus;
  minute: number;
};

// ---------------------------------------------------------------------------
// Provider status
// ---------------------------------------------------------------------------

export interface FootballProviderStatus {
  connected: boolean;
  mode: "live_api" | "demo";
  providerName: string;
  leagueTarget: string;
  supabaseConfigured: boolean;
  aiEnhancementConfigured: boolean;
  checkedAt: string;
  notice: string;
}

export function getFootballProviderStatus(): FootballProviderStatus {
  const hasApiFootball = Boolean(getApiKey());
  const hasCustomApi = Boolean(process.env.CUSTOM_FOOTBALL_API_URL);
  const connected = hasApiFootball || hasCustomApi;

  return {
    connected,
    mode: connected ? "live_api" : "demo",
    providerName: hasApiFootball
      ? "API-Football v3 (Brasileirão Série A - Liga 71)"
      : hasCustomApi
      ? "Endpoint Personalizado de Estatísticas"
      : "Nenhum provedor externo conectado (Modo Demonstração)",
    leagueTarget: "Campeonato Brasileiro Série A",
    supabaseConfigured: Boolean(
      process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
    ),
    aiEnhancementConfigured: Boolean(process.env.OPENAI_API_KEY),
    checkedAt: new Date().toISOString(),
    notice: connected
      ? "Sincronização externa pronta e protegida por validação Zod."
      : "Os clubes, atletas, rodadas, placares e pontuações exibidos atualmente são DADOS DEMONSTRATIVOS claramente identificados e não representam resultados oficiais em tempo real. Configure FOOTBALL_API_KEY ou API_FOOTBALL_KEY para conectar um feed oficial.",
  };
}

// ---------------------------------------------------------------------------
// fetchExternalFixtures — legacy entry point (kept for backward compatibility)
// ---------------------------------------------------------------------------

export async function fetchExternalFixtures(season = 2025): Promise<{
  ok: boolean;
  mode: "live_api" | "demo";
  message: string;
  fixtures: Array<z.infer<typeof externalFixtureSchema>>;
}> {
  const apiKey = getApiKey();
  if (!apiKey) {
    return {
      ok: true,
      mode: "demo",
      message:
        "API externa não configurada (FOOTBALL_API_KEY / API_FOOTBALL_KEY ausente). Mantendo dados demonstrativos.",
      fixtures: [],
    };
  }

  try {
    const res = await apiRequest(
      `${API_BASE}/fixtures?league=${LEAGUE_ID}&season=${season}&next=10`
    );

    if (!res.ok) {
      return {
        ok: false,
        mode: "live_api",
        message: `Erro HTTP ${res.status} ao consultar API-Football.`,
        fixtures: [],
      };
    }

    const json = (await res.json()) as {
      response?: Array<{
        fixture: { id: number; status: { short: string; elapsed: number | null } };
        teams: { home: { name: string }; away: { name: string } };
        goals: { home: number | null; away: number | null };
      }>;
    };

    const validated: Array<z.infer<typeof externalFixtureSchema>> = [];
    for (const item of json.response ?? []) {
      const short = item.fixture.status.short;
      const mappedStatus =
        short === "FT" || short === "AET" || short === "PEN"
          ? "finished"
          : short === "1H" || short === "2H" || short === "HT"
          ? "live"
          : "scheduled";
      const parsed = externalFixtureSchema.safeParse({
        externalMatchId: String(item.fixture.id),
        homeTeamCode: item.teams.home.name.slice(0, 3).toUpperCase(),
        awayTeamCode: item.teams.away.name.slice(0, 3).toUpperCase(),
        homeScore: item.goals.home ?? 0,
        awayScore: item.goals.away ?? 0,
        status: mappedStatus,
        minute: item.fixture.status.elapsed ?? 0,
      });
      if (parsed.success) {
        validated.push(parsed.data);
      }
    }

    return {
      ok: true,
      mode: "live_api",
      message: `${validated.length} partidas validadas com sucesso via API-Football.`,
      fixtures: validated,
    };
  } catch {
    return {
      ok: false,
      mode: "live_api",
      message: "Falha de rede ao consultar provedor externo de futebol.",
      fixtures: [],
    };
  }
}

// ---------------------------------------------------------------------------
// Helper: map API-Football position to internal position code
// ---------------------------------------------------------------------------

function mapPosition(apiPos: string | undefined): string {
  if (!apiPos) return "MEI";
  const p = apiPos.toLowerCase();
  if (p === "goalkeeper") return "GOL";
  if (p === "defender") return "ZAG";
  if (p === "midfielder") return "MEI";
  if (p === "attacker") return "ATA";
  return "MEI";
}

// ---------------------------------------------------------------------------
// syncTeams
// ---------------------------------------------------------------------------

export async function syncTeams(season: number = DEFAULT_SEASON): Promise<SyncResult> {
  const start = Date.now();
  const endpoint = `/teams?league=${LEAGUE_ID}&season=${season}`;
  const apiKey = getApiKey();

  if (!apiKey) {
    const result: SyncResult = {
      ok: false,
      endpoint,
      itemsProcessed: 0,
      errorMessage: "API key não configurada",
      durationMs: Date.now() - start,
    };
    await writeSyncLog(endpoint, "error", 0, result.errorMessage, result.durationMs);
    return result;
  }

  try {
    let res = await apiRequest(`${API_BASE}${endpoint}`);
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    type ApiTeamResponse = {
      response?: Array<{
        team: { id: number; name: string; code: string | null; logo: string | null };
        venue: { name: string | null; city: string | null };
      }>;
    };
    let json = (await res.json()) as ApiTeamResponse;

    // Fallback to 2024 if no results
    if ((json.response?.length ?? 0) === 0 && season === DEFAULT_SEASON) {
      const fallbackEndpoint = `/teams?league=${LEAGUE_ID}&season=${FALLBACK_SEASON}`;
      await writeSyncLog(
        endpoint,
        "error",
        0,
        `Season ${season} returned 0 results; retrying with ${FALLBACK_SEASON}`,
        Date.now() - start
      );
      res = await apiRequest(`${API_BASE}${fallbackEndpoint}`);
      json = (await res.json()) as ApiTeamResponse;
    }

    let count = 0;
    for (const item of json.response ?? []) {
      const shortName = (item.team.code ?? item.team.name.slice(0, 3)).toUpperCase().slice(0, 5);
      await db
        .insert(clubs)
        .values({
          name: item.team.name,
          shortName,
          city: item.venue.city ?? "Brasil",
          stadium: item.venue.name ?? "Arena Nacional",
          externalId: String(item.team.id),
          isDemo: false,
          logoUrl: item.team.logo ?? null,
        })
        .onConflictDoUpdate({
          target: clubs.externalId,
          set: {
            name: item.team.name,
            shortName,
            city: item.venue.city ?? "Brasil",
            stadium: item.venue.name ?? "Arena Nacional",
            isDemo: false,
            logoUrl: item.team.logo ?? null,
          },
        })
        .catch(() => {
          // Conflict on name/shortName — skip gracefully
        });
      count++;
    }

    const result: SyncResult = {
      ok: true,
      endpoint,
      itemsProcessed: count,
      durationMs: Date.now() - start,
    };
    await writeSyncLog(endpoint, "success", count, undefined, result.durationMs);
    return result;
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    const result: SyncResult = {
      ok: false,
      endpoint,
      itemsProcessed: 0,
      errorMessage: msg,
      durationMs: Date.now() - start,
    };
    await writeSyncLog(endpoint, "error", 0, msg, result.durationMs);
    return result;
  }
}

// ---------------------------------------------------------------------------
// syncSquads
// ---------------------------------------------------------------------------

export async function syncSquads(_season: number = DEFAULT_SEASON): Promise<SyncResult> {
  const start = Date.now();
  const endpoint = `/players/squads`;
  const apiKey = getApiKey();

  if (!apiKey) {
    const result: SyncResult = {
      ok: false,
      endpoint,
      itemsProcessed: 0,
      errorMessage: "API key não configurada",
      durationMs: Date.now() - start,
    };
    await writeSyncLog(endpoint, "error", 0, result.errorMessage, result.durationMs);
    return result;
  }

  try {
    const allClubs = await db
      .select({ id: clubs.id, externalId: clubs.externalId })
      .from(clubs)
      .where(eq(clubs.isDemo, false));

    let totalCount = 0;
    for (const club of allClubs) {
      if (!club.externalId) continue;
      const url = `${API_BASE}/players/squads?team=${club.externalId}`;
      const res = await apiRequest(url);
      if (!res.ok) continue;
      type ApiSquadResponse = {
        response?: Array<{
          players: Array<{
            id: number;
            name: string;
            firstname: string;
            lastname: string;
            photo: string | null;
            position: string | null;
          }>;
        }>;
      };
      const json = (await res.json()) as ApiSquadResponse;
      for (const squad of json.response ?? []) {
        for (const p of squad.players) {
          const name = p.name ?? `${p.firstname} ${p.lastname}`.trim();
          const position = mapPosition(p.position ?? undefined);
          await db
            .insert(players)
            .values({
              clubId: club.id,
              name,
              nickname: name.split(" ").pop() ?? name,
              position,
              photoUrl: p.photo ?? null,
              externalId: String(p.id),
              isDemo: false,
            })
            .onConflictDoUpdate({
              target: players.externalId,
              set: {
                name,
                nickname: name.split(" ").pop() ?? name,
                position,
                photoUrl: p.photo ?? null,
                clubId: club.id,
                isDemo: false,
              },
            })
            .catch(() => {});
          totalCount++;
        }
      }
    }

    const result: SyncResult = {
      ok: true,
      endpoint,
      itemsProcessed: totalCount,
      durationMs: Date.now() - start,
    };
    await writeSyncLog(endpoint, "success", totalCount, undefined, result.durationMs);
    return result;
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    const result: SyncResult = {
      ok: false,
      endpoint,
      itemsProcessed: 0,
      errorMessage: msg,
      durationMs: Date.now() - start,
    };
    await writeSyncLog(endpoint, "error", 0, msg, result.durationMs);
    return result;
  }
}

// ---------------------------------------------------------------------------
// syncFixtures
// ---------------------------------------------------------------------------

export async function syncFixtures(
  season: number = DEFAULT_SEASON,
  leagueId: number = LEAGUE_ID
): Promise<SyncResult> {
  const start = Date.now();
  const endpoint = `/fixtures?league=${leagueId}&season=${season}`;
  const apiKey = getApiKey();

  if (!apiKey) {
    const result: SyncResult = {
      ok: false,
      endpoint,
      itemsProcessed: 0,
      errorMessage: "API key não configurada",
      durationMs: Date.now() - start,
    };
    await writeSyncLog(endpoint, "error", 0, result.errorMessage, result.durationMs);
    return result;
  }

  try {
    let res = await apiRequest(`${API_BASE}${endpoint}`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);

    type ApiFixtureResponse = {
      response?: Array<{
        fixture: {
          id: number;
          date: string | null;
          venue: { name: string | null };
          status: { short: string; elapsed: number | null };
        };
        league: { round: string };
        teams: {
          home: { id: number; name: string };
          away: { id: number; name: string };
        };
        goals: { home: number | null; away: number | null };
      }>;
    };
    let json = (await res.json()) as ApiFixtureResponse;

    // Fallback if no results
    if ((json.response?.length ?? 0) === 0 && season === DEFAULT_SEASON) {
      const fallbackEndpoint = `/fixtures?league=${leagueId}&season=${FALLBACK_SEASON}`;
      await writeSyncLog(
        endpoint,
        "error",
        0,
        `Season ${season} returned 0 results; retrying with ${FALLBACK_SEASON}`,
        Date.now() - start
      );
      res = await apiRequest(`${API_BASE}${fallbackEndpoint}`);
      json = (await res.json()) as ApiFixtureResponse;
    }

    // Load club map by externalId
    const allClubs = await db
      .select({ id: clubs.id, externalId: clubs.externalId })
      .from(clubs);
    const clubByExtId = new Map(allClubs.map((c) => [c.externalId, c.id]));

    // Load rounds map by number
    const allRounds = await db.select({ id: rounds.id, number: rounds.number }).from(rounds);
    const roundByNumber = new Map(allRounds.map((r) => [r.number, r.id]));

    let count = 0;
    for (const item of json.response ?? []) {
      const roundMatch = item.league.round.match(/(\d+)$/);
      const roundNumber = roundMatch ? Number(roundMatch[1]) : null;
      if (!roundNumber) continue;
      let roundId = roundByNumber.get(roundNumber);
      if (!roundId) {
        const closeDate = item.fixture.date ? new Date(item.fixture.date) : new Date();
        const [created] = await db
          .insert(rounds)
          .values({
            number: roundNumber,
            name: `Rodada ${roundNumber}`,
            monthLabel: closeDate.toLocaleString("pt-BR", { month: "long" }),
            status: "open",
            marketClosesAt: closeDate,
            autoCloseEnabled: true,
            isDemo: false,
          })
          .returning({ id: rounds.id });
        roundId = created.id;
        roundByNumber.set(roundNumber, roundId);
      }

      const homeClubId = clubByExtId.get(String(item.teams.home.id));
      const awayClubId = clubByExtId.get(String(item.teams.away.id));
      if (!homeClubId || !awayClubId) continue;

      const short = item.fixture.status.short;
      const mappedStatus =
        short === "FT" || short === "AET" || short === "PEN"
          ? "finished"
          : short === "1H" || short === "2H" || short === "HT"
          ? "live"
          : "scheduled";

      await db
        .insert(matches)
        .values({
          roundId,
          homeClubId,
          awayClubId,
          homeScore: item.goals.home ?? 0,
          awayScore: item.goals.away ?? 0,
          kickoffAt: item.fixture.date ? new Date(item.fixture.date) : new Date(),
          stadium: item.fixture.venue.name ?? "Arena Nacional",
          status: mappedStatus,
          minute: item.fixture.status.elapsed ?? 0,
          externalId: String(item.fixture.id),
          isDemo: false,
        })
        .onConflictDoUpdate({
          target: matches.externalId,
          set: {
            homeScore: item.goals.home ?? 0,
            awayScore: item.goals.away ?? 0,
            status: mappedStatus,
            minute: item.fixture.status.elapsed ?? 0,
          },
        })
        .catch(() => {});
      count++;
    }

    const result: SyncResult = {
      ok: true,
      endpoint,
      itemsProcessed: count,
      durationMs: Date.now() - start,
    };
    await writeSyncLog(endpoint, "success", count, undefined, result.durationMs);
    return result;
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    const result: SyncResult = {
      ok: false,
      endpoint,
      itemsProcessed: 0,
      errorMessage: msg,
      durationMs: Date.now() - start,
    };
    await writeSyncLog(endpoint, "error", 0, msg, result.durationMs);
    return result;
  }
}

// ---------------------------------------------------------------------------
// syncFixtureStats
// ---------------------------------------------------------------------------

export async function syncFixtureStats(fixtureId: string | number): Promise<SyncResult> {
  const start = Date.now();
  const endpoint = `/fixtures/players?fixture=${fixtureId}`;
  const apiKey = getApiKey();

  if (!apiKey) {
    const result: SyncResult = {
      ok: false,
      endpoint,
      itemsProcessed: 0,
      errorMessage: "API key não configurada",
      durationMs: Date.now() - start,
    };
    await writeSyncLog(endpoint, "error", 0, result.errorMessage, result.durationMs);
    return result;
  }

  try {
    const matchRows = await db
      .select({ id: matches.id, roundId: matches.roundId, status: matches.status })
      .from(matches)
      .where(eq(matches.externalId, String(fixtureId)))
      .limit(1);

    const match = matchRows[0];
    if (!match) {
      const result: SyncResult = {
        ok: false,
        endpoint,
        itemsProcessed: 0,
        errorMessage: `Match with externalId ${fixtureId} not found in DB`,
        durationMs: Date.now() - start,
      };
      await writeSyncLog(endpoint, "error", 0, result.errorMessage, result.durationMs);
      return result;
    }

    const isLive = match.status === "live";

    const res = await apiRequest(`${API_BASE}${endpoint}`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);

    type ApiPlayerStatsResponse = {
      response?: Array<{
        players: Array<{
          player: { id: number };
          statistics: Array<{
            games: { position: string | null; minutes: number | null };
            goals: { total: number | null; conceded: number | null; owngoals: number | null };
            passes: { key: number | null };
            shots: { total: number | null; on: number | null };
            tackles: { total: number | null };
            fouls: { committed: number | null };
            cards: { yellow: number | null; red: number | null };
            penalty: { missed: number | null; saved: number | null; scored: number | null };
            saves: null | { saves: number | null };
          }>;
        }>;
      }>;
    };
    const json = (await res.json()) as ApiPlayerStatsResponse;

    const allPlayers = await db
      .select({ id: players.id, externalId: players.externalId, position: players.position })
      .from(players);
    const playerByExtId = new Map(allPlayers.map((p) => [p.externalId, p]));

    let count = 0;
    for (const team of json.response ?? []) {
      for (const pData of team.players) {
        const extId = String(pData.player.id);
        const dbPlayer = playerByExtId.get(extId);
        if (!dbPlayer) continue;

        const stat = pData.statistics[0];
        if (!stat) continue;

        const rawStat = {
          externalPlayerId: extId,
          goals: stat.goals.total ?? 0,
          assists: stat.passes.key ?? 0,
          shotsSaved: stat.shots.on ?? 0,
          shotsOffTarget: Math.max(0, (stat.shots.total ?? 0) - (stat.shots.on ?? 0)),
          tackles: stat.tackles.total ?? 0,
          saves: (stat.saves as { saves?: number | null } | null)?.saves ?? 0,
          penaltiesSaved: stat.penalty.saved ?? 0,
          penaltyMissed: stat.penalty.missed ?? 0,
          ownGoal: stat.goals.owngoals ?? 0,
          goalsConceded: stat.goals.conceded ?? 0,
          yellowCards: stat.cards.yellow ?? 0,
          redCards: stat.cards.red ?? 0,
          fouls: stat.fouls.committed ?? 0,
        };

        const validated = externalPlayerStatSchema.safeParse(rawStat);
        if (!validated.success) continue;

        const { externalPlayerId: _, ...statFields } = validated.data;
        const calculatedPoints = calculatePlayerPoints(dbPlayer.position, {
          ...statFields,
          adminAdjustment: 0,
        });

        await db
          .insert(playerRoundStats)
          .values({
            playerId: dbPlayer.id,
            roundId: match.roundId,
            matchId: match.id,
            ...statFields,
            calculatedPoints,
            isProvisional: isLive,
            scoredAt: new Date(),
            updatedAt: new Date(),
          })
          .onConflictDoUpdate({
            target: [playerRoundStats.playerId, playerRoundStats.roundId],
            set: {
              ...statFields,
              calculatedPoints,
              isProvisional: isLive,
              scoredAt: new Date(),
              updatedAt: new Date(),
            },
          });
        count++;
      }
    }

    const result: SyncResult = {
      ok: true,
      endpoint,
      itemsProcessed: count,
      durationMs: Date.now() - start,
    };
    await writeSyncLog(endpoint, "success", count, undefined, result.durationMs);
    return result;
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    const result: SyncResult = {
      ok: false,
      endpoint,
      itemsProcessed: 0,
      errorMessage: msg,
      durationMs: Date.now() - start,
    };
    await writeSyncLog(endpoint, "error", 0, msg, result.durationMs);
    return result;
  }
}

// ---------------------------------------------------------------------------
// syncStandings
// ---------------------------------------------------------------------------

export async function syncStandings(
  season: number = DEFAULT_SEASON,
  leagueId: number = LEAGUE_ID
): Promise<SyncResult> {
  const start = Date.now();
  const endpoint = `/standings?league=${leagueId}&season=${season}`;
  const apiKey = getApiKey();

  if (!apiKey) {
    const result: SyncResult = {
      ok: false,
      endpoint,
      itemsProcessed: 0,
      errorMessage: "API key não configurada",
      durationMs: Date.now() - start,
    };
    await writeSyncLog(endpoint, "error", 0, result.errorMessage, result.durationMs);
    return result;
  }

  try {
    const res = await apiRequest(`${API_BASE}${endpoint}`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);

    type ApiStandingsResponse = {
      response?: Array<{
        league: {
          standings: Array<
            Array<{
              team: { id: number };
              all: {
                win: number;
                draw: number;
                lose: number;
                goals: { for: number; against: number };
              };
            }>
          >;
        };
      }>;
    };
    const json = (await res.json()) as ApiStandingsResponse;

    let count = 0;
    for (const leagueEntry of json.response ?? []) {
      for (const group of leagueEntry.league.standings) {
        for (const entry of group) {
          await db
            .update(clubs)
            .set({
              wins: entry.all.win,
              draws: entry.all.draw,
              losses: entry.all.lose,
              goalsFor: entry.all.goals.for,
              goalsAgainst: entry.all.goals.against,
            })
            .where(eq(clubs.externalId, String(entry.team.id)));
          count++;
        }
      }
    }

    const result: SyncResult = {
      ok: true,
      endpoint,
      itemsProcessed: count,
      durationMs: Date.now() - start,
    };
    await writeSyncLog(endpoint, "success", count, undefined, result.durationMs);
    return result;
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    const result: SyncResult = {
      ok: false,
      endpoint,
      itemsProcessed: 0,
      errorMessage: msg,
      durationMs: Date.now() - start,
    };
    await writeSyncLog(endpoint, "error", 0, msg, result.durationMs);
    return result;
  }
}

// ---------------------------------------------------------------------------
// getFixtureEvents
// ---------------------------------------------------------------------------

export async function getFixtureEvents(fixtureId: string | number): Promise<FixtureEvent[]> {
  const apiKey = getApiKey();
  if (!apiKey) return [];

  try {
    const res = await apiRequest(`${API_BASE}/fixtures/events?fixture=${fixtureId}`);
    if (!res.ok) return [];

    type ApiEventsResponse = {
      response?: Array<{
        type: string;
        detail: string;
        time: { elapsed: number };
        player: { id: number | null; name: string | null };
        team: { id: number };
      }>;
    };
    const json = (await res.json()) as ApiEventsResponse;
    return (json.response ?? []).map((e) => ({
      type: e.type,
      detail: e.detail,
      minute: e.time.elapsed,
      playerId: e.player.id,
      playerName: e.player.name,
      teamId: e.team.id,
    }));
  } catch {
    return [];
  }
}

// ---------------------------------------------------------------------------
// getLiveFixtures
// ---------------------------------------------------------------------------

export async function getLiveFixtures(leagueId: number = LEAGUE_ID): Promise<LiveFixture[]> {
  const apiKey = getApiKey();
  if (!apiKey) return [];

  try {
    const res = await apiRequest(`${API_BASE}/fixtures?league=${leagueId}&live=all`);
    if (!res.ok) return [];

    type ApiLiveResponse = {
      response?: Array<{
        fixture: { id: number; status: { short: string; elapsed: number | null } };
        teams: { home: { id: number }; away: { id: number } };
        goals: { home: number | null; away: number | null };
      }>;
    };
    const json = (await res.json()) as ApiLiveResponse;
    return (json.response ?? []).map((item) => ({
      externalId: item.fixture.id,
      homeTeamExternalId: item.teams.home.id,
      awayTeamExternalId: item.teams.away.id,
      homeScore: item.goals.home ?? 0,
      awayScore: item.goals.away ?? 0,
      status: item.fixture.status.short as FixtureStatus,
      minute: item.fixture.status.elapsed ?? 0,
    }));
  } catch {
    return [];
  }
}

// ---------------------------------------------------------------------------
// fetchSyncLogs
// ---------------------------------------------------------------------------

export async function fetchSyncLogs(limit = 50): Promise<typeof apiSyncLog.$inferSelect[]> {
  try {
    return await db
      .select()
      .from(apiSyncLog)
      .orderBy(desc(apiSyncLog.createdAt))
      .limit(Math.min(limit, 200));
  } catch {
    return [];
  }
}
