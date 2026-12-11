import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { users } from "@/db/schema";
import { eq } from "drizzle-orm";
import { hashPassword } from "@/lib/auth";
import { generateCode } from "@/lib/utils";
import { recordAuditLog } from "@/lib/security";

const requestSchema = z.object({
  step: z.literal("request"),
  email: z.string().trim().email("E-mail inválido."),
});

const confirmSchema = z.object({
  step: z.literal("confirm"),
  email: z.string().trim().email("E-mail inválido."),
  token: z.string().trim().min(4, "Código inválido."),
  newPassword: z.string().min(6, "A nova senha deve ter no mínimo 6 caracteres."),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();

    if (body?.step === "request") {
      const parsed = requestSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json({ error: parsed.error.issues[0]?.message }, { status: 400 });
      }
      const email = parsed.data.email.toLowerCase();
      const [user] = await db.select({ id: users.id }).from(users).where(eq(users.email, email)).limit(1);
      if (!user) {
        return NextResponse.json(
          { error: "Nenhuma conta encontrada para este e-mail." },
          { status: 404 }
        );
      }

      const code = generateCode("FP-", 6);
      const expiry = new Date(Date.now() + 20 * 60_000);
      await db
        .update(users)
        .set({ resetToken: code, resetTokenExpiry: expiry })
        .where(eq(users.id, user.id));

      return NextResponse.json({
        ok: true,
        message:
          "Código de recuperação gerado com validade de 20 minutos. (Em ambiente de demonstração sem SMTP, o código é exibido abaixo.)",
        demoResetCode: code,
      });
    }

    const parsed = confirmSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Dados inválidos." }, { status: 400 });
    }

    const email = parsed.data.email.toLowerCase();
    const [user] = await db.select().from(users).where(eq(users.email, email)).limit(1);
    if (
      !user ||
      !user.resetToken ||
      user.resetToken.toUpperCase() !== parsed.data.token.toUpperCase() ||
      !user.resetTokenExpiry ||
      new Date(user.resetTokenExpiry) < new Date()
    ) {
      return NextResponse.json(
        { error: "Código de recuperação inválido ou expirado." },
        { status: 400 }
      );
    }

    const passwordHash = await hashPassword(parsed.data.newPassword);
    await db
      .update(users)
      .set({
        passwordHash,
        resetToken: null,
        resetTokenExpiry: null,
        updatedAt: new Date(),
      })
      .where(eq(users.id, user.id));

    await recordAuditLog({
      actorId: user.id,
      actorEmail: user.email,
      action: "PASSWORD_RESET",
      entityType: "user",
      entityId: user.id,
    });

    return NextResponse.json({ ok: true, message: "Senha redefinida com sucesso! Você já pode entrar." });
  } catch (err) {
    console.error("[reset-password]", err);
    return NextResponse.json({ error: "Erro ao recuperar senha." }, { status: 500 });
  }
}
