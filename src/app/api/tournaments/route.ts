import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import {
  tournamentFixtures,
  tournamentParticipants,
  tournaments,
  users,
} from "@/db/schema";
import { asc, desc, eq } from "drizzle-orm";
import { getSessionUser, requireUser } from "@/lib/auth";
import { getActiveRound } from "@/lib/market-guard";
import { generateCode } from "@/lib/utils";
import { seedDatabase } from "@/lib/seed";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await seedDatabase(false);
    const [sessionUser, allTournaments, allParticipants, allFixtures, allUsers] =
      await Promise.all([
        getSessionUser(),
        db.select().from(tournaments).orderBy(desc(tournaments.createdAt)),
        db.select().from(tournamentParticipants).orderBy(desc(tournamentParticipants.points), desc(tournamentParticipants.fantasyScoreTotal)),
        db.select().from(tournamentFixtures).orderBy(asc(tournamentFixtures.id)),
        db
          .select({
            id: users.id,
            name: users.name,
            clubName: users.clubName,
            crestConfig: users.crestConfig,
          })
          .from(users),
      ]);

    const userMap = new Map(allUsers.map((u) => [u.id, u]));

    const enriched = allTournaments.map((t) => {
      const participants = allParticipants
        .filter((p) => p.tournamentId === t.id)
        .map((p) => ({ ...p, user: userMap.get(p.userId) }));
      const fixtures = allFixtures
        .filter((f) => f.tournamentId === t.id)
        .map((f) => ({
          ...f,
          homeUser: f.homeUserId ? userMap.get(f.homeUserId) : null,
          awayUser: f.awayUserId ? userMap.get(f.awayUserId) : null,
          winnerUser: f.winnerUserId ? userMap.get(f.winnerUserId) : null,
        }));
      return {
        ...t,
        owner: userMap.get(t.ownerId),
        participants,
        fixtures,
        isMember: sessionUser ? participants.some((p) => p.userId === sessionUser.id) : false,
        isOwner: sessionUser ? t.ownerId === sessionUser.id || sessionUser.role === "admin" : false,
      };
    });

    return NextResponse.json({ tournaments: enriched });
  } catch (err) {
    console.error("[tournaments GET]", err);
    return NextResponse.json({ error: "Erro ao carregar torneios." }, { status: 500 });
  }
}

const createTournamentSchema = z.object({
  action: z.literal("create"),
  name: z.string().trim().min(3).max(52),
  format: z.enum(["knockout", "groups", "league_season"]),
  maxTeams: z.number().int().min(4).max(32).default(8),
  tiebreaker: z.enum(["total_points", "round_high", "patrimony"]).default("total_points"),
  captainMultiplier: z.number().min(1).max(2).default(1.5),
  virtualPrizeCoins: z.number().min(0).max(50).default(15),
  roundsCount: z.number().int().min(1).max(38).default(4),
  description: z.string().trim().max(200).optional(),
});

