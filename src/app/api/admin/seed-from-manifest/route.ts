import { NextResponse } from "next/server";
import { db } from "@/db";
import { clubs } from "@/db/schema";
import { eq } from "drizzle-orm";

export async function POST() {
  // Check if real data already exists
  const realClubs = await db.select({ id: clubs.id }).from(clubs).where(eq(clubs.isDemo, false)).limit(1);
  if (realClubs.length > 0) {
    return NextResponse.json({ ok: true, skipped: true, reason: "Real data already exists" });
  }

  // Call import-manifest internally
  const baseUrl = process.env.NEXTAUTH_URL || process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  const res = await fetch(`${baseUrl}/api/admin/import-manifest`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
  });
  const data = await res.json();
  return NextResponse.json({ ok: true, skipped: false, ...data });
}
