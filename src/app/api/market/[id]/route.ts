import { NextResponse } from "next/server";
import { db } from "@/db";
import { clubs, playerPriceHistory, players } from "@/db/schema";
import { asc, eq } from "drizzle-orm";
import { getMinPointsToAppreciate, round2 } from "@/lib/scoring";

export const dynamic = "force-dynamic";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const playerId = Number(id);
    if (!Number.isInteger(playerId) || playerId <= 0) {
      return NextResponse.json({ error: "ID de jogador inválido." }, { status: 400 });
    }

    const [player] = await db
      .select()
      .from(players)
      .where(eq(players.id, playerId))
      .limit(1);

    if (!player) {
      return NextResponse.json({ error: "Jogador não encontrado." }, { status: 404 });
    }

    const [[club], history] = await Promise.all([
      db.select().from(clubs).where(eq(clubs.id, player.clubId)).limit(1),
      db
        .select()
        .from(playerPriceHistory)
        .where(eq(playerPriceHistory.playerId, player.id))
        .orderBy(asc(playerPriceHistory.roundNumber)),
    ]);

    return NextResponse.json({
      player: {
        ...player,
        club,
        minToAppreciate: getMinPointsToAppreciate(
          player.price,
          player.lastPoints,
          player.gamesPlayed
        ),
        valueIndex: player.price > 0 ? round2(player.avgPoints / player.price) : 0,
      },
      history,
    });
  } catch (err) {
    console.error("[market/id GET]", err);
    return NextResponse.json({ error: "Erro ao carregar atleta." }, { status: 500 });
  }
}