export async function POST(req: Request) {
  const { user, error } = await requireUser();
  if (error) return error;

  try {
    const body = await req.json();

    if (body?.action === "create") {
      const parsed = createTournamentSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Dados inválidos." }, { status: 400 });
      }
      const d = parsed.data;
      const [created] = await db
        .insert(tournaments)
        .values({
          name: d.name,
          format: d.format,
          ownerId: user.id,
          inviteCode: generateCode("TR", 6),
          status: "open",
          rules: {
            maxTeams: d.maxTeams,
            tiebreaker: d.tiebreaker,
            captainMultiplier: d.captainMultiplier,
            virtualPrizeCoins: d.virtualPrizeCoins,
            roundsCount: d.roundsCount,
            description: d.description || "Torneio personalizado (premiação 100% virtual).",
          },
        })
        .returning();

      await db.insert(tournamentParticipants).values({
        tournamentId: created.id,
        userId: user.id,
        groupName: d.format === "groups" ? "Grupo A" : "CHAVE",
        seedNumber: 1,
      });

      return NextResponse.json({ ok: true, tournament: created }, { status: 201 });
    }

    if (body?.action === "join") {
      const code = body.inviteCode ? String(body.inviteCode).trim().toUpperCase() : null;
      const id = body.tournamentId ? Number(body.tournamentId) : null;
      const [t] = code
        ? await db.select().from(tournaments).where(eq(tournaments.inviteCode, code)).limit(1)
        : id
        ? await db.select().from(tournaments).where(eq(tournaments.id, id)).limit(1)
        : [];
      if (!t) return NextResponse.json({ error: "Torneio não encontrado." }, { status: 404 });

      const current = await db
        .select()
        .from(tournamentParticipants)
        .where(eq(tournamentParticipants.tournamentId, t.id));
      if (current.some((c) => c.userId === user.id)) {
        return NextResponse.json({ ok: true, message: "Você já está inscrito neste torneio." });
      }
      if (current.length >= t.rules.maxTeams) {
        return NextResponse.json({ error: "Torneio atingiu o limite máximo de clubes." }, { status: 400 });
      }

      const nextSeed = current.length + 1;
      const groupName =
        t.format === "groups"
          ? nextSeed % 2 === 1
            ? "Grupo A"
            : "Grupo B"
          : "CHAVE";

      await db.insert(tournamentParticipants).values({
        tournamentId: t.id,
        userId: user.id,
        groupName,
        seedNumber: nextSeed,
      });

      return NextResponse.json({ ok: true, message: `Clube inscrito em ${t.name}!` });
    }

    if (body?.action === "generate_bracket") {
      const tournamentId = Number(body.tournamentId);
      const [t] = await db.select().from(tournaments).where(eq(tournaments.id, tournamentId)).limit(1);
      if (!t) return NextResponse.json({ error: "Torneio não encontrado." }, { status: 404 });
      if (t.ownerId !== user.id && user.role !== "admin") {
        return NextResponse.json({ error: "Apenas o organizador pode gerar chaves." }, { status: 403 });
      }

      const participants = await db
        .select()
        .from(tournamentParticipants)
        .where(eq(tournamentParticipants.tournamentId, t.id));
      if (participants.length < 2) {
        return NextResponse.json({ error: "É necessário ao menos 2 participantes." }, { status: 400 });
      }

      const activeRound = await getActiveRound();
      const rn = activeRound?.number ?? 12;

      await db.delete(tournamentFixtures).where(eq(tournamentFixtures.tournamentId, t.id));
      const newFixtures: Array<typeof tournamentFixtures.$inferInsert> = [];

      if (t.format === "knockout") {
        const stage =
          participants.length <= 2
            ? "Final"
            : participants.length <= 4
            ? "Semifinal"
            : "Quartas";
        for (let i = 0; i < participants.length; i += 2) {
          if (participants[i + 1]) {
            newFixtures.push({
              tournamentId: t.id,
              stage,
              roundNumber: rn,
              homeUserId: participants[i].userId,
              awayUserId: participants[i + 1].userId,
              status: "scheduled",
            });
          }
        }
      } else {
        const groups = Array.from(new Set(participants.map((p) => p.groupName)));
        for (const g of groups) {
          const gp = participants.filter((p) => p.groupName === g);
          for (let i = 0; i < gp.length; i++) {
            for (let j = i + 1; j < gp.length; j++) {
              newFixtures.push({
                tournamentId: t.id,
                stage: t.format === "groups" ? g : "Turno",
                roundNumber: rn + ((i + j) % Math.max(1, t.rules.roundsCount)),
                homeUserId: gp[i].userId,
                awayUserId: gp[j].userId,
                status: "scheduled",
              });
            }
          }
        }
      }

      if (newFixtures.length > 0) {
        await db.insert(tournamentFixtures).values(newFixtures);
      }
      await db.update(tournaments).set({ status: "active" }).where(eq(tournaments.id, t.id));
      return NextResponse.json({
        ok: true,
        message: `${newFixtures.length} confrontos gerados automaticamente!`,
      });
    }

    return NextResponse.json({ error: "Ação inválida." }, { status: 400 });
  } catch (err) {
    console.error("[tournaments POST]", err);
    return NextResponse.json({ error: "Erro ao processar torneio." }, { status: 500 });
  }
}
