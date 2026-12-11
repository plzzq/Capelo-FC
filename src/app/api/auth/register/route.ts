import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { users, leagues, leagueMembers, DEFAULT_CREST } from "@/db/schema";
import { eq } from "drizzle-orm";
import { createSessionToken, hashPassword, sanitizeUser, setSessionCookie } from "@/lib/auth";
import { checkRateLimit, recordAuditLog } from "@/lib/security";
import { seedDatabase } from "@/lib/seed";

const registerSchema = z.object({
  name: z.string().trim().min(2, "Informe seu nome completo (mín. 2 caracteres).").max(80),
  email: z.string().trim().email("E-mail inválido.").max(120),
  password: z.string().min(6, "A senha deve ter pelo menos 6 caracteres.").max(100),
  clubName: z.string().trim().min(2, "Nome do clube muito curto.").max(48).optional(),
});

export async function POST(req: Request) {
  try {
    await seedDatabase(false);
    const ip = req.headers.get("x-forwarded-for") || "local";
    const limit = checkRateLimit(`register:${ip}`, 15, 60_000);
    if (!limit.allowed) {
      return NextResponse.json(
        { error: "Muitas tentativas de cadastro. Aguarde um minuto." },
        { status: 429 }
      );
    }

    const body = await req.json();
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Dados inválidos." },
        { status: 400 }
      );
    }

    const email = parsed.data.email.toLowerCase();
    const [existing] = await db.select({ id: users.id }).from(users).where(eq(users.email, email)).limit(1);
    if (existing) {
      return NextResponse.json(
        { error: "Já existe uma conta cadastrada com este e-mail." },
        { status: 409 }
      );
    }

    const clubName = parsed.data.clubName?.trim() || `${parsed.data.name.split(" ")[0]} FC`;
    const abbr = clubName
      .replace(/[^A-Za-z0-9]/g, "")
      .slice(0, 3)
      .toUpperCase()
      .padEnd(3, "X");

    const passwordHash = await hashPassword(parsed.data.password);
    const [created] = await db
      .insert(users)
      .values({
        name: parsed.data.name,
        email,
        passwordHash,
        clubName,
        role: "user",
        budget: 100.0, // Every new manager starts with exactly F$ 100,00
        crestConfig: { ...DEFAULT_CREST, abbr },
      })
      .returning();

    // Auto-enroll in Official Public League if present
    const [official] = await db
      .select({ id: leagues.id })
      .from(leagues)
      .where(eq(leagues.isOfficial, true))
      .limit(1);
    if (official) {
      await db
        .insert(leagueMembers)
        .values({ leagueId: official.id, userId: created.id })
        .onConflictDoNothing();
    }

    const token = await createSessionToken({
      userId: created.id,
      role: created.role,
      email: created.email,
    });
    await setSessionCookie(token);

    await recordAuditLog({
      actorId: created.id,
      actorEmail: created.email,
      action: "USER_REGISTERED",
      entityType: "user",
      entityId: created.id,
      afterData: { clubName, initialBudget: 100.0 },
      ipAddress: ip,
    });

    return NextResponse.json({ user: sanitizeUser(created) }, { status: 201 });
  } catch (err) {
    console.error("[register]", err);
    return NextResponse.json({ error: "Erro ao criar conta." }, { status: 500 });
  }
}
