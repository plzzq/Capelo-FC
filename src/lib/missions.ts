import { db } from "@/db";
import { missions, userMissions } from "@/db/schema";
import { and, eq } from "drizzle-orm";

/**
 * Increments a user's progress on a mission by its unique code.
 */
export async function trackMissionProgress(
  userId: string,
  missionCode: string,
  incrementBy = 1
): Promise<void> {
  try {
    const [mission] = await db
      .select()
      .from(missions)
      .where(eq(missions.code, missionCode))
      .limit(1);
    if (!mission) return;

    const [existing] = await db
      .select()
      .from(userMissions)
      .where(and(eq(userMissions.userId, userId), eq(userMissions.missionId, mission.id)))
      .limit(1);

    if (!existing) {
      const progress = Math.min(mission.targetCount, incrementBy);
      const completed = progress >= mission.targetCount;
      await db.insert(userMissions).values({
        userId,
        missionId: mission.id,
        progress,
        completed,
        claimed: false,
        completedAt: completed ? new Date() : null,
      });
      return;
    }

    if (existing.completed) return;

    const nextProgress = Math.min(mission.targetCount, existing.progress + incrementBy);
    const completed = nextProgress >= mission.targetCount;

    await db
      .update(userMissions)
      .set({
        progress: nextProgress,
        completed,
        completedAt: completed ? new Date() : null,
      })
      .where(eq(userMissions.id, existing.id));
  } catch (err) {
    console.error("[missions] Failed to track progress:", err);
  }
}
