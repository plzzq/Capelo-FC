import { NextResponse } from "next/server";
import { db } from "@/db";
import { cards, cardTrades, userCards, users } from "@/db/schema";
import { and, desc, eq, ne } from "drizzle-orm";
import { getSessionUser, requireUser } from "@/lib/auth";
import { round2 } from "@/lib/scoring";
import { trackMissionProgress } from "@/lib/missions";
import { seedDatabase } from "@/lib/seed";

export const dynamic = "force-dynamic";

const PACK_COST_COINS = 4.0;
const EVOLVE_COST_COINS = 3.0;

export async function GET() {
  try {
    await seedDatabase(false);
    const [sessionUser, catalog, allUserCards, allUsers] = await Promise.all([
      getSessionUser(),
      db.select().from(cards).orderBy(desc(cards.ratingDisplay)),
      db.select().from(userCards),
      db
        .select({ id: users.id, name: users.name, clubName: users.clubName })
        .from(users),
    ]);

    const cardMap = new Map(catalog.map((c) => [c.id, c]));
    const userMap = new Map(allUsers.map((u) => [u.id, u]));

    const myAlbum = sessionUser
      ? allUserCards
          .filter((uc) => uc.userId === sessionUser.id)
          .map((uc) => ({ ...uc, card: cardMap.get(uc.cardId)! }))
      : [];

    const marketTrades = allUserCards
      .filter((uc) => uc.forTrade && uc.userId !== sessionUser?.id && uc.copies >= 1)
      .map((uc) => ({
        ...uc,
        card: cardMap.get(uc.cardId)!,
        owner: userMap.get(uc.userId)!,
      }));

    let myTrades: Array<{
      id: number;
      status: string;
      note: string | null;
      createdAt: Date;
      isIncoming: boolean;
      sender: { id: string; name: string; clubName: string } | undefined;
      receiver: { id: string; name: string; clubName: string } | undefined;
      senderCard: typeof cards.$inferSelect | undefined;
      receiverCard: typeof cards.$inferSelect | undefined;
    }> = [];

    if (sessionUser) {
      const ucMap = new Map(allUserCards.map((u) => [u.id, u]));
      const rawTrades = await db
        .select()
        .from(cardTrades)
        .orderBy(desc(cardTrades.createdAt))
        .limit(40);
      myTrades = rawTrades
        .filter((t) => t.senderId === sessionUser.id || t.receiverId === sessionUser.id)
        .map((t) => ({
          id: t.id,
          status: t.status,
          note: t.note,
          createdAt: t.createdAt,
          isIncoming: t.receiverId === sessionUser.id,
          sender: userMap.get(t.senderId),
          receiver: userMap.get(t.receiverId),
          senderCard: cardMap.get(ucMap.get(t.senderUserCardId)?.cardId ?? -1),
          receiverCard: cardMap.get(ucMap.get(t.receiverUserCardId)?.cardId ?? -1),
        }));
    }

    return NextResponse.json({
      catalog,
      myAlbum,
      marketTrades,
      myTrades,
      packCost: PACK_COST_COINS,
      evolveCost: EVOLVE_COST_COINS,
      fairPlayNotice:
        "Todas as cartas são 100% colecionáveis e cosméticas. Elas não concedem bônus de pontuação nem alteram estatísticas reais das partidas.",
    });
  } catch (err) {
    console.error("[cards GET]", err);
    return NextResponse.json({ error: "Erro ao carregar álbum de cartas." }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const { user, error } = await requireUser();
  if (error) return error;

  try {
    const body = await req.json();

    if (body?.action === "open_pack") {
      if (user.budget < PACK_COST_COINS) {
        return NextResponse.json(
          { error: `Saldo livre insuficiente. Pacote custa F$ ${PACK_COST_COINS.toFixed(2)}.` },
          { status: 400 }
        );
      }
      const allCards = await db.select().from(cards);
      const byRarity = {
        comum: allCards.filter((c) => c.rarity === "comum"),
        rara: allCards.filter((c) => c.rarity === "rara"),
        epica: allCards.filter((c) => c.rarity === "epica"),
        lendaria: allCards.filter((c) => c.rarity === "lendaria"),
      };

      const pickCard = () => {
        const r = Math.random();
        const pool =
          r < 0.08 && byRarity.lendaria.length
            ? byRarity.lendaria
            : r < 0.28 && byRarity.epica.length
            ? byRarity.epica
            : r < 0.65 && byRarity.rara.length
            ? byRarity.rara
            : byRarity.comum.length
            ? byRarity.comum
            : allCards;
        return pool[Math.floor(Math.random() * pool.length)];
      };

      const pulled = [pickCard(), pickCard(), pickCard()];
      for (const c of pulled) {
        const [existing] = await db
          .select()
          .from(userCards)
          .where(and(eq(userCards.userId, user.id), eq(userCards.cardId, c.id)))
          .limit(1);
        if (existing) {
          await db
            .update(userCards)
            .set({ copies: existing.copies + 1 })
            .where(eq(userCards.id, existing.id));
        } else {
          await db.insert(userCards).values({
            userId: user.id,
            cardId: c.id,
            visualTier: 1,
            copies: 1,
            forTrade: false,
          });
        }
      }

      const newBudget = round2(user.budget - PACK_COST_COINS);
      await db.update(users).set({ budget: newBudget }).where(eq(users.id, user.id));
      await trackMissionProgress(user.id, "OPEN_PACK", 1);

      return NextResponse.json({
        ok: true,
        pulled,
        budget: newBudget,
        message: "Pacote cosmético aberto! 3 cartas adicionadas ao seu álbum.",
      });
    }

    if (body?.action === "evolve") {
      const userCardId = Number(body.userCardId);
      const [uc] = await db
        .select()
        .from(userCards)
        .where(and(eq(userCards.id, userCardId), eq(userCards.userId, user.id)))
        .limit(1);
      if (!uc) return NextResponse.json({ error: "Carta não encontrada." }, { status: 404 });
      if (uc.visualTier >= 3) {
        return NextResponse.json({ error: "Esta carta já atingiu a evolução visual máxima (Prismática)." }, { status: 400 });
      }

      if (uc.copies >= 2) {
        await db
          .update(userCards)
          .set({ visualTier: uc.visualTier + 1, copies: uc.copies - 1 })
          .where(eq(userCards.id, uc.id));
        return NextResponse.json({
          ok: true,
          visualTier: uc.visualTier + 1,
          message: "Carta evoluída visualmente usando 1 cópia repetida!",
        });
      }

      if (user.budget < EVOLVE_COST_COINS) {
        return NextResponse.json(
          { error: `Tenha 1 cópia repetida ou F$ ${EVOLVE_COST_COINS.toFixed(2)} livres para evoluir.` },
          { status: 400 }
        );
      }

      await db
        .update(userCards)
        .set({ visualTier: uc.visualTier + 1 })
        .where(eq(userCards.id, uc.id));
      await db
        .update(users)
        .set({ budget: round2(user.budget - EVOLVE_COST_COINS) })
        .where(eq(users.id, user.id));

      return NextResponse.json({
        ok: true,
        visualTier: uc.visualTier + 1,
        message: "Acabamento visual evoluído com sucesso!",
      });
    }

    if (body?.action === "toggle_trade") {
      const userCardId = Number(body.userCardId);
      const [uc] = await db
        .select()
        .from(userCards)
        .where(and(eq(userCards.id, userCardId), eq(userCards.userId, user.id)))
        .limit(1);
      if (!uc) return NextResponse.json({ error: "Carta não encontrada." }, { status: 404 });
      await db
        .update(userCards)
        .set({ forTrade: !uc.forTrade })
        .where(eq(userCards.id, uc.id));
      return NextResponse.json({ ok: true, forTrade: !uc.forTrade });
    }

    if (body?.action === "propose_trade") {
      const senderUserCardId = Number(body.senderUserCardId);
      const receiverUserCardId = Number(body.receiverUserCardId);
      const [mine] = await db
        .select()
        .from(userCards)
        .where(and(eq(userCards.id, senderUserCardId), eq(userCards.userId, user.id)))
        .limit(1);
      const [theirs] = await db
        .select()
        .from(userCards)
        .where(
          and(
            eq(userCards.id, receiverUserCardId),
            ne(userCards.userId, user.id),
            eq(userCards.forTrade, true)
          )
        )
        .limit(1);
      if (!mine || !theirs) {
        return NextResponse.json({ error: "Cartas indisponíveis para troca." }, { status: 400 });
      }
      await db.insert(cardTrades).values({
        senderId: user.id,
        receiverId: theirs.userId,
        senderUserCardId: mine.id,
        receiverUserCardId: theirs.id,
        note: String(body.note || "Proposta de troca no álbum!").slice(0, 120),
      });
      return NextResponse.json({ ok: true, message: "Proposta de troca enviada!" }, { status: 201 });
    }

    if (body?.action === "respond_trade") {
      const tradeId = Number(body.tradeId);
      const decision = body.decision as "accepted" | "declined" | "cancelled";
      const [trade] = await db
        .select()
        .from(cardTrades)
        .where(eq(cardTrades.id, tradeId))
        .limit(1);
      if (!trade || trade.status !== "pending") {
        return NextResponse.json({ error: "Troca não disponível." }, { status: 404 });
      }
      if (decision === "cancelled" && trade.senderId !== user.id) {
        return NextResponse.json({ error: "Sem permissão." }, { status: 403 });
      }
      if (decision !== "cancelled" && trade.receiverId !== user.id) {
        return NextResponse.json({ error: "Apenas o destinatário pode responder." }, { status: 403 });
      }

      if (decision === "accepted") {
        const [senderUc] = await db.select().from(userCards).where(eq(userCards.id, trade.senderUserCardId)).limit(1);
        const [receiverUc] = await db.select().from(userCards).where(eq(userCards.id, trade.receiverUserCardId)).limit(1);
        if (!senderUc || !receiverUc || senderUc.copies < 1 || receiverUc.copies < 1) {
          return NextResponse.json({ error: "Uma das cartas não está mais disponível." }, { status: 400 });
        }

        const transferCopy = async (fromUc: typeof senderUc, toUserId: string) => {
          const [dest] = await db
            .select()
            .from(userCards)
            .where(and(eq(userCards.userId, toUserId), eq(userCards.cardId, fromUc.cardId)))
            .limit(1);
          if (dest) {
            await db.update(userCards).set({ copies: dest.copies + 1 }).where(eq(userCards.id, dest.id));
          } else {
            await db.insert(userCards).values({
              userId: toUserId,
              cardId: fromUc.cardId,
              visualTier: fromUc.visualTier,
              copies: 1,
              forTrade: false,
            });
          }
          if (fromUc.copies <= 1) {
            await db.update(userCards).set({ copies: 0, forTrade: false }).where(eq(userCards.id, fromUc.id));
          } else {
            await db.update(userCards).set({ copies: fromUc.copies - 1 }).where(eq(userCards.id, fromUc.id));
          }
        };

        await transferCopy(senderUc, trade.receiverId);
        await transferCopy(receiverUc, trade.senderId);
      }

      await db.update(cardTrades).set({ status: decision }).where(eq(cardTrades.id, trade.id));
      return NextResponse.json({ ok: true, message: "Status da troca atualizado." });
    }

    return NextResponse.json({ error: "Ação inválida." }, { status: 400 });
  } catch (err) {
    console.error("[cards POST]", err);
    return NextResponse.json({ error: "Erro ao operar no álbum." }, { status: 500 });
  }
}
