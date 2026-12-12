import bcrypt from "bcryptjs";
import { db } from "@/db";
import {
  users,
  clubs,
  players,
  playerPriceHistory,
  rounds,
  matches,
  playerRoundStats,
  lineups,
  lineupPlayers,
  leagues,
  leagueMembers,
  leagueChampions,
  x1Challenges,
  cards,
  userCards,
  predictions,
  missions,
  userMissions,
  socialPosts,
  socialComments,
  socialLikes,
  userFollows,
  friendGroups,
  friendGroupMembers,
  tournaments,
  tournamentParticipants,
  tournamentFixtures,
  auditLogs,
  securityAlerts,
  type CrestConfig,
  type JerseyConfig,
  type LineupSnapshotPlayer,
} from "@/db/schema";
import { eq, sql } from "drizzle-orm";
import { calculateLineupTotal, calculatePlayerPoints, round2 } from "./scoring";
import { getPositionAvatar } from "./utils";
import { CLUBS_DATA, PLAYERS_DATA } from "./rosters";

const CARDS_DATA = [
  { title: "Neymar Jr", subtitle: "Retorno Triunfal 2025", position: "MEI", clubLabel: "SAN", rarity: "lendaria", isHistoric: false, ratingDisplay: 96, accentColor: "#18181b", lore: "Magia pura, drible desconcertante e lideranÃ§a tÃ©cnica na Vila Belmiro.", img: "/images/players/neymar.jpg" },
  { title: "Gabriel Barbosa", subtitle: "Predador da Vila 2025", position: "ATA", clubLabel: "SAN", rarity: "epica", isHistoric: false, ratingDisplay: 91, accentColor: "#18181b", lore: "Poder de decisÃ£o nos grandes clÃ¡ssicos e frieza cirÃºrgica de canhota.", img: "/images/players/gabriel-barbosa.jpg" },
  { title: "Vitor Roque", subtitle: "Tigre Alviverde 2025", position: "ATA", clubLabel: "PAL", rarity: "epica", isHistoric: false, ratingDisplay: 92, accentColor: "#007a3d", lore: "Arranque explosivo, potÃªncia fÃ­sica e presenÃ§a dominante na grande Ã¡rea.", img: "/images/players/vitor-roque.jpg" },
  { title: "Pedro", subtitle: "Artilheiro Letal 2025", position: "ATA", clubLabel: "FLA", rarity: "epica", isHistoric: false, ratingDisplay: 92, accentColor: "#dc2626", lore: "ReferÃªncia tÃ©cnica e faro de gol implacÃ¡vel dentro da Ã¡rea.", img: "/images/players/pedro.jpg" },
  { title: "Arrascaeta", subtitle: "Maestria Rubro-Negra 2025", position: "MEI", clubLabel: "FLA", rarity: "epica", isHistoric: false, ratingDisplay: 91, accentColor: "#ef4444", lore: "VisÃ£o de jogo perifÃ©rica e passes decisivos em grandes finais.", img: "/images/players/arrascaeta.jpg" },
  { title: "Hulk", subtitle: "Super-HerÃ³i Tricolor 2025", position: "ATA", clubLabel: "FLU", rarity: "epica", isHistoric: false, ratingDisplay: 91, accentColor: "#059669", lore: "PotÃªncia fÃ­sica absurda e canhotadas indefensÃ¡veis no Ã¢ngulo.", img: "/images/players/hulk.jpg" },
  { title: "Memphis Depay", subtitle: "Estrela Internacional 2025", position: "ATA", clubLabel: "COR", rarity: "epica", isHistoric: false, ratingDisplay: 92, accentColor: "#38bdf8", lore: "Estilo mundial, finalizaÃ§Ãµes de mÃ©dia distÃ¢ncia e presenÃ§a imponente.", img: "/images/players/memphis-depay.jpg" },
  { title: "Thiago Silva", subtitle: "Monstro das Laranjeiras 2025", position: "ZAG", clubLabel: "FLU", rarity: "rara", isHistoric: false, ratingDisplay: 88, accentColor: "#10b981", lore: "Leitura de jogo soberana, tempo de bola perfeito e lideranÃ§a nata.", img: "/images/players/thiago-silva.jpg" },
  { title: "Hakim Ziyech", subtitle: "Mago de General Severiano 2025", position: "MEI", clubLabel: "BOT", rarity: "epica", isHistoric: false, ratingDisplay: 90, accentColor: "#38bdf8", lore: "Batida na bola com efeito cirÃºrgico e lanÃ§amentos precisos.", img: "/images/players/ziyech.jpg" },
  { title: "Felipe Anderson", subtitle: "DÃ­namo Alviverde 2025", position: "MEI", clubLabel: "PAL", rarity: "rara", isHistoric: false, ratingDisplay: 88, accentColor: "#007a3d", lore: "VisÃ£o tÃ¡tica moderna, versatilidade e dinÃ¢mica de alto nÃ­vel europeu.", img: "/images/players/felipe-anderson.jpg" },
  { title: "Rodrigo Garro", subtitle: "Camisa 8 Criador 2025", position: "MEI", clubLabel: "COR", rarity: "rara", isHistoric: false, ratingDisplay: 88, accentColor: "#38bdf8", lore: "Especialista em bolas paradas e visÃ£o de jogo aguÃ§ada.", img: "/images/players/rodrigo-garro.jpg" },
  { title: "Bernard", subtitle: "Alegria nas Pernas 2025", position: "MEI", clubLabel: "CAM", rarity: "rara", isHistoric: false, ratingDisplay: 86, accentColor: "#fbbf24", lore: "Velocidade vertiginosa e infiltraÃ§Ãµes que desmontam qualquer marcaÃ§Ã£o.", img: "/images/players/bernard.jpg" },
  // 4 Special Historic Legends (Purely Cosmetic Collector Pieces)
  { title: "Lenda #10 de 1981", subtitle: "Ãcone HistÃ³rico â€¢ ColeÃ§Ã£o Ouro", position: "MEI", clubLabel: "LEN", rarity: "lendaria", isHistoric: true, ratingDisplay: 98, accentColor: "#fbbf24", lore: "Carta comemorativa cosmÃ©tica em homenagem aos grandes camisas 10 clÃ¡ssicos da dÃ©cada de 80.", img: "/images/card-legend.png" },
  { title: "Artilheiro de 1994", subtitle: "Ãcone HistÃ³rico â€¢ ColeÃ§Ã£o Ouro", position: "ATA", clubLabel: "LEN", rarity: "lendaria", isHistoric: true, ratingDisplay: 97, accentColor: "#f59e0b", lore: "PeÃ§a colecionÃ¡vel inspirada na frieza lendÃ¡ria dos baixinhos goleadores dos anos 90.", img: "/images/card-legend.png" },
  { title: "Muralha de 1999", subtitle: "Ãcone HistÃ³rico â€¢ ColeÃ§Ã£o Ouro", position: "GOL", clubLabel: "LEN", rarity: "lendaria", isHistoric: true, ratingDisplay: 96, accentColor: "#eab308", lore: "Tributo cosmÃ©tico Ã s noites Ã©picas de pÃªnaltis defendidos no futebol brasileiro.", img: "/images/avatar-gk.png" },
  { title: "Maestro de 2005", subtitle: "Ãcone HistÃ³rico â€¢ ColeÃ§Ã£o Ouro", position: "MEI", clubLabel: "LEN", rarity: "lendaria", isHistoric: true, ratingDisplay: 96, accentColor: "#d97706", lore: "Homenagem exclusiva Ã  elegÃ¢ncia dos meias armadores que encantaram estÃ¡dios lotados.", img: "/images/card-legend.png" },
];

