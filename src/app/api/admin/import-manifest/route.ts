import { NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import { db } from "@/db";
import { clubs, players } from "@/db/schema";
import { eq } from "drizzle-orm";
import { requireAdmin } from "@/lib/auth";

function mapPosition(pos: string): string {
  switch (pos) {
    case "Goalkeeper": return "GOL";
    case "Defender": return "ZAG";
    case "Midfielder": return "MEI";
    case "Attacker": return "ATA";
    default: return "MEI";
  }
}

export async function POST() {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  const publicDir = path.join(process.cwd(), "public");

  // Clubs
  const rawClubs = JSON.parse(
    fs.readFileSync(path.join(publicDir, "manifest-clubes.json"), "utf-8")
  ) as Array<{ external_id: string; name: string; logo_url: string }>;

  for (const c of rawClubs) {
    const existing = await db.select({ id: clubs.id }).from(clubs).where(eq(clubs.externalId, c.external_id)).limit(1);
    if (existing.length > 0) {
      await db.update(clubs)
        .set({ name: c.name, logoUrl: c.logo_url, isDemo: false })
        .where(eq(clubs.externalId, c.external_id));
    } else {
      await db.insert(clubs).values({
        name: c.name,
        shortName: c.name.substring(0, 5).toUpperCase(),
        externalId: c.external_id,
        logoUrl: c.logo_url,
        isDemo: false,
      });
    }
  }

  // Build club map external_id -> id
  const allClubs = await db.select({ id: clubs.id, externalId: clubs.externalId }).from(clubs);
  const clubMap = new Map(allClubs.filter(c => c.externalId).map(c => [c.externalId!, c.id]));

  // Players
  const rawPlayers = JSON.parse(
    fs.readFileSync(path.join(publicDir, "manifest-jogadores.json"), "utf-8")
  ) as Array<{ external_id: string; name: string; photo_url: string; team: string; team_external_id: string; position: string }>;

  let playersCount = 0;
  for (const p of rawPlayers) {
    const clubId = clubMap.get(p.team_external_id);
    if (!clubId) continue;
    const position = mapPosition(p.position);
    const existing = await db.select({ id: players.id }).from(players).where(eq(players.externalId, p.external_id)).limit(1);
    if (existing.length > 0) {
      await db.update(players)
        .set({ name: p.name, nickname: p.name, photoUrl: p.photo_url, isDemo: false, position, clubId })
        .where(eq(players.externalId, p.external_id));
    } else {
      await db.insert(players).values({
        name: p.name,
        nickname: p.name,
        position,
        photoUrl: p.photo_url,
        clubId,
        externalId: p.external_id,
        isDemo: false,
      });
    }
    playersCount++;
  }

  return NextResponse.json({ ok: true, clubs: rawClubs.length, players: playersCount });
}
