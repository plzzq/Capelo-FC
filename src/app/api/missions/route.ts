import { NextResponse } from "next/server";
import { db } from "@/db";
import { missions, userMissions, users } from "@/db/schema";
import { and, asc, eq } from "drizzle-orm";
import { getSessionUser, requireUser } from "@/lib/auth";
import { round2 } from "@/lib/scoring";
import { getLevelFromXp } from "@/lib/utils";
import { seedDatabase } from "@/lib/seed";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await seedDatabase(false);
    const [sessionUser, allMissions] = await Promise.all([
      getSessionUser(),
      db.select().from(missions).orderBy(asc(missions.id)),
    ]);

    const userProgress = sessionUser
      ? await db
          .select()
          .from(userMissions)
          .where(eq(userMissions.userId, sessionUser.id))
      : [];
    const progMap = new Map(userProgress.map((p) => [p.missionId, p]));

    const enriched = allMissions.map((m) => {
      const p = progMap.get(m.id);
      return {
        ...m,
        progress: p?.progress ?? 0,
        completed: p?.completed ?? false,
        claimed: p?.claimed ?? false,
        completedAt: p?.completedAt ?? null,
      };
    });

    const levelInfo = getLevelFromXp(sessionUser?.xp ?? 0);

    return NextResponse.json({
      missions: enriched,
      levelInfo,
      xp: sessionUser?.xp ?? 0,
      activeTitle: sessionUser?.activeTitle ?? "Estreante em Campo",
      unlockedTitles: sessionUser?.unlockedTitles ?? ["Estreante em Campo"],
      activeFrame: sessionUser?.activeFrame ?? "emerald",
      unlockedFrames: sessionUser?.unlockedFrames ?? ["emerald"],
    });
  } catch (err) {
    console.error("[missions GET]", err);
    return NextResponse.json({ error: "Erro ao carregar missões." }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const { user, error } = await requireUser();
  if (error) return error;

  try {
    const body = (await req.json()) as { missionId?: number };
    const missionId = Number(body.missionId);
    const [mission] = await db
      .select()
      .from(missions)
      .where(eq(missions.id, missionId))
      .limit(1);
    if (!mission) {
      return NextResponse.json({ error: "Missão não encontrada." }, { status: 404 });
    }

    const [um] = await db
      .select()
      .from(userMissions)
      .where(and(eq(userMissions.userId, user.id), eq(userMissions.missionId, mission.id)))
      .limit(1);

    if (!um || !um.completed) {
      return NextResponse.json({ error: "Missão ainda não concluída." }, { status: 400 });
    }
    if (um.claimed) {
      return NextResponse.json({ error: "Recompensa já resgatada." }, { status: 400 });
    }

    const nextXp = user.xp + mission.rewardXp;
    const nextLevel = getLevelFromXp(nextXp).level;
    const nextBudget = round2(user.budget + mission.rewardCoins);
    const nextTitles =
      mission.unlockTitle && !user.unlockedTitles.includes(mission.unlockTitle)
        ? [...user.unlockedTitles, mission.unlockTitle]
        : user.unlockedTitles;
    const nextFrames =
      mission.unlockFrame && !user.unlockedFrames.includes(mission.unlockFrame)
        ? [...user.unlockedFrames, mission.unlockFrame]
        : user.unlockedFrames;

    await db
      .update(userMissions)
      .set({ claimed: true })
      .where(eq(userMissions.id, um.id));

    await db
      .update(users)
      .set({
        xp: nextXp,
        level: nextLevel,
        budget: nextBudget,
        unlockedTitles: nextTitles,
        unlockedFrames: nextFrames,
      })
      .where(eq(users.id, user.id));

    return NextResponse.json({
      ok: true,
      xp: nextXp,
      level: nextLevel,
      budget: nextBudget,
      unlockedTitle: mission.unlockTitle,
      unlockedFrame: mission.unlockFrame,
      message: `Recompensa resgatada: +${mission.rewardXp} XP e +F$ ${mission.rewardCoins.toFixed(2)}!`,
    });
  } catch (err) {
    console.error("[missions POST]", err);
    return NextResponse.json({ error: "Erro ao resgatar missão." }, { status: 500 });
  }
}
