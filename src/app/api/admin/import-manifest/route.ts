import { NextResponse } from "next/server";
import { db } from "@/db";
import { clubs, players } from "@/db/schema";
import { eq, inArray } from "drizzle-orm";
import { requireAdmin } from "@/lib/auth";
import clubesData from "../../../../../public/manifest-clubes.json";
import jogadoresData from "../../../../../public/manifest-jogadores.json";

function mapPosition(pos: string): string {
  switch (pos) {
    case "Goalkeeper": return "GOL";
    case "Defender": return "ZAG";
    case "Midfielder": return "MEI";
    case "Attacker": return "ATA";
    default: return "MEI";
  }
}

const BATCH_SIZE = 50;

export async function POST() {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  const rawClubs = clubesData as Array<{ external_id: string; name: string; logo_url: string }>;
  const rawPlayers = jogadoresData as Array<{
    external_id: string;
    name: string;
    photo_url: string;
    team: string;
    team_external_id: string;
    position: string;
  }>;

  // --- 1. Bulk upsert clubs (single query) ---
  // clubs.name has a unique constraint, so we can conflict on it
  await db
    .insert(clubs)
    .values(
      rawClubs.map((c) => ({
        name: c.name,
        shortName: c.name.substring(0, 5).toUpperCase(),
        externalId: c.external_id,
        logoUrl: c.logo_url,
        isDemo: false,
      }))
    )
    .onConflictDoUpdate({
      target: clubs.name,
      set: {
        logoUrl: clubs.logoUrl,
        externalId: clubs.externalId,
        isDemo: false,
      },
    });

  // --- 2. Build club map externalId -> id ---
  const allClubs = await db
    .select({ id: clubs.id, externalId: clubs.externalId })
    .from(clubs);
  const clubMap = new Map(
    allClubs.filter((c) => c.externalId).map((c) => [c.externalId!, c.id])
  );

  // --- 3. Separate players into new vs existing ---
  const externalIds = rawPlayers
    .map((p) => p.external_id)
    .filter(Boolean);

  // Fetch all existing players by externalId in one query
  const existingRows = await db
    .select({ id: players.id, externalId: players.externalId })
    .from(players)
    .where(inArray(players.externalId, externalIds));

  const existingExternalIds = new Set(
    existingRows.filter((r) => r.externalId).map((r) => r.externalId!)
  );

  const toInsert: typeof rawPlayers = [];
  const toUpdate: typeof rawPlayers = [];

  for (const p of rawPlayers) {
    if (!clubMap.get(p.team_external_id)) continue; // skip if club not found
    if (existingExternalIds.has(p.external_id)) {
      toUpdate.push(p);
    } else {
      toInsert.push(p);
    }
  }

  // --- 4. Bulk insert new players in batches of 50 ---
  for (let i = 0; i < toInsert.length; i += BATCH_SIZE) {
    const batch = toInsert.slice(i, i + BATCH_SIZE);
    await db.insert(players).values(
      batch.map((p) => ({
        name: p.name,
        nickname: p.name,
        position: mapPosition(p.position),
        photoUrl: p.photo_url,
        clubId: clubMap.get(p.team_external_id)!,
        externalId: p.external_id,
        isDemo: false,
      }))
    );
  }

  // --- 5. Update existing players in parallel batches of 50 ---
  for (let i = 0; i < toUpdate.length; i += BATCH_SIZE) {
    const batch = toUpdate.slice(i, i + BATCH_SIZE);
    await Promise.all(
      batch.map((p) =>
        db
          .update(players)
          .set({
            name: p.name,
            nickname: p.name,
            photoUrl: p.photo_url,
            isDemo: false,
            position: mapPosition(p.position),
            clubId: clubMap.get(p.team_external_id)!,
          })
          .where(eq(players.externalId, p.external_id))
      )
    );
  }

  return NextResponse.json({
    ok: true,
    clubs: rawClubs.length,
    players: toInsert.length + toUpdate.length,
    inserted: toInsert.length,
    updated: toUpdate.length,
  });
}
