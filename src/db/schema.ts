import {
  pgTable,
  serial,
  uuid,
  text,
  varchar,
  integer,
  doublePrecision,
  boolean,
  timestamp,
  jsonb,
  uniqueIndex,
} from "drizzle-orm/pg-core";

export interface CrestConfig {
  shape: "shield" | "hexagon" | "circle" | "diamond" | "classic";
  primaryColor: string;
  secondaryColor: string;
  pattern: "solid" | "vertical" | "horizontal" | "diagonal" | "split";
  icon: "star" | "crown" | "bolt" | "ball" | "flame";
  abbr: string;
}

export interface JerseyConfig {
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  pattern: "solid" | "stripes" | "hoops" | "sash" | "sleeves";
  collar: "round" | "vneck";
  numberColor: string;
}

export interface PlayerStatsSummary {
  goals: number;
  assists: number;
  shotsSaved: number;
  tackles: number;
  saves: number;
  penaltiesSaved: number;
  goalsConceded: number;
  yellowCards: number;
  redCards: number;
  fouls: number;
}

export interface TournamentRules {
  maxTeams: number;
  tiebreaker: "total_points" | "round_high" | "patrimony";
  captainMultiplier: number;
  virtualPrizeCoins: number;
  roundsCount: number;
  description: string;
}

export interface LineupSnapshotPlayer {
  playerId: number;
  nickname: string;
  position: string;
  clubShort: string;
  clubColor: string;
  slotKey: string;
  price: number;
  points: number;
  isCaptain?: boolean;
}

export interface LineupSnapshot {
  roundNumber: number;
  formation: string;
  totalCost: number;
  totalPoints: number;
  clubName: string;
  players: LineupSnapshotPlayer[];
}

export const DEFAULT_CREST: CrestConfig = {
  shape: "shield",
  primaryColor: "#00e676",
  secondaryColor: "#0d1f18",
  pattern: "diagonal",
  icon: "star",
  abbr: "FPR",
};

export const DEFAULT_JERSEY: JerseyConfig = {
  primaryColor: "#00c864",
  secondaryColor: "#0f172a",
  accentColor: "#ffffff",
  pattern: "stripes",
  collar: "vneck",
  numberColor: "#ffffff",
};