const MISSIONS_DATA = [
  { code: "SAVE_LINEUP", title: "Pronto pro Apito", description: "Salve sua escalaÃ§Ã£o completa na rodada aberta.", type: "daily", targetCount: 1, rewardXp: 120, rewardCoins: 2.0, badgeIcon: "shield", unlockTitle: "Estrategista Ativo", unlockFrame: null },
  { code: "PLACE_PREDICTION", title: "OrÃ¡culo da Rodada", description: "Envie pelo menos 3 palpites na aba Modo Palpites.", type: "daily", targetCount: 3, rewardXp: 150, rewardCoins: 2.5, badgeIcon: "target", unlockTitle: "Mestre dos Palpites", unlockFrame: "cyan" },
  { code: "SHARE_POST", title: "Voz da Arquibancada", description: "Publique ou compartilhe sua escalaÃ§Ã£o na Rede Social.", type: "daily", targetCount: 1, rewardXp: 100, rewardCoins: 1.5, badgeIcon: "message", unlockTitle: null, unlockFrame: null },
  { code: "JOIN_LEAGUE", title: "EspÃ­rito de Liga", description: "Entre ou crie uma liga para disputar o ranking.", type: "weekly", targetCount: 1, rewardXp: 180, rewardCoins: 3.0, badgeIcon: "trophy", unlockTitle: "CapitÃ£o de Liga", unlockFrame: null },
  { code: "CREATE_X1", title: "Desafio Aceito", description: "Envie ou aceite um duelo no Modo X1.", type: "weekly", targetCount: 1, rewardXp: 200, rewardCoins: 3.5, badgeIcon: "swords", unlockTitle: "Gladiador X1", unlockFrame: "flame" },
  { code: "OPEN_PACK", title: "Colecionador Pro", description: "Abra um pacote cosmÃ©tico no Ãlbum de Cartas.", type: "weekly", targetCount: 1, rewardXp: 140, rewardCoins: 1.0, badgeIcon: "sparkles", unlockTitle: "Curador de RelÃ­quias", unlockFrame: "violet" },
  { code: "USE_AI", title: "Olheiro Digital", description: "Consulte o Assistente de IA para otimizar seu elenco.", type: "special", targetCount: 1, rewardXp: 160, rewardCoins: 2.0, badgeIcon: "brain", unlockTitle: "Analista de Dados", unlockFrame: null },
  { code: "CUSTOMIZE_CLUB", title: "Identidade PrÃ³pria", description: "Personalize o escudo ou uniforme do seu clube no Perfil.", type: "special", targetCount: 1, rewardXp: 220, rewardCoins: 4.0, badgeIcon: "palette", unlockTitle: "Presidente LendÃ¡rio", unlockFrame: "gold" },
];

