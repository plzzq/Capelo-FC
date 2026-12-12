import { NextResponse } from "next/server";
import { db } from "@/db";
import { clubs } from "@/db/schema";
import { eq } from "drizzle-orm";
import { requireAdmin } from "@/lib/auth";
import { getClubLogo } from "@/lib/club-logos";

export const dynamic = "force-dynamic";

export async function POST() {
  const { error } = await requireAdmin();
  if (error) return error;

  const allClubs = await db.select({ id: clubs.id, name: clubs.name }).from(clubs);

  let updated = 0;
  for (const club of allClubs) {
    const logoUrl = getClubLogo(club.name);
    if (logoUrl) {
      await db.update(clubs).set({ logoUrl }).where(eq(clubs.id, club.id));
      updated++;
    }
  }

  return NextResponse.json({ ok: true, updated, total: allClubs.length });
}