// 1. USERS
export const users = pgTable("users", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  role: text("role").notNull().default("user"), // 'user' | 'admin'
  clubName: text("club_name").notNull().default("Esquadrão FC"),
  avatarUrl: text("avatar_url"),
  bio: text("bio").notNull().default("Técnico competindo no Capelo FC."),
  budget: doublePrecision("budget").notNull().default(100.0),
  xp: integer("xp").notNull().default(0),
  level: integer("level").notNull().default(1),
  activeTitle: text("active_title").notNull().default("Estreante em Campo"),
  unlockedTitles: jsonb("unlocked_titles")
    .$type<string[]>()
    .notNull()
    .default(["Estreante em Campo"]),
  activeFrame: text("active_frame").notNull().default("emerald"), // emerald | gold | cyan | violet | flame
  unlockedFrames: jsonb("unlocked_frames")
    .$type<string[]>()
    .notNull()
    .default(["emerald"]),
  themeAccent: text("theme_accent").notNull().default("emerald"), // emerald | cyan | gold | violet
  crestConfig: jsonb("crest_config").$type<CrestConfig>().notNull().default(DEFAULT_CREST),
  jerseyConfig: jsonb("jersey_config").$type<JerseyConfig>().notNull().default(DEFAULT_JERSEY),
  x1Wins: integer("x1_wins").notNull().default(0),
  x1Losses: integer("x1_losses").notNull().default(0),
  x1Draws: integer("x1_draws").notNull().default(0),
  predictionPoints: integer("prediction_points").notNull().default(0),
  isSuspended: boolean("is_suspended").notNull().default(false),
  resetToken: text("reset_token"),
  resetTokenExpiry: timestamp("reset_token_expiry"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// 2. CLUBS
export const clubs = pgTable("clubs", {
  id: serial("id").primaryKey(),
  name: text("name").notNull().unique(),
  shortName: varchar("short_name", { length: 5 }).notNull().unique(),
  city: text("city").notNull().default("Brasil"),
  stadium: text("stadium").notNull().default("Arena Nacional"),
  primaryColor: text("primary_color").notNull().default("#00e676"),
  secondaryColor: text("secondary_color").notNull().default("#ffffff"),
  strengthAttack: integer("strength_attack").notNull().default(75),
  strengthDefense: integer("strength_defense").notNull().default(75),
  wins: integer("wins").notNull().default(0),
  draws: integer("draws").notNull().default(0),
  losses: integer("losses").notNull().default(0),
  goalsFor: integer("goals_for").notNull().default(0),
  goalsAgainst: integer("goals_against").notNull().default(0),
  externalId: text("external_id"),
  isDemo: boolean("is_demo").notNull().default(true),
  logoUrl: text("logo_url"),
  leagueId: integer("league_id").default(71),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// 3. PLAYERS & COACHES
export const players = pgTable("players", {
  id: serial("id").primaryKey(),
  clubId: integer("club_id")
    .notNull()
    .references(() => clubs.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  nickname: text("nickname").notNull(),
  position: varchar("position", { length: 4 }).notNull(), // GOL | LAT | ZAG | MEI | ATA | TEC
  status: text("status").notNull().default("provavel"), // provavel | duvida | suspenso | lesionado
  photoUrl: text("photo_url"),
  shirtNumber: integer("shirt_number").notNull().default(10),
  price: doublePrecision("price").notNull().default(8.0),
  previousPrice: doublePrecision("previous_price").notNull().default(8.0),
  priceVariation: doublePrecision("price_variation").notNull().default(0.0),
  avgPoints: doublePrecision("avg_points").notNull().default(0.0),
  lastPoints: doublePrecision("last_points").notNull().default(0.0),
  totalPoints: doublePrecision("total_points").notNull().default(0.0),
  gamesPlayed: integer("games_played").notNull().default(0),
  tacticalStyle: text("tactical_style"), // ofensivo | equilibrado | defensivo (for TEC)
  coachBonusDesc: text("coach_bonus_desc"),
  coachBonusCap: doublePrecision("coach_bonus_cap").notNull().default(2.0),
  statsSummary: jsonb("stats_summary")
    .$type<PlayerStatsSummary>()
    .notNull()
    .default({
      goals: 0,
      assists: 0,
      shotsSaved: 0,
      tackles: 0,
      saves: 0,
      penaltiesSaved: 0,
      goalsConceded: 0,
      yellowCards: 0,
      redCards: 0,
      fouls: 0,
    }),
  externalId: text("external_id"),
  isDemo: boolean("is_demo").notNull().default(true),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// 4. PLAYER PRICE HISTORY
export const playerPriceHistory = pgTable(
  "player_price_history",
  {
    id: serial("id").primaryKey(),
    playerId: integer("player_id")
      .notNull()
      .references(() => players.id, { onDelete: "cascade" }),
    roundNumber: integer("round_number").notNull(),
    price: doublePrecision("price").notNull(),
    points: doublePrecision("points").notNull().default(0),
    variation: doublePrecision("variation").notNull().default(0),
    recordedAt: timestamp("recorded_at").defaultNow().notNull(),
  },
  (table) => [uniqueIndex("player_price_round_idx").on(table.playerId, table.roundNumber)]
);

// 5. ROUNDS
export const rounds = pgTable("rounds", {
  id: serial("id").primaryKey(),
  number: integer("number").notNull().unique(),
  season: integer("season").notNull().default(2025),
  name: text("name").notNull(),
  monthLabel: text("month_label").notNull().default("Maio"),
  status: text("status").notNull().default("open"), // open | closed | live | finished
  marketClosesAt: timestamp("market_closes_at").notNull(),
  startedAt: timestamp("started_at"),
  finishedAt: timestamp("finished_at"),
  autoCloseEnabled: boolean("auto_close_enabled").notNull().default(true),
  isDemo: boolean("is_demo").notNull().default(true),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// 6. MATCHES
export const matches = pgTable("matches", {
  id: serial("id").primaryKey(),
  roundId: integer("round_id")
    .notNull()
    .references(() => rounds.id, { onDelete: "cascade" }),
  homeClubId: integer("home_club_id")
    .notNull()
    .references(() => clubs.id, { onDelete: "cascade" }),
  awayClubId: integer("away_club_id")
    .notNull()
    .references(() => clubs.id, { onDelete: "cascade" }),
  homeScore: integer("home_score").notNull().default(0),
  awayScore: integer("away_score").notNull().default(0),
  kickoffAt: timestamp("kickoff_at").notNull(),
  stadium: text("stadium").notNull(),
  status: text("status").notNull().default("scheduled"), // scheduled | live | finished
  minute: integer("minute").notNull().default(0),
  lineupConfirmed: boolean("lineup_confirmed").notNull().default(false),
  externalId: text("external_id"),
  isDemo: boolean("is_demo").notNull().default(true),
});

// 7. PLAYER ROUND STATS (Official Scoring Scouts)
export const playerRoundStats = pgTable(
  "player_round_stats",
  {
    id: serial("id").primaryKey(),
    playerId: integer("player_id")
      .notNull()
      .references(() => players.id, { onDelete: "cascade" }),
    roundId: integer("round_id")
      .notNull()
      .references(() => rounds.id, { onDelete: "cascade" }),
    matchId: integer("match_id").references(() => matches.id, { onDelete: "set null" }),
    goals: integer("goals").notNull().default(0),
    assists: integer("assists").notNull().default(0),
    shotsSaved: integer("shots_saved").notNull().default(0),
    tackles: integer("tackles").notNull().default(0),
    saves: integer("saves").notNull().default(0),
    penaltiesSaved: integer("penalties_saved").notNull().default(0),
    goalsConceded: integer("goals_conceded").notNull().default(0),
    yellowCards: integer("yellow_cards").notNull().default(0),
    redCards: integer("red_cards").notNull().default(0),
    fouls: integer("fouls").notNull().default(0),
    adminAdjustment: doublePrecision("admin_adjustment").notNull().default(0),
    adminNote: text("admin_note"),
    calculatedPoints: doublePrecision("calculated_points").notNull().default(0),
    isProvisional: boolean("is_provisional").notNull().default(false),
    scoredAt: timestamp("scored_at").defaultNow(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => [uniqueIndex("player_round_stats_idx").on(table.playerId, table.roundId)]
);

// 8. LIVE MATCH EVENTS
export const matchEvents = pgTable("match_events", {
  id: serial("id").primaryKey(),
  matchId: integer("match_id")
    .notNull()
    .references(() => matches.id, { onDelete: "cascade" }),
  roundId: integer("round_id")
    .notNull()
    .references(() => rounds.id, { onDelete: "cascade" }),
  playerId: integer("player_id").references(() => players.id, { onDelete: "set null" }),
  clubId: integer("club_id")
    .notNull()
    .references(() => clubs.id, { onDelete: "cascade" }),
  eventType: text("event_type").notNull(), // goal | assist | yellow_card | red_card | save | penalty_saved | tackle | shot_saved | foul | kickoff | fulltime
  minute: integer("minute").notNull().default(1),
  description: text("description").notNull(),
  pointsDelta: doublePrecision("points_delta").notNull().default(0),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// 9. USER LINEUPS
export const lineups = pgTable(
  "lineups",
  {
    id: serial("id").primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    roundId: integer("round_id")
      .notNull()
      .references(() => rounds.id, { onDelete: "cascade" }),
    formation: text("formation").notNull().default("4-3-3"),
    captainPlayerId: integer("captain_player_id").references(() => players.id, {
      onDelete: "set null",
    }),
    totalCost: doublePrecision("total_cost").notNull().default(0),
    coachBonusPoints: doublePrecision("coach_bonus_points").notNull().default(0),
    totalPoints: doublePrecision("total_points").notNull().default(0),
    isLocked: boolean("is_locked").notNull().default(false),
    savedAt: timestamp("saved_at").defaultNow().notNull(),
  },
  (table) => [uniqueIndex("user_round_lineup_idx").on(table.userId, table.roundId)]
);

// 10. LINEUP PLAYERS
export const lineupPlayers = pgTable(
  "lineup_players",
  {
    id: serial("id").primaryKey(),
    lineupId: integer("lineup_id")
      .notNull()
      .references(() => lineups.id, { onDelete: "cascade" }),
    playerId: integer("player_id")
      .notNull()
      .references(() => players.id, { onDelete: "cascade" }),
    slotKey: text("slot_key").notNull(),
    purchasePrice: doublePrecision("purchase_price").notNull().default(0),
  },
  (table) => [uniqueIndex("lineup_slot_idx").on(table.lineupId, table.slotKey)]
);

// 11. LEAGUES
export const leagues = pgTable("leagues", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  description: text("description").notNull().default(""),
  ownerId: uuid("owner_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  type: text("type").notNull().default("public"), // public | private
  inviteCode: varchar("invite_code", { length: 16 }).notNull().unique(),
  badgeColor: text("badge_color").notNull().default("#00e676"),
  season: integer("season").notNull().default(2025),
  isOfficial: boolean("is_official").notNull().default(false),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// 12. LEAGUE MEMBERS
export const leagueMembers = pgTable(
  "league_members",
  {
    id: serial("id").primaryKey(),
    leagueId: integer("league_id")
      .notNull()
      .references(() => leagues.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    joinedAt: timestamp("joined_at").defaultNow().notNull(),
  },
  (table) => [uniqueIndex("league_member_idx").on(table.leagueId, table.userId)]
);

// 13. LEAGUE CHAMPIONS / HALL OF FAME
export const leagueChampions = pgTable("league_champions", {
  id: serial("id").primaryKey(),
  leagueId: integer("league_id").references(() => leagues.id, { onDelete: "set null" }),
  leagueName: text("league_name").notNull(),
  season: integer("season").notNull(),
  winnerName: text("winner_name").notNull(),
  winnerClub: text("winner_club").notNull(),
  winnerUserId: uuid("winner_user_id").references(() => users.id, { onDelete: "set null" }),
  totalPoints: doublePrecision("total_points").notNull(),
  category: text("category").notNull().default("season"), // season | league | round_record | x1_king | oracle
  badgeLabel: text("badge_label").notNull().default("Campeão"),
  isDemo: boolean("is_demo").notNull().default(true),
});

// 14. X1 CHALLENGES (Head-to-Head Mode)
export const x1Challenges = pgTable("x1_challenges", {
  id: serial("id").primaryKey(),
  challengerId: uuid("challenger_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  opponentId: uuid("opponent_id").references(() => users.id, { onDelete: "set null" }),
  roundId: integer("round_id")
    .notNull()
    .references(() => rounds.id, { onDelete: "cascade" }),
  status: text("status").notNull().default("pending"), // pending | accepted | declined | finished | cancelled
  rewardCoins: doublePrecision("reward_coins").notNull().default(5.0),
  rewardXp: integer("reward_xp").notNull().default(150),
  challengerScore: doublePrecision("challenger_score").notNull().default(0),
  opponentScore: doublePrecision("opponent_score").notNull().default(0),
  winnerId: uuid("winner_id").references(() => users.id, { onDelete: "set null" }),
  inviteCode: varchar("invite_code", { length: 16 }).notNull().unique(),
  message: text("message").default("Aceita o duelo nesta rodada?"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// 15. COLLECTIBLE CARDS (100% Cosmetic — Zero Gameplay Stat Advantage)
export const cards = pgTable("cards", {
  id: serial("id").primaryKey(),
  playerId: integer("player_id").references(() => players.id, { onDelete: "set null" }),
  title: text("title").notNull(),
  subtitle: text("subtitle").notNull(),
  position: varchar("position", { length: 4 }).notNull(),
  clubLabel: text("club_label").notNull(),
  rarity: text("rarity").notNull().default("comum"), // comum | rara | epica | lendaria
  isHistoric: boolean("is_historic").notNull().default(false),
  ratingDisplay: integer("rating_display").notNull().default(80),
  imageUrl: text("image_url"),
  accentColor: text("accent_color").notNull().default("#00e676"),
  lore: text("lore").notNull().default(""),
  isDemo: boolean("is_demo").notNull().default(true),
});

// 16. USER CARD ALBUM
export const userCards = pgTable(
  "user_cards",
  {
    id: serial("id").primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    cardId: integer("card_id")
      .notNull()
      .references(() => cards.id, { onDelete: "cascade" }),
    visualTier: integer("visual_tier").notNull().default(1), // 1 Base | 2 Foil | 3 Prismática
    copies: integer("copies").notNull().default(1),
    forTrade: boolean("for_trade").notNull().default(false),
    acquiredAt: timestamp("acquired_at").defaultNow().notNull(),
  },
  (table) => [uniqueIndex("user_card_unique_idx").on(table.userId, table.cardId)]
);

// 17. CARD TRADES
export const cardTrades = pgTable("card_trades", {
  id: serial("id").primaryKey(),
  senderId: uuid("sender_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  receiverId: uuid("receiver_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  senderUserCardId: integer("sender_user_card_id")
    .notNull()
    .references(() => userCards.id, { onDelete: "cascade" }),
  receiverUserCardId: integer("receiver_user_card_id")
    .notNull()
    .references(() => userCards.id, { onDelete: "cascade" }),
  status: text("status").notNull().default("pending"), // pending | accepted | declined | cancelled
  note: text("note").default(""),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// 18. PREDICTIONS (Modo Palpites — Virtual Only, Zero Monetary Value)
export const predictions = pgTable(
  "predictions",
  {
    id: serial("id").primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    matchId: integer("match_id")
      .notNull()
      .references(() => matches.id, { onDelete: "cascade" }),
    roundId: integer("round_id")
      .notNull()
      .references(() => rounds.id, { onDelete: "cascade" }),
    predictedHome: integer("predicted_home").notNull(),
    predictedAway: integer("predicted_away").notNull(),
    predictedWinner: text("predicted_winner").notNull(), // home | draw | away
    predictedTotalGoals: text("predicted_total_goals").notNull(), // under_2_5 | over_2_5
    virtualBonusCoins: doublePrecision("virtual_bonus_coins").notNull().default(0),
    pointsEarned: integer("points_earned").notNull().default(0),
    isScored: boolean("is_scored").notNull().default(false),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [uniqueIndex("user_match_prediction_idx").on(table.userId, table.matchId)]
);

// 19. MISSIONS & ACHIEVEMENTS
export const missions = pgTable("missions", {
  id: serial("id").primaryKey(),
  code: varchar("code", { length: 48 }).notNull().unique(),
  title: text("title").notNull(),
  description: text("description").notNull(),
  type: text("type").notNull().default("daily"), // daily | weekly | special
  targetCount: integer("target_count").notNull().default(1),
  rewardXp: integer("reward_xp").notNull().default(100),
  rewardCoins: doublePrecision("reward_coins").notNull().default(2.0),
  badgeIcon: text("badge_icon").notNull().default("trophy"),
  unlockTitle: text("unlock_title"),
  unlockFrame: text("unlock_frame"),
});

export const userMissions = pgTable(
  "user_missions",
  {
    id: serial("id").primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    missionId: integer("mission_id")
      .notNull()
      .references(() => missions.id, { onDelete: "cascade" }),
    progress: integer("progress").notNull().default(0),
    completed: boolean("completed").notNull().default(false),
    claimed: boolean("claimed").notNull().default(false),
    completedAt: timestamp("completed_at"),
  },
  (table) => [uniqueIndex("user_mission_idx").on(table.userId, table.missionId)]
);

// 20. SOCIAL NETWORK
export const socialPosts = pgTable("social_posts", {
  id: serial("id").primaryKey(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  content: text("content").notNull(),
  groupId: integer("group_id"),
  lineupSnapshot: jsonb("lineup_snapshot").$type<LineupSnapshot | null>(),
  likesCount: integer("likes_count").notNull().default(0),
  commentsCount: integer("comments_count").notNull().default(0),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const socialLikes = pgTable(
  "social_likes",
  {
    id: serial("id").primaryKey(),
    postId: integer("post_id")
      .notNull()
      .references(() => socialPosts.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [uniqueIndex("social_like_idx").on(table.postId, table.userId)]
);

export const socialComments = pgTable("social_comments", {
  id: serial("id").primaryKey(),
  postId: integer("post_id")
    .notNull()
    .references(() => socialPosts.id, { onDelete: "cascade" }),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  content: text("content").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const userFollows = pgTable(
  "user_follows",
  {
    id: serial("id").primaryKey(),
    followerId: uuid("follower_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    followingId: uuid("following_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [uniqueIndex("user_follow_idx").on(table.followerId, table.followingId)]
);

export const friendGroups = pgTable("friend_groups", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  description: text("description").notNull().default(""),
  ownerId: uuid("owner_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  inviteCode: varchar("invite_code", { length: 16 }).notNull().unique(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const friendGroupMembers = pgTable(
  "friend_group_members",
  {
    id: serial("id").primaryKey(),
    groupId: integer("group_id")
      .notNull()
      .references(() => friendGroups.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    joinedAt: timestamp("joined_at").defaultNow().notNull(),
  },
  (table) => [uniqueIndex("friend_group_member_idx").on(table.groupId, table.userId)]
);

// 21. CUSTOM TOURNAMENTS
export const tournaments = pgTable("tournaments", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  format: text("format").notNull().default("knockout"), // knockout | groups | league_season
  ownerId: uuid("owner_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  inviteCode: varchar("invite_code", { length: 16 }).notNull().unique(),
  status: text("status").notNull().default("open"), // open | active | finished
  rules: jsonb("rules")
    .$type<TournamentRules>()
    .notNull()
    .default({
      maxTeams: 8,
      tiebreaker: "total_points",
      captainMultiplier: 1.5,
      virtualPrizeCoins: 15,
      roundsCount: 4,
      description: "Regulamento oficial entre amigos.",
    }),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const tournamentParticipants = pgTable(
  "tournament_participants",
  {
    id: serial("id").primaryKey(),
    tournamentId: integer("tournament_id")
      .notNull()
      .references(() => tournaments.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    groupName: text("group_name").notNull().default("A"),
    seedNumber: integer("seed_number").notNull().default(1),
    points: integer("points").notNull().default(0),
    fantasyScoreTotal: doublePrecision("fantasy_score_total").notNull().default(0),
    wins: integer("wins").notNull().default(0),
    draws: integer("draws").notNull().default(0),
    losses: integer("losses").notNull().default(0),
    eliminated: boolean("eliminated").notNull().default(false),
    joinedAt: timestamp("joined_at").defaultNow().notNull(),
  },
  (table) => [uniqueIndex("tournament_participant_idx").on(table.tournamentId, table.userId)]
);

export const tournamentFixtures = pgTable("tournament_fixtures", {
  id: serial("id").primaryKey(),
  tournamentId: integer("tournament_id")
    .notNull()
    .references(() => tournaments.id, { onDelete: "cascade" }),
  stage: text("stage").notNull(), // 'Quartas' | 'Semifinal' | 'Final' | 'Grupo A' | 'Grupo B' | 'Turno'
  roundNumber: integer("round_number").notNull().default(12),
  homeUserId: uuid("home_user_id").references(() => users.id, { onDelete: "set null" }),
  awayUserId: uuid("away_user_id").references(() => users.id, { onDelete: "set null" }),
  homeScore: doublePrecision("home_score").notNull().default(0),
  awayScore: doublePrecision("away_score").notNull().default(0),
  winnerUserId: uuid("winner_user_id").references(() => users.id, { onDelete: "set null" }),
  status: text("status").notNull().default("scheduled"), // scheduled | finished
});

// 22. SECURITY, AUDIT LOGS & ANTI-ABUSE
export const auditLogs = pgTable("audit_logs", {
  id: serial("id").primaryKey(),
  actorId: uuid("actor_id").references(() => users.id, { onDelete: "set null" }),
  actorEmail: text("actor_email").notNull().default("system"),
  action: text("action").notNull(),
  entityType: text("entity_type").notNull(),
  entityId: text("entity_id").notNull(),
  beforeData: jsonb("before_data"),
  afterData: jsonb("after_data"),
  ipAddress: text("ip_address").default("127.0.0.1"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const securityAlerts = pgTable("security_alerts", {
  id: serial("id").primaryKey(),
  userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
  severity: text("severity").notNull().default("low"), // low | medium | high
  ruleCode: text("rule_code").notNull(),
  description: text("description").notNull(),
  status: text("status").notNull().default("open"), // open | reviewed | dismissed
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// 23. SCORING RULES (editable by admin)
export const scoringRules = pgTable("scoring_rules", {
  id: serial("id").primaryKey(),
  code: varchar("code", { length: 32 }).notNull().unique(),
  label: text("label").notNull(),
  points: doublePrecision("points").notNull(),
  appliesTo: text("applies_to").notNull().default("all"), // all | GOL | DEF | GOL_DEF
  note: text("note"),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
  updatedBy: uuid("updated_by").references(() => users.id, { onDelete: "set null" }),
});

// 24. API SYNC LOG
export const apiSyncLog = pgTable("api_sync_log", {
  id: serial("id").primaryKey(),
  endpoint: text("endpoint").notNull(),
  status: text("status").notNull().default("pending"), // pending | success | error
  itemsProcessed: integer("items_processed").notNull().default(0),
  errorMessage: text("error_message"),
  durationMs: integer("duration_ms"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});
