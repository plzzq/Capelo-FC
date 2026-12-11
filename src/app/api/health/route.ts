import { pool } from "@/db";

export const dynamic = "force-dynamic";

export async function GET() {
  const hasDbUrl = !!process.env.DATABASE_URL;
  const dbUrlPrefix = process.env.DATABASE_URL?.slice(0, 30) ?? "not set";

  try {
    const client = await pool.connect();
    await client.query("SELECT 1");
    client.release();
    return Response.json({ ok: true, db: "connected", hasDbUrl });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    const code = (err as Record<string, unknown>)?.code ?? "unknown";
    return Response.json({ ok: false, error: message, code, hasDbUrl, dbUrlPrefix }, { status: 500 });
  }
}

// build: 2026-12-11 20:13:37
// rebuild 20:15:31
