import { z } from "zod";

/**
 * Schema validation for external football provider payloads
 * to guard against malformed data or score manipulation (Segurança e Justiça).
 */
export const externalPlayerStatSchema = z.object({
  externalPlayerId: z.string().min(1).max(64),
  goals: z.number().int().min(0).max(10),
  assists: z.number().int().min(0).max(10),
  shotsSaved: z.number().int().min(0).max(25),
  tackles: z.number().int().min(0).max(30),
  saves: z.number().int().min(0).max(30),
  penaltiesSaved: z.number().int().min(0).max(5),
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
  const hasApiFootball = Boolean(process.env.API_FOOTBALL_KEY);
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
      : "Os clubes, atletas, rodadas, placares e pontuações exibidos atualmente são DADOS DEMONSTRATIVOS claramente identificados e não representam resultados oficiais em tempo real. Configure API_FOOTBALL_KEY ou CUSTOM_FOOTBALL_API_URL para conectar um feed oficial.",
  };
}

/**
 * Prepared external sync runner. Fetches from API-Football if configured
 * and validates payloads before returning them to the backend processor.
 */
export async function fetchExternalFixtures(season = 2025): Promise<{
  ok: boolean;
  mode: "live_api" | "demo";
  message: string;
  fixtures: Array<z.infer<typeof externalFixtureSchema>>;
}> {
  const apiKey = process.env.API_FOOTBALL_KEY;
  if (!apiKey) {
    return {
      ok: true,
      mode: "demo",
      message:
        "API externa não configurada (API_FOOTBALL_KEY ausente). Mantendo dados demonstrativos.",
      fixtures: [],
    };
  }

  try {
    const res = await fetch(
      `https://v3.football.api-sports.io/fixtures?league=71&season=${season}&next=10`,
      {
        headers: {
          "x-apisports-key": apiKey,
        },
        cache: "no-store",
      }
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