export async function seedDatabase(forceLog = true): Promise<{ seeded: boolean; message: string }> {
  const existingClubs = await db.select({ count: sql<number>`count(*)::int` }).from(clubs);
  if ((existingClubs[0]?.count ?? 0) > 0) {
    if (forceLog) console.log("[seed] Database already seeded. Skipping.");
    return { seeded: false, message: "Banco de dados jÃ¡ inicializado." };
  }

  if (forceLog) console.log("[seed] Initializing Capelo FC demonstration dataset...");

  // 1. Insert Clubs
  const insertedClubs = await db.insert(clubs).values(CLUBS_DATA.map((c) => ({ ...c, isDemo: true }))).returning();
  const clubByShort = new Map(insertedClubs.map((c) => [c.shortName, c]));

  // 2. Insert Players & Coaches
  const insertedPlayers = await db
    .insert(players)
    .values(
      PLAYERS_DATA.map((p, idx) => {
        const club = clubByShort.get(p.club)!;
        const gamesPlayed = p.status === "lesionado" ? 7 : 10 + (idx % 2);
        const totalPoints = round2(p.avg * gamesPlayed);
        const previousPrice = round2(Math.max(1.5, p.price - p.var));
        return {
          clubId: club.id,
          name: p.name,
          nickname: p.nickname,
          position: p.position,
          status: p.status ?? "provavel",
          photoUrl: p.photoUrl || getPositionAvatar(p.position),
          shirtNumber: p.shirt,
          price: p.price,
          previousPrice,
          priceVariation: p.var,
          avgPoints: p.avg,
          lastPoints: p.last,
          totalPoints,
          gamesPlayed,
          tacticalStyle: p.tacticalStyle ?? null,
          coachBonusDesc: p.bonusDesc ?? null,
          coachBonusCap: 2.0,
          statsSummary: {
            goals: p.position === "ATA" ? Math.max(1, Math.round(p.avg * 0.7)) : p.position === "MEI" ? Math.max(0, Math.round(p.avg * 0.4)) : p.position === "ZAG" ? (idx % 3 === 0 ? 1 : 0) : 0,
            assists: p.position === "MEI" ? Math.max(1, Math.round(p.avg * 0.55)) : p.position === "ZAG" ? Math.max(0, Math.round(p.avg * 0.35)) : p.position === "ATA" ? 2 + (idx % 3) : 0,
            shotsSaved: p.position === "ATA" || p.position === "MEI" ? 5 + (idx % 9) : 1 + (idx % 3),
            tackles: p.position === "ZAG" ? 14 + (idx % 12) : p.position === "MEI" ? 9 + (idx % 8) : 3 + (idx % 4),
            saves: p.position === "GOL" ? 22 + (idx % 15) : 0,
            penaltiesSaved: p.position === "GOL" && idx % 4 === 0 ? 1 : 0,
            goalsConceded: p.position === "GOL" || p.position === "ZAG" ? 5 + (idx % 7) : 0,
            yellowCards: 1 + (idx % 4),
            redCards: idx % 17 === 0 ? 1 : 0,
            fouls: 6 + (idx % 10),
          },
          isDemo: true,
        };
      })
    )
    .returning();

  // 3. Insert 5 rounds of Player Price History (R7 -> R11)
  const historyRows: Array<typeof playerPriceHistory.$inferInsert> = [];
  for (let i = 0; i < insertedPlayers.length; i++) {
    const p = insertedPlayers[i];
    const r11Price = p.price;
    const r10Price = round2(Math.max(1.2, r11Price - p.priceVariation));
    const d10 = round2(((i * 7) % 19 - 8) * 0.14);
    const r9Price = round2(Math.max(1.2, r10Price - d10));
    const d9 = round2(((i * 11) % 17 - 7) * 0.13);
    const r8Price = round2(Math.max(1.2, r9Price - d9));
    const d8 = round2(((i * 5) % 15 - 6) * 0.12);
    const r7Price = round2(Math.max(1.2, r8Price - d8));

    const pointsSeq = [
      round2(Math.max(-1.5, p.avgPoints + d8 * 2.4)),
      round2(Math.max(-1.5, p.avgPoints + d9 * 2.6)),
      round2(Math.max(-1.5, p.avgPoints + d10 * 2.5)),
      round2(Math.max(-1.5, p.avgPoints * 0.92 + ((i % 5) - 2) * 0.8)),
      p.lastPoints,
    ];
    const pricesSeq = [r7Price, r8Price, r9Price, r10Price, r11Price];
    const varSeq = [0, round2(r8Price - r7Price), round2(r9Price - r8Price), round2(r10Price - r9Price), p.priceVariation];

    [7, 8, 9, 10, 11].forEach((rn, idx) => {
      historyRows.push({
        playerId: p.id,
        roundNumber: rn,
        price: pricesSeq[idx],
        points: pointsSeq[idx],
        variation: varSeq[idx],
      });
    });
  }
  await db.insert(playerPriceHistory).values(historyRows);

  // 4. Insert Users (Demo Admin, Demo Player, 6 Community Rivals)
  const adminHash = await bcrypt.hash("Admin@2025", 10);
  const demoHash = await bcrypt.hash("Demo@2025", 10);
  const botHash = await bcrypt.hash("Community#2025", 10);

  const makeCrest = (
    shape: CrestConfig["shape"],
    primaryColor: string,
    secondaryColor: string,
    pattern: CrestConfig["pattern"],
    icon: CrestConfig["icon"],
    abbr: string
  ): CrestConfig => ({ shape, primaryColor, secondaryColor, pattern, icon, abbr });

  const makeJersey = (
    primaryColor: string,
    secondaryColor: string,
    accentColor: string,
    pattern: JerseyConfig["pattern"]
  ): JerseyConfig => ({
    primaryColor,
    secondaryColor,
    accentColor,
    pattern,
    collar: "vneck",
    numberColor: "#ffffff",
  });

  const insertedUsers = await db
    .insert(users)
    .values([
      {
        name: "Ricardo Almeida",
        email: "admin@fantasypro.com.br",
        passwordHash: adminHash,
        role: "admin",
        clubName: "Diretoria Pro FC",
        bio: "Administrador oficial da liga demonstrativa Capelo FC.",
        budget: 112.4,
        xp: 1420,
        level: 6,
        activeTitle: "Presidente LendÃ¡rio",
        unlockedTitles: ["Estreante em Campo", "Presidente LendÃ¡rio", "Analista de Dados"],
        activeFrame: "gold",
        unlockedFrames: ["emerald", "gold", "cyan"],
        themeAccent: "emerald",
        crestConfig: makeCrest("shield", "#fbbf24", "#0f172a", "diagonal", "crown", "DIR"),
        jerseyConfig: makeJersey("#111827", "#fbbf24", "#00e676", "sash"),
        x1Wins: 6,
        x1Losses: 2,
        x1Draws: 1,
        predictionPoints: 58,
      },
      {
        name: "Gabriel Costa",
        email: "jogador@fantasypro.com.br",
        passwordHash: demoHash,
        role: "user",
        clubName: "Esmeralda FC",
        bio: "Focado em valorizaÃ§Ã£o inteligente e ataques ofensivos no 4-3-3.",
        budget: 18.6,
        xp: 640,
        level: 3,
        activeTitle: "Estrategista Ativo",
        unlockedTitles: ["Estreante em Campo", "Estrategista Ativo"],
        activeFrame: "emerald",
        unlockedFrames: ["emerald", "cyan"],
        themeAccent: "emerald",
        crestConfig: makeCrest("hexagon", "#00e676", "#0b1f16", "split", "bolt", "ESM"),
        jerseyConfig: makeJersey("#00c864", "#0c1b15", "#ffffff", "stripes"),
        x1Wins: 4,
        x1Losses: 2,
        x1Draws: 0,
        predictionPoints: 49,
      },
      {
        name: "Carla Mendes",
        email: "carla@demo.fp",
        passwordHash: botHash,
        role: "user",
        clubName: "AtlÃ©tico Aurora",
        bio: "Aposta forte em laterais ladrÃµes de bola e zagueiros artilheiros.",
        budget: 24.1,
        xp: 980,
        level: 4,
        activeTitle: "CapitÃ£o de Liga",
        unlockedTitles: ["Estreante em Campo", "CapitÃ£o de Liga"],
        activeFrame: "cyan",
        unlockedFrames: ["emerald", "cyan"],
        crestConfig: makeCrest("diamond", "#22d3ee", "#0f172a", "vertical", "star", "AUR"),
        jerseyConfig: makeJersey("#0891b2", "#0f172a", "#e0f2fe", "hoops"),
        x1Wins: 7,
        x1Losses: 1,
        x1Draws: 1,
        predictionPoints: 64,
      },
      {
        name: "Rafael Nogueira",
        email: "rafael@demo.fp",
        passwordHash: botHash,
        role: "user",
        clubName: "Tropa do Gramado",
        bio: "Quem nÃ£o arrisca no capitÃ£o nÃ£o levanta taÃ§a.",
        budget: 19.3,
        xp: 810,
        level: 4,
        activeTitle: "Gladiador X1",
        unlockedTitles: ["Estreante em Campo", "Gladiador X1"],
        activeFrame: "flame",
        unlockedFrames: ["emerald", "flame"],
        crestConfig: makeCrest("shield", "#f97316", "#1c1917", "horizontal", "flame", "TRG"),
        jerseyConfig: makeJersey("#ea580c", "#18181b", "#fed7aa", "sleeves"),
        x1Wins: 5,
        x1Losses: 3,
        x1Draws: 0,
        predictionPoints: 52,
      },
      {
        name: "Bianca Ferreira",
        email: "bianca@demo.fp",
        passwordHash: botHash,
        role: "user",
        clubName: "ValkÃ­rias SC",
        bio: "MÃ©tricas esperadas, mando de campo e calma no mercado.",
        budget: 26.8,
        xp: 1120,
        level: 5,
        activeTitle: "Mestre dos Palpites",
        unlockedTitles: ["Estreante em Campo", "Mestre dos Palpites"],
        activeFrame: "violet",
        unlockedFrames: ["emerald", "violet"],
        crestConfig: makeCrest("classic", "#a855f7", "#1e1b4b", "diagonal", "crown", "VLK"),
        jerseyConfig: makeJersey("#7e22ce", "#0f172a", "#f3e8ff", "sash"),
        x1Wins: 5,
        x1Losses: 2,
        x1Draws: 2,
        predictionPoints: 71,
      },
      {
        name: "Thiago Oliveira",
        email: "thiago@demo.fp",
        passwordHash: botHash,
        role: "user",
        clubName: "Resenha Paulista",
        bio: "Sempre buscando o mito barato de 5 cartoletas.",
        budget: 21.5,
        xp: 530,
        level: 3,
        activeTitle: "Estreante em Campo",
        unlockedTitles: ["Estreante em Campo"],
        activeFrame: "emerald",
        unlockedFrames: ["emerald"],
        crestConfig: makeCrest("circle", "#ef4444", "#18181b", "vertical", "ball", "RPA"),
        jerseyConfig: makeJersey("#dc2626", "#111827", "#ffffff", "stripes"),
        x1Wins: 3,
        x1Losses: 4,
        x1Draws: 1,
        predictionPoints: 41,
      },
      {
        name: "Lucas Santana",
        email: "lucas@demo.fp",
        passwordHash: botHash,
        role: "user",
        clubName: "Nordeste United",
        bio: "Defesa sÃ³lida fora de casa e ataque veloz em casa.",
        budget: 17.9,
        xp: 720,
        level: 3,
        activeTitle: "Analista de Dados",
        unlockedTitles: ["Estreante em Campo", "Analista de Dados"],
        activeFrame: "cyan",
        unlockedFrames: ["emerald", "cyan"],
        crestConfig: makeCrest("hexagon", "#3b82f6", "#0b132b", "split", "bolt", "NRD"),
        jerseyConfig: makeJersey("#2563eb", "#0f172a", "#93c5fd", "hoops"),
        x1Wins: 4,
        x1Losses: 3,
        x1Draws: 1,
        predictionPoints: 46,
      },
      {
        name: "Mariana Ribeiro",
        email: "mariana@demo.fp",
        passwordHash: botHash,
        role: "user",
        clubName: "Ouro Verde FC",
        bio: "Colecionando cartas raras e subindo no ranking mensal.",
        budget: 22.4,
        xp: 890,
        level: 4,
        activeTitle: "Curador de RelÃ­quias",
        unlockedTitles: ["Estreante em Campo", "Curador de RelÃ­quias"],
        activeFrame: "gold",
        unlockedFrames: ["emerald", "gold"],
        crestConfig: makeCrest("shield", "#10b981", "#14532d", "solid", "star", "OVF"),
        jerseyConfig: makeJersey("#059669", "#fbbf24", "#ffffff", "solid"),
        x1Wins: 4,
        x1Losses: 4,
        x1Draws: 0,
        predictionPoints: 55,
      },
    ])
    .returning();

  const [adminUser, demoUser, carla, rafael, bianca, thiago, lucas, mariana] = insertedUsers;

  // 5. Insert Rounds (R9, R10, R11 finished; R12 open; R13 open upcoming)
  const now = Date.now();
  const day = 24 * 60 * 60 * 1000;
  const hour = 60 * 60 * 1000;

  const insertedRounds = await db
    .insert(rounds)
    .values([
      { number: 9, season: 2025, name: "Rodada 9", monthLabel: "Abril", status: "finished", marketClosesAt: new Date(now - 21 * day), startedAt: new Date(now - 21 * day), finishedAt: new Date(now - 19 * day), isDemo: true },
      { number: 10, season: 2025, name: "Rodada 10", monthLabel: "Maio", status: "finished", marketClosesAt: new Date(now - 14 * day), startedAt: new Date(now - 14 * day), finishedAt: new Date(now - 12 * day), isDemo: true },
      { number: 11, season: 2025, name: "Rodada 11", monthLabel: "Maio", status: "finished", marketClosesAt: new Date(now - 7 * day), startedAt: new Date(now - 7 * day), finishedAt: new Date(now - 5 * day), isDemo: true },
      { number: 12, season: 2025, name: "Rodada 12", monthLabel: "Maio", status: "open", marketClosesAt: new Date(now + 2 * day + 6 * hour), autoCloseEnabled: true, isDemo: true },
      { number: 13, season: 2025, name: "Rodada 13", monthLabel: "Junho", status: "open", marketClosesAt: new Date(now + 9 * day + 6 * hour), autoCloseEnabled: true, isDemo: true },
    ])
    .returning();

  const [r9, r10, r11, r12, r13] = insertedRounds;

  // 6. Insert Matches for R11 (finished), R12 (upcoming open), R13 (future)
  const mkMatch = (
    roundId: number,
    h: string,
    a: string,
    hs: number,
    as: number,
    kickoffOffsetMs: number,
    status: "scheduled" | "live" | "finished",
    lineupConfirmed: boolean
  ) => {
    const hc = clubByShort.get(h)!;
    const ac = clubByShort.get(a)!;
    return {
      roundId,
      homeClubId: hc.id,
      awayClubId: ac.id,
      homeScore: hs,
      awayScore: as,
      kickoffAt: new Date(now + kickoffOffsetMs),
      stadium: hc.stadium,
      status,
      minute: status === "finished" ? 90 : 0,
      lineupConfirmed,
      isDemo: true,
    };
  };

  await db.insert(matches).values([
    // R11 finished results (demo)
    mkMatch(r11.id, "FLA", "CAM", 2, 1, -6 * day, "finished", true),
    mkMatch(r11.id, "PAL", "SAO", 2, 0, -6 * day + 2 * hour, "finished", true),
    mkMatch(r11.id, "BOT", "FLU", 1, 0, -5 * day, "finished", true),
    mkMatch(r11.id, "INT", "GRE", 2, 1, -5 * day + 2 * hour, "finished", true),
    mkMatch(r11.id, "COR", "BAH", 3, 2, -5 * day + 4 * hour, "finished", true),
    mkMatch(r11.id, "SAN", "VAS", 2, 1, -5 * day + 6 * hour, "finished", true),
    mkMatch(r11.id, "CAP", "CFC", 1, 0, -5 * day + 8 * hour, "finished", true),
    mkMatch(r11.id, "CRU", "RBB", 2, 0, -4 * day + 6 * hour, "finished", true),
    mkMatch(r11.id, "MIR", "VIT", 1, 1, -4 * day + 8 * hour, "finished", true),
    mkMatch(r11.id, "CHA", "REM", 2, 1, -4 * day + 9 * hour, "finished", true),

    // R12 upcoming matches (active open round)
    mkMatch(r12.id, "PAL", "GRE", 0, 0, 2 * day + 7 * hour, "scheduled", true),
    mkMatch(r12.id, "FLA", "FLU", 0, 0, 2 * day + 9 * hour, "scheduled", true),
    mkMatch(r12.id, "INT", "COR", 0, 0, 3 * day + 5 * hour, "scheduled", false),
    mkMatch(r12.id, "BOT", "BAH", 0, 0, 3 * day + 7 * hour, "scheduled", false),
    mkMatch(r12.id, "SAN", "CRU", 0, 0, 3 * day + 9 * hour, "scheduled", false),
    mkMatch(r12.id, "CRU", "SAO", 0, 0, 4 * day + 8 * hour, "scheduled", false),
    mkMatch(r12.id, "CAP", "VAS", 0, 0, 4 * day + 9 * hour, "scheduled", true),
    mkMatch(r12.id, "CAM", "RBB", 0, 0, 4 * day + 9 * hour, "scheduled", false),
    mkMatch(r12.id, "VIT", "MIR", 0, 0, 5 * day + 7 * hour, "scheduled", false),
    mkMatch(r12.id, "CFC", "CHA", 0, 0, 5 * day + 9 * hour, "scheduled", false),

    // R13 future calendar
    mkMatch(r13.id, "SAO", "FLA", 0, 0, 9 * day + 7 * hour, "scheduled", false),
    mkMatch(r13.id, "CAM", "PAL", 0, 0, 9 * day + 9 * hour, "scheduled", false),
    mkMatch(r13.id, "GRE", "BOT", 0, 0, 10 * day + 5 * hour, "scheduled", false),
    mkMatch(r13.id, "BAH", "INT", 0, 0, 10 * day + 7 * hour, "scheduled", false),
    mkMatch(r13.id, "FLU", "CAP", 0, 0, 10 * day + 9 * hour, "scheduled", false),
    mkMatch(r13.id, "COR", "CRU", 0, 0, 11 * day + 8 * hour, "scheduled", false),
    mkMatch(r13.id, "VAS", "SAN", 0, 0, 11 * day + 9 * hour, "scheduled", false),
    mkMatch(r13.id, "RBB", "VIT", 0, 0, 12 * day + 7 * hour, "scheduled", false),
    mkMatch(r13.id, "REM", "CFC", 0, 0, 12 * day + 9 * hour, "scheduled", false),
    mkMatch(r13.id, "CHA", "MIR", 0, 0, 13 * day + 8 * hour, "scheduled", false),
  ]);

  // 7. Insert R11 sample player round stats matching official rules
  const r11Stats = insertedPlayers.slice(0, 72).map((p, i) => {
    const goals = p.position === "ATA" && i % 3 === 0 ? 1 : p.position === "MEI" && i % 4 === 0 ? 1 : 0;
    const assists = p.position === "MEI" && i % 3 === 1 ? 1 : p.position === "ZAG" && i % 4 === 0 ? 1 : 0;
    const tackles = p.position === "ZAG" ? 2 + (i % 4) : p.position === "MEI" ? 1 + (i % 3) : i % 2;
    const shotsSaved = p.position === "ATA" || p.position === "MEI" ? 1 + (i % 2) : 0;
    const saves = p.position === "GOL" ? 3 + (i % 5) : 0;
    const penaltiesSaved = p.position === "GOL" && i === 4 ? 1 : 0;
    const goalsConceded = (p.position === "GOL" || p.position === "ZAG") && i % 2 === 1 ? 1 : 0;
    const yellowCards = i % 5 === 0 ? 1 : 0;
    const fouls = i % 3;
    const calculatedPoints = calculatePlayerPoints(p.position, {
      goals,
      assists,
      shotsSaved,
      tackles,
      saves,
      penaltiesSaved,
      goalsConceded,
      yellowCards,
      redCards: 0,
      fouls,
    });
    return {
      playerId: p.id,
      roundId: r11.id,
      goals,
      assists,
      shotsSaved,
      tackles,
      saves,
      penaltiesSaved,
      goalsConceded,
      yellowCards,
      redCards: 0,
      fouls,
      adminAdjustment: 0,
      calculatedPoints,
    };
  });
  await db.insert(playerRoundStats).values(r11Stats);

  // 8. Historical finished lineups (R9, R10, R11) for all 8 users
  const historicalScores: Record<string, [number, number, number]> = {
    [bianca.id]: [84.6, 91.2, 78.4],
    [carla.id]: [88.1, 79.5, 85.9],
    [adminUser.id]: [76.4, 83.8, 80.2],
    [rafael.id]: [72.0, 86.5, 74.1],
    [demoUser.id]: [69.5, 81.4, 83.7],
    [mariana.id]: [74.2, 68.9, 79.6],
    [lucas.id]: [67.8, 75.3, 72.5],
    [thiago.id]: [61.4, 70.1, 68.8],
  };

  for (const u of insertedUsers) {
    const [s9, s10, s11] = historicalScores[u.id];
    await db.insert(lineups).values([
      { userId: u.id, roundId: r9.id, formation: "4-3-3", totalCost: 94.2, coachBonusPoints: 1.2, totalPoints: s9, isLocked: true },
      { userId: u.id, roundId: r10.id, formation: "4-3-3", totalCost: 96.8, coachBonusPoints: 1.45, totalPoints: s10, isLocked: true },
      { userId: u.id, roundId: r11.id, formation: "4-3-3", totalCost: 98.4, coachBonusPoints: 1.6, totalPoints: s11, isLocked: true },
    ]);
  }

  // 9. Active Round 12 starter lineups (affordable within F$ 100!)
  const findP = (nick: string) => insertedPlayers.find((p) => p.nickname === nick)!;
  const r12Squads: Array<{ userId: string; formation: string; picks: Array<[string, string]>; captain: string }> = [
    {
      userId: demoUser.id,
      formation: "4-3-3",
      picks: [
        ["GOL_1", "Hugo Souza"],
        ["LAT_1", "Luciano Juba"],
        ["LAT_2", "Reinaldo"],
        ["ZAG_1", "Thiago Silva"],
        ["ZAG_2", "LÃ©o PelÃ©"],
        ["MEI_1", "Rodrigo Garro"],
        ["MEI_2", "Bernard"],
        ["MEI_3", "Alisson"],
        ["ATA_1", "Carlos VinÃ­cius"],
        ["ATA_2", "Kaio Jorge"],
        ["ATA_3", "B. Henrique"],
        ["TEC_1", "Filipe LuÃ­s"],
      ],
      captain: "B. Henrique",
    },
    {
      userId: carla.id,
      formation: "4-3-3",
      picks: [
        ["GOL_1", "Weverton"],
        ["LAT_1", "Alex Telles"],
        ["LAT_2", "Cuiabano"],
        ["ZAG_1", "Gabriel Paulista"],
        ["ZAG_2", "LÃ©o Ortiz"],
        ["MEI_1", "Lucas PaquetÃ¡"],
        ["MEI_2", "Felipe Anderson"],
        ["MEI_3", "Jean Lucas"],
        ["ATA_1", "JÃºnior Santos"],
        ["ATA_2", "Vitor Roque"],
        ["ATA_3", "Pedro"],
        ["TEC_1", "Abel Ferreira"],
      ],
      captain: "Pedro",
    },
    {
      userId: bianca.id,
      formation: "4-4-2",
      picks: [
        ["GOL_1", "Santos"],
        ["LAT_1", "Fagner"],
        ["LAT_2", "Samuel Xavier"],
        ["ZAG_1", "Junior Alonso"],
        ["ZAG_2", "LÃ©o PelÃ©"],
        ["MEI_1", "Arrascaeta"],
        ["MEI_2", "Ziyech"],
        ["MEI_3", "Ganso"],
        ["MEI_4", "Bruno Zapelli"],
        ["ATA_1", "Hulk"],
        ["ATA_2", "Tiquinho Soares"],
        ["TEC_1", "Artur Jorge"],
      ],
      captain: "Arrascaeta",
    },
    {
      userId: rafael.id,
      formation: "4-3-3",
      picks: [
        ["GOL_1", "FÃ¡bio"],
        ["LAT_1", "Renan Lodi"],
        ["LAT_2", "Claudinho"],
        ["ZAG_1", "Thiago Silva"],
        ["ZAG_2", "Lyanco"],
        ["MEI_1", "Rodrigo Garro"],
        ["MEI_2", "SaÃºl Ã‘Ã­guez"],
        ["MEI_3", "Jadson"],
        ["ATA_1", "Gabriel Barbosa"],
        ["ATA_2", "Stiven Mendoza"],
        ["ATA_3", "Mateo Cassierra"],
        ["TEC_1", "M. Barbieri"],
      ],
      captain: "Gabriel Barbosa",
    },
  ];

  const demoSnapshotPlayers: LineupSnapshotPlayer[] = [];
  for (const sq of r12Squads) {
    const capPlayer = findP(sq.captain);
    const totalCost = round2(sq.picks.reduce((sum, [, nick]) => sum + findP(nick).price, 0));
    const [created] = await db
      .insert(lineups)
      .values({
        userId: sq.userId,
        roundId: r12.id,
        formation: sq.formation,
        captainPlayerId: capPlayer.id,
        totalCost,
        coachBonusPoints: 0,
        totalPoints: 0,
        isLocked: false,
      })
      .returning();

    await db.insert(lineupPlayers).values(
      sq.picks.map(([slotKey, nick]) => {
        const pl = findP(nick);
        if (sq.userId === demoUser.id) {
          const cl = insertedClubs.find((c) => c.id === pl.clubId)!;
          demoSnapshotPlayers.push({
            playerId: pl.id,
            nickname: pl.nickname,
            position: pl.position,
            clubShort: cl.shortName,
            clubColor: cl.primaryColor,
            slotKey,
            price: pl.price,
            points: pl.lastPoints,
            isCaptain: pl.id === capPlayer.id,
          });
        }
        return {
          lineupId: created.id,
          playerId: pl.id,
          slotKey,
          purchasePrice: pl.price,
        };
      })
    );

    // Ensure user has healthy positive wallet after owning their R12 squad
    const targetPatrimony = sq.userId === demoUser.id ? 108.5 : 112.0;
    const remaining = round2(Math.max(5.0, targetPatrimony - totalCost));
    await db.update(users).set({ budget: remaining }).where(eq(users.id, sq.userId));
  }

  // Silence unused import lint note if calculateLineupTotal isn't called directly here
  void calculateLineupTotal;

  // 10. Leagues & Members
  const insertedLeagues = await db
    .insert(leagues)
    .values([
      {
        name: "Liga Oficial Brasil PRO",
        description: "CompetiÃ§Ã£o aberta principal da temporada demonstrativa 2025.",
        ownerId: adminUser.id,
        type: "public",
        inviteCode: "BRPRO25",
        badgeColor: "#00e676",
        isOfficial: true,
      },
      {
        name: "Copa Esmeralda Amigos",
        description: "Liga privada da resenha semanal com cÃ³digo de convite ESMER25.",
        ownerId: demoUser.id,
        type: "private",
        inviteCode: "ESMER25",
        badgeColor: "#22d3ee",
        isOfficial: false,
      },
      {
        name: "Mestres da ValorizaÃ§Ã£o",
        description: "Para quem ama garimpar bons e baratos e multiplicar cartoletas.",
        ownerId: bianca.id,
        type: "public",
        inviteCode: "VALOR25",
        badgeColor: "#fbbf24",
        isOfficial: false,
      },
    ])
    .returning();

  const [ligaOficial, ligaAmigos, ligaValor] = insertedLeagues;
  for (const u of insertedUsers) {
    await db.insert(leagueMembers).values({ leagueId: ligaOficial.id, userId: u.id });
  }
  for (const u of [demoUser, carla, rafael, bianca, thiago]) {
    await db.insert(leagueMembers).values({ leagueId: ligaAmigos.id, userId: u.id });
  }
  for (const u of [bianca, demoUser, lucas, mariana]) {
    await db.insert(leagueMembers).values({ leagueId: ligaValor.id, userId: u.id });
  }

  // 11. League Champions / Hall of Fame (Clearly flagged demo)
  await db.insert(leagueChampions).values([
    { leagueId: ligaOficial.id, leagueName: "Liga Oficial Brasil PRO", season: 2024, winnerName: "Bianca Ferreira", winnerClub: "ValkÃ­rias SC", winnerUserId: bianca.id, totalPoints: 2841.6, category: "season", badgeLabel: "CampeÃ£ Geral 2024", isDemo: true },
    { leagueId: ligaOficial.id, leagueName: "Liga Oficial Brasil PRO", season: 2023, winnerName: "Carla Mendes", winnerClub: "AtlÃ©tico Aurora", winnerUserId: carla.id, totalPoints: 2794.2, category: "season", badgeLabel: "CampeÃ£ Geral 2023", isDemo: true },
    { leagueId: ligaAmigos.id, leagueName: "Copa Esmeralda Amigos", season: 2024, winnerName: "Rafael Nogueira", winnerClub: "Tropa do Gramado", winnerUserId: rafael.id, totalPoints: 2688.9, category: "league", badgeLabel: "CampeÃ£o da Resenha", isDemo: true },
    { leagueId: null, leagueName: "Recorde de PontuaÃ§Ã£o em Rodada", season: 2024, winnerName: "Carla Mendes", winnerClub: "AtlÃ©tico Aurora", winnerUserId: carla.id, totalPoints: 142.85, category: "round_record", badgeLabel: "Mito HistÃ³rico", isDemo: true },
    { leagueId: null, leagueName: "Rei da Arena X1", season: 2024, winnerName: "Ricardo Almeida", winnerClub: "Diretoria Pro FC", winnerUserId: adminUser.id, totalPoints: 29, category: "x1_king", badgeLabel: "29 VitÃ³rias X1", isDemo: true },
    { leagueId: null, leagueName: "OrÃ¡culo dos Palpites", season: 2024, winnerName: "Bianca Ferreira", winnerClub: "ValkÃ­rias SC", winnerUserId: bianca.id, totalPoints: 318, category: "oracle", badgeLabel: "318 pts Palpites", isDemo: true },
  ]);

  // 12. Collectible Cards & Starter Albums (100% cosmetic)
  const insertedCards = await db
    .insert(cards)
    .values(
      CARDS_DATA.map((c) => ({
        title: c.title,
        subtitle: c.subtitle,
        position: c.position,
        clubLabel: c.clubLabel,
        rarity: c.rarity,
        isHistoric: c.isHistoric,
        ratingDisplay: c.ratingDisplay,
        imageUrl: c.img,
        accentColor: c.accentColor,
        lore: c.lore,
        isDemo: true,
      }))
    )
    .returning();

  await db.insert(userCards).values([
    { userId: demoUser.id, cardId: insertedCards[0].id, visualTier: 2, copies: 1, forTrade: false },
    { userId: demoUser.id, cardId: insertedCards[2].id, visualTier: 1, copies: 2, forTrade: true },
    { userId: demoUser.id, cardId: insertedCards[5].id, visualTier: 1, copies: 1, forTrade: false },
    { userId: demoUser.id, cardId: insertedCards[8].id, visualTier: 1, copies: 3, forTrade: true },
    { userId: demoUser.id, cardId: insertedCards[12].id, visualTier: 3, copies: 1, forTrade: false },
    // Tradable cards held by community rivals
    { userId: carla.id, cardId: insertedCards[1].id, visualTier: 2, copies: 2, forTrade: true },
    { userId: carla.id, cardId: insertedCards[4].id, visualTier: 1, copies: 2, forTrade: true },
    { userId: bianca.id, cardId: insertedCards[6].id, visualTier: 2, copies: 2, forTrade: true },
    { userId: rafael.id, cardId: insertedCards[3].id, visualTier: 1, copies: 2, forTrade: true },
    { userId: mariana.id, cardId: insertedCards[7].id, visualTier: 1, copies: 2, forTrade: true },
    { userId: adminUser.id, cardId: insertedCards[13].id, visualTier: 3, copies: 1, forTrade: false },
  ]);

  // 13. Missions & Initial User Mission Progress
  const insertedMissions = await db.insert(missions).values(MISSIONS_DATA).returning();
  await db.insert(userMissions).values([
    { userId: demoUser.id, missionId: insertedMissions[0].id, progress: 1, completed: true, claimed: false, completedAt: new Date() },
    { userId: demoUser.id, missionId: insertedMissions[3].id, progress: 1, completed: true, claimed: true, completedAt: new Date(now - 2 * day) },
    { userId: demoUser.id, missionId: insertedMissions[1].id, progress: 1, completed: false, claimed: false },
  ]);

  // 14. X1 Head-to-Head Challenges
  await db.insert(x1Challenges).values([
    {
      challengerId: demoUser.id,
      opponentId: rafael.id,
      roundId: r11.id,
      status: "finished",
      rewardCoins: 5.0,
      rewardXp: 150,
      challengerScore: 83.7,
      opponentScore: 74.1,
      winnerId: demoUser.id,
      inviteCode: "X1FIN91",
      message: "Valendo a lideranÃ§a da resenha na Rodada 11!",
    },
    {
      challengerId: demoUser.id,
      opponentId: carla.id,
      roundId: r12.id,
      status: "accepted",
      rewardCoins: 6.0,
      rewardXp: 180,
      inviteCode: "X1DUEL2",
      message: "Quero revanche na Rodada 12!",
    },
    {
      challengerId: bianca.id,
      opponentId: demoUser.id,
      roundId: r12.id,
      status: "pending",
      rewardCoins: 5.0,
      rewardXp: 160,
      inviteCode: "X1CONV3",
      message: "Topa um X1 na Rodada 12, Esmeralda FC?",
    },
  ]);

  // 15. Initial Demo Predictions (R12)
  const r12Matches = await db.select().from(matches).where(eq(matches.roundId, r12.id));
  if (r12Matches.length > 0) {
    await db.insert(predictions).values([
      {
        userId: demoUser.id,
        matchId: r12Matches[0].id,
        roundId: r12.id,
        predictedHome: 2,
        predictedAway: 0,
        predictedWinner: "home",
        predictedTotalGoals: "under_2_5",
        virtualBonusCoins: 0,
      },
      {
        userId: carla.id,
        matchId: r12Matches[0].id,
        roundId: r12.id,
        predictedHome: 2,
        predictedAway: 1,
        predictedWinner: "home",
        predictedTotalGoals: "over_2_5",
        virtualBonusCoins: 0,
      },
    ]);
  }

  // 16. Friend Groups & Social Network Feed
  const [grp] = await db
    .insert(friendGroups)
    .values([
      { name: "Clube dos Mitadores", description: "Dicas de capitÃ£o e valorizaÃ§Ã£o antes do mercado fechar.", ownerId: demoUser.id, inviteCode: "MITOS25" },
      { name: "Analistas do Scout", description: "Debates tÃ¡ticos sobre desarmes, mando de campo e goleiros.", ownerId: bianca.id, inviteCode: "SCOUT25" },
    ])
    .returning();

  await db.insert(friendGroupMembers).values([
    { groupId: grp.id, userId: demoUser.id },
    { groupId: grp.id, userId: carla.id },
    { groupId: grp.id, userId: rafael.id },
    { groupId: grp.id, userId: bianca.id },
  ]);

  await db.insert(userFollows).values([
    { followerId: demoUser.id, followingId: carla.id },
    { followerId: demoUser.id, followingId: bianca.id },
    { followerId: carla.id, followingId: demoUser.id },
    { followerId: rafael.id, followingId: demoUser.id },
  ]);

  const insertedPosts = await db
    .insert(socialPosts)
    .values([
      {
        userId: demoUser.id,
        content: "Escalei o Esmeralda FC no 4-3-3 mirando regularidade e valorizaÃ§Ã£o para a Rodada 12! O que acharam do Bruno Henrique como capitÃ£o no clÃ¡ssico?",
        lineupSnapshot: {
          roundNumber: 12,
          formation: "4-3-3",
          totalCost: round2(demoSnapshotPlayers.reduce((s, p) => s + p.price, 0)),
          totalPoints: 83.7,
          clubName: demoUser.clubName,
          players: demoSnapshotPlayers,
        },
        likesCount: 3,
        commentsCount: 2,
        createdAt: new Date(now - 3 * hour),
      },
      {
        userId: bianca.id,
        content: "Olho na tabela da Rodada 12: Palmeiras recebe o GrÃªmio e o Weverton + Gustavo GÃ³mez chegam com Ã³timo potencial de saldo e pontuaÃ§Ã£o consistente.",
        likesCount: 4,
        commentsCount: 1,
        createdAt: new Date(now - 6 * hour),
      },
      {
        userId: carla.id,
        content: "Coloquei minha carta duplicada do Arrascaeta (Foil) disponÃ­vel para troca no Ãlbum! Procuro meias ou goleiros raros.",
        likesCount: 2,
        commentsCount: 0,
        createdAt: new Date(now - 11 * hour),
      },
      {
        userId: rafael.id,
        content: "Fui no modo ousado com EstÃªvÃ£o e Rodrigo Garro juntos! Quem tiver coragem, aceita o X1 na aba de desafios.",
        likesCount: 2,
        commentsCount: 0,
        createdAt: new Date(now - 18 * hour),
      },
    ])
    .returning();

  await db.insert(socialLikes).values([
    { postId: insertedPosts[0].id, userId: carla.id },
    { postId: insertedPosts[0].id, userId: bianca.id },
    { postId: insertedPosts[0].id, userId: rafael.id },
    { postId: insertedPosts[1].id, userId: demoUser.id },
    { postId: insertedPosts[1].id, userId: carla.id },
    { postId: insertedPosts[1].id, userId: lucas.id },
    { postId: insertedPosts[1].id, userId: mariana.id },
    { postId: insertedPosts[2].id, userId: demoUser.id },
    { postId: insertedPosts[2].id, userId: mariana.id },
    { postId: insertedPosts[3].id, userId: demoUser.id },
    { postId: insertedPosts[3].id, userId: thiago.id },
  ]);

  await db.insert(socialComments).values([
    { postId: insertedPosts[0].id, userId: carla.id, content: "Time muito equilibrado! SÃ³ ficaria de olho no Hugo Souza fora de casa no Beira-Rio." },
    { postId: insertedPosts[0].id, userId: bianca.id, content: "Vojvoda como tÃ©cnico equilibrado combina bem com seu trio de meio-campistas!" },
    { postId: insertedPosts[1].id, userId: rafael.id, content: "Boa leitura! Dobrei Palmeiras na defesa tambÃ©m." },
  ]);

  // 17. Custom Tournaments (Knockout + Groups)
  const [copaKo, torneioGrupos] = await db
    .insert(tournaments)
    .values([
      {
        name: "Copa Mata-Mata PRO",
        format: "knockout",
        ownerId: adminUser.id,
        inviteCode: "COPA2025",
        status: "active",
        rules: {
          maxTeams: 8,
          tiebreaker: "total_points",
          captainMultiplier: 1.5,
          virtualPrizeCoins: 20,
          roundsCount: 3,
          description: "EliminatÃ³ria direta em jogo Ãºnico por rodada. PremiaÃ§Ã£o 100% virtual (F$).",
        },
      },
      {
        name: "Torneio Grupos de Outono",
        format: "groups",
        ownerId: demoUser.id,
        inviteCode: "GRUPOS25",
        status: "active",
        rules: {
          maxTeams: 8,
          tiebreaker: "round_high",
          captainMultiplier: 1.5,
          virtualPrizeCoins: 15,
          roundsCount: 4,
          description: "Dois grupos de 4 clubes; os dois melhores de cada chave avanÃ§am Ã  semifinal.",
        },
      },
    ])
    .returning();

  for (let i = 0; i < insertedUsers.length; i++) {
    const u = insertedUsers[i];
    await db.insert(tournamentParticipants).values({
      tournamentId: copaKo.id,
      userId: u.id,
      groupName: "CHAVE",
      seedNumber: i + 1,
      fantasyScoreTotal: historicalScores[u.id][2],
    });
    await db.insert(tournamentParticipants).values({
      tournamentId: torneioGrupos.id,
      userId: u.id,
      groupName: i < 4 ? "Grupo A" : "Grupo B",
      seedNumber: i + 1,
      points: [9, 6, 4, 1, 7, 6, 3, 2][i],
      wins: [3, 2, 1, 0, 2, 2, 1, 0][i],
      draws: [0, 0, 1, 1, 1, 0, 0, 2][i],
      losses: [0, 1, 1, 2, 0, 1, 2, 1][i],
      fantasyScoreTotal: round2(
        historicalScores[u.id][0] + historicalScores[u.id][1] + historicalScores[u.id][2]
      ),
    });
  }

  await db.insert(tournamentFixtures).values([
    { tournamentId: copaKo.id, stage: "Quartas", roundNumber: 11, homeUserId: bianca.id, awayUserId: thiago.id, homeScore: 78.4, awayScore: 68.8, winnerUserId: bianca.id, status: "finished" },
    { tournamentId: copaKo.id, stage: "Quartas", roundNumber: 11, homeUserId: demoUser.id, awayUserId: rafael.id, homeScore: 83.7, awayScore: 74.1, winnerUserId: demoUser.id, status: "finished" },
    { tournamentId: copaKo.id, stage: "Quartas", roundNumber: 11, homeUserId: carla.id, awayUserId: lucas.id, homeScore: 85.9, awayScore: 72.5, winnerUserId: carla.id, status: "finished" },
    { tournamentId: copaKo.id, stage: "Quartas", roundNumber: 11, homeUserId: adminUser.id, awayUserId: mariana.id, homeScore: 80.2, awayScore: 79.6, winnerUserId: adminUser.id, status: "finished" },
    { tournamentId: copaKo.id, stage: "Semifinal", roundNumber: 12, homeUserId: bianca.id, awayUserId: demoUser.id, homeScore: 0, awayScore: 0, status: "scheduled" },
    { tournamentId: copaKo.id, stage: "Semifinal", roundNumber: 12, homeUserId: carla.id, awayUserId: adminUser.id, homeScore: 0, awayScore: 0, status: "scheduled" },
    { tournamentId: copaKo.id, stage: "Final", roundNumber: 13, homeScore: 0, awayScore: 0, status: "scheduled" },
  ]);

  // 18. Security & Audit Logs
  await db.insert(auditLogs).values([
    { actorId: adminUser.id, actorEmail: adminUser.email, action: "SEED_INITIALIZED", entityType: "system", entityId: "2025", afterData: { mode: "demo", clubs: 12, players: insertedPlayers.length } },
    { actorId: adminUser.id, actorEmail: adminUser.email, action: "ROUND_FINALIZED", entityType: "round", entityId: "11", afterData: { roundNumber: 11, playersValued: 72, status: "finished" } },
    { actorId: adminUser.id, actorEmail: adminUser.email, action: "MARKET_OPENED", entityType: "round", entityId: "12", afterData: { roundNumber: 12, autoCloseEnabled: true } },
  ]);

  await db.insert(securityAlerts).values([
    {
      userId: null,
      severity: "low",
      ruleCode: "DEMO_API_MODE",
      description: "Nenhum provedor externo de futebol configurado (API_FOOTBALL_KEY ausente). Dados exibidos sÃ£o demonstrativos.",
      status: "reviewed",
    },
    {
      userId: thiago.id,
      severity: "low",
      ruleCode: "MARKET_BURST_CHECK",
      description: "Monitoramento preventivo: 4 alteraÃ§Ãµes consecutivas de escalaÃ§Ã£o em 2 minutos (dentro da tolerÃ¢ncia).",
      status: "open",
    },
  ]);

  if (forceLog) {
    console.log(`[seed] Completed! Inserted ${insertedClubs.length} clubs, ${insertedPlayers.length} players, ${insertedUsers.length} users.`);
  }
  return { seeded: true, message: "Dados demonstrativos inseridos com sucesso." };
}

