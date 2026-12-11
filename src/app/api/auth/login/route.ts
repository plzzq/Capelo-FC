import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { users } from "@/db/schema";
import { eq } from "drizzle-orm";
import { createSessionToken, sanitizeUser, setSessionCookie, verifyPassword } from "@/lib/auth";
import { checkRateLimit, recordSecurityAlert } from "@/lib/security";
import { seedDatabase } from "@/lib/seed";

const loginSchema = z.object({
  email: z.string().trim().email("E-mail inválido."),
  password: z.string().min(1, "Informe sua senha."),
});

export async function POST(req: Request) {
  try {
    await seedDatabase(false);
    const body = await req.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Credenciais inválidas." },
        { status: 400 }
      );
    }

    const email = parsed.data.email.toLowerCase();
    const ip = req.headers.get("x-forwarded-for") || "local";
    const rate = checkRateLimit(`login:${email}:${ip}`, 10, 5 * 60_000);
    if (!rate.allowed) {
      await recordSecurityAlert({
        severity: "medium",
        ruleCode: "LOGIN_RATE_LIMIT",
        description: `Múltiplas tentativas de login bloqueadas para ${email} (IP: ${ip}).`,
      });
      return NextResponse.json(
        { error: "Muitas tentativas de acesso. Tente novamente em alguns minutos." },
        { status: 429 }
      );
    }

    const [user] = await db.select().from(users).where(eq(users.email, email)).limit(1);
    if (!user) {
      return NextResponse.json({ error: "E-mail ou senha incorretos." }, { status: 401 });
    }

    if (user.isSuspended) {
      return NextResponse.json(
        { error: "Esta conta está temporariamente suspensa pela administração." },
        { status: 403 }
      );
    }

    const valid = await verifyPassword(parsed.data.password, user.passwordHash);
    if (!valid) {
      return NextResponse.json({ error: "E-mail ou senha incorretos." }, { status: 401 });
    }

    const token = await createSessionToken({
      userId: user.id,
      role: user.role,
      email: user.email,
    });
    await setSessionCookie(token);

    return NextResponse.json({ user: sanitizeUser(user) });
  } catch (err) {
    console.error("[login]", err);
    return NextResponse.json({ error: "Erro ao autenticar." }, { status: 500 });
  }
}
