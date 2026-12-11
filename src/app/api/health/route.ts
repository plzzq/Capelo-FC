import { db } from "@/db";
import { sql } from "drizzle-orm";

export const dynamic = "force-dynamic";

export async function GET() {
  const hasDbUrl = !!process.env.DATABASE_URL;
  const dbUrlPrefix = process.env.DATABASE_URL?.slice(0, 30) ?? "not set";

  try {
    await db.execute(sql`select 1`);
    return Response.json({ ok: true, db: "connected", hasDbUrl });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return Response.json({ ok: false, error: message, hasDbUrl, dbUrlPrefix }, { status: 500 });
  }
}
