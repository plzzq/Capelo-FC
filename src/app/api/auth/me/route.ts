import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { users, lineups, rounds } from "@/db/schema";
import { asc, eq } from "drizzle-orm";
import { getSessionUser, requireUser, sanitizeUser } from "@/lib/auth";
import { getActiveRound, getUserPatrimony } from "@/lib/market-guard";
import { getFootballProviderStatus } from "@/lib/football-api";
import { trackMissionProgress } from "@/lib/missions";
import { seedDatabase } from "@/lib/seed";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await seedDatabase(false);
    const [user, activeRound] = await Promise.all([getSessionUser(), getActiveRound()]);
    const provider = getFootballProviderStatus();

    if (!user) {
      return NextResponse.json({
        user: null,
        patrimony: null,
        history: [],
        activeRound,
        provider,
      });
    }

    const [patrimony, history] = await Promise.all([
      getUserPatrimony(user.id),
      db
        .select({
          roundNumber: rounds.number,
          roundName: rounds.name,
          status: rounds.status,
          formation: lineups.formation,
          totalCost: lineups.totalCost,
          totalPoints: lineups.totalPoints,
          coachBonusPoints: lineups.coachBonusPoints,
        })
        .from(lineups)
        .innerJoin(rounds, eq(lineups.roundId, rounds.id))
        .where(eq(lineups.userId, user.id))
        .orderBy(asc(rounds.number)),
    ]);

    return NextResponse.json({
      user,
      patrimony,
      history,
      activeRound,
      provider,
    });
  } catch (err) {
    console.error("[auth/me GET]", err);
    return NextResponse.json({ error: "Erro ao carregar sessão." }, { status: 500 });
  }
}

const updateProfileSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  clubName: z.string().trim().min(2).max(48).optional(),
  bio: z.string().trim().max(240).optional(),
  avatarUrl: z.string().max(400_000).nullable().optional(),
  activeTitle: z.string().trim().max(60).optional(),
  activeFrame: z.enum(["emerald", "gold", "cyan", "violet", "flame"]).optional(),
  themeAccent: z.enum(["emerald", "cyan", "gold", "violet"]).optional(),
  crestConfig: z
    .object({
      shape: z.enum(["shield", "hexagon", "circle", "diamond", "classic"]),
      primaryColor: z.string().regex(/^#[0-9a-fA-F]{6}$/),
      secondaryColor: z.string().regex(/^#[0-9a-fA-F]{6}$/),
      pattern: z.enum(["solid", "vertical", "horizontal", "diagonal", "split"]),
      icon: z.enum(["star", "crown", "bolt", "ball", "flame"]),
      abbr: z.string().trim().min(1).max(3),
    })
    .optional(),
  jerseyConfig: z
    .object({
      primaryColor: z.string().regex(/^#[0-9a-fA-F]{6}$/),
      secondaryColor: z.string().regex(/^#[0-9a-fA-F]{6}$/),
      accentColor: z.string().regex(/^#[0-9a-fA-F]{6}$/),
      pattern: z.enum(["solid", "stripes", "hoops", "sash", "sleeves"]),
      collar: z.enum(["round", "vneck"]),
      numberColor: z.string().regex(/^#[0-9a-fA-F]{6}$/),
    })
    .optional(),
});

export async function PATCH(req: Request) {
  const { user, error } = await requireUser();
  if (error) return error;

  try {
    const body = await req.json();
    const parsed = updateProfileSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Dados de perfil inválidos." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const updates: Partial<typeof users.$inferInsert> = { updatedAt: new Date() };
    if (d.name !== undefined) updates.name = d.name;
    if (d.clubName !== undefined) updates.clubName = d.clubName;
    if (d.bio !== undefined) updates.bio = d.bio;
    if (d.avatarUrl !== undefined) {
      // Allow relative app paths, http(s), or small data:image URIs
      if (
        d.avatarUrl === null ||
        d.avatarUrl === "" ||
        d.avatarUrl.startsWith("/images/") ||
        d.avatarUrl.startsWith("https://") ||
        d.avatarUrl.startsWith("data:image/")
      ) {
        updates.avatarUrl = d.avatarUrl || null;
      }
    }
    if (d.activeTitle !== undefined && user.unlockedTitles.includes(d.activeTitle)) {
      updates.activeTitle = d.activeTitle;
    }
    if (d.activeFrame !== undefined && user.unlockedFrames.includes(d.activeFrame)) {
      updates.activeFrame = d.activeFrame;
    }
    if (d.themeAccent !== undefined) updates.themeAccent = d.themeAccent;
    if (d.crestConfig !== undefined) {
      updates.crestConfig = { ...d.crestConfig, abbr: d.crestConfig.abbr.toUpperCase() };
    }
    if (d.jerseyConfig !== undefined) updates.jerseyConfig = d.jerseyConfig;

    const [updated] = await db
      .update(users)
      .set(updates)
      .where(eq(users.id, user.id))
      .returning();

    if (d.crestConfig || d.jerseyConfig || d.themeAccent) {
      await trackMissionProgress(user.id, "CUSTOMIZE_CLUB", 1);
    }

    return NextResponse.json({ user: sanitizeUser(updated) });
  } catch (err) {
    console.error("[auth/me PATCH]", err);
    return NextResponse.json({ error: "Erro ao salvar perfil." }, { status: 500 });
  }
}
