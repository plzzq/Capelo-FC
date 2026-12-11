"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Heart,
  MessageSquare,
  Share2,
  Send,
  UserPlus,
  UserCheck,
  Users,
  GitCompare,
  Plus,
  KeyRound,
  X,
  Crown,
  Loader2,
} from "lucide-react";
import { UserCrestSvg } from "@/components/BrandMark";
import { useApp } from "@/components/AppProvider";
import { cn, formatCoins, formatDateTimeBr, formatPoints } from "@/lib/utils";
import type { CrestConfig, LineupSnapshot } from "@/db/schema";

interface ManagerRow {
  id: string;
  name: string;
  clubName: string;
  crestConfig: CrestConfig;
  activeTitle: string;
  activeFrame: string;
  level: number;
  x1Wins: number;
  predictionPoints: number;
  followers: number;
  isFollowing: boolean;
  isMe: boolean;
  totalPoints: number;
  bestRound: number;
  roundsPlayed: number;
}

interface PostRow {
  id: number;
  content: string;
  groupId: number | null;
  lineupSnapshot: LineupSnapshot | null;
  likesCount: number;
  commentsCount: number;
  likedByMe: boolean;
  createdAt: string;
  author?: ManagerRow;
  comments: Array<{
    id: number;
    content: string;
    createdAt: string;
    author?: ManagerRow;
  }>;
}

interface GroupRow {
  id: number;
  name: string;
  description: string;
  inviteCode: string;
  memberCount: number;
  isMember: boolean;
}

export default function SocialPage() {
  const { user, toast } = useApp();
  const [posts, setPosts] = useState<PostRow[]>([]);
  const [managers, setManagers] = useState<ManagerRow[]>([]);
  const [groups, setGroups] = useState<GroupRow[]>([]);
  const [activeGroupId, setActiveGroupId] = useState<string>("ALL");
  const [content, setContent] = useState("");
  const [shareLineup, setShareLineup] = useState(false);
  const [commentInputs, setCommentInputs] = useState<Record<number, string>>({});
  const [groupName, setGroupName] = useState("");
  const [joinGroupCode, setJoinGroupCode] = useState("");
  const [compareManager, setCompareManager] = useState<ManagerRow | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    const qs = activeGroupId !== "ALL" ? `?groupId=${activeGroupId}` : "";
    const res = await fetch(`/api/social${qs}`, { cache: "no-store" });
    if (res.ok) {
      const d = await res.json();
      setPosts(d.posts ?? []);
      setManagers(d.managers ?? []);
      setGroups(d.groups ?? []);
    }
    setLoading(false);
  }, [activeGroupId]);

  useEffect(() => {
    void load();
  }, [load, user?.id]);

  const handlePost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return toast.info("Faça login para publicar na comunidade.");
    const res = await fetch("/api/social", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "create_post",
        content,
        shareLineup,
        groupId: activeGroupId !== "ALL" ? Number(activeGroupId) : null,
      }),
    });
    const d = await res.json();
    if (!res.ok) return toast.error(d.error);
    setContent("");
    setShareLineup(false);
    toast.success("Publicação enviada!");
    await load();
  };

  const handleLike = async (postId: number) => {
    if (!user) return toast.info("Faça login para curtir.");
    await fetch("/api/social", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "toggle_like", postId }),
    });
    await load();
  };

  const handleComment = async (postId: number) => {
    if (!user) return toast.info("Faça login para comentar.");
    const text = (commentInputs[postId] || "").trim();
    if (!text) return;
    const res = await fetch("/api/social", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "comment", postId, content: text }),
    });
    if (res.ok) {
      setCommentInputs((p) => ({ ...p, [postId]: "" }));
      await load();
    }
  };

  const handleFollow = async (targetUserId: string) => {
    if (!user) return toast.info("Faça login para seguir outros técnicos.");
    const res = await fetch("/api/social", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "toggle_follow", targetUserId }),
    });
    const d = await res.json();
    if (res.ok) {
      toast.info(d.following ? "Agora você segue este técnico!" : "Deixou de seguir.");
      await load();
    }
  };

  const handleCreateGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return toast.info("Faça login para criar grupos.");
    const res = await fetch("/api/social", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "create_group", name: groupName }),
    });
    const d = await res.json();
    if (!res.ok) return toast.error(d.error);
    toast.success(`Grupo "${d.group.name}" criado! Código: ${d.group.inviteCode}`);
    setGroupName("");
    await load();
  };

  const handleJoinGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return toast.info("Faça login para entrar em grupos.");
    const res = await fetch("/api/social", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "join_group", inviteCode: joinGroupCode }),
    });
    const d = await res.json();
    if (!res.ok) return toast.error(d.error);
    toast.success(`Você entrou no grupo ${d.group.name}!`);
    setJoinGroupCode("");
    await load();
  };

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-emerald-400" />
      </div>
    );
  }

  const meRow = managers.find((m) => m.isMe) ?? managers[0];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-extrabold text-white sm:text-3xl">
          Arquibancada Social & Grupos
        </h1>
        <p className="text-xs text-slate-400">
          Compartilhe sua escalação, curta, comente palpites, siga rivais, compare desempenho e monte grupos de amigos
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Feed Column */}
        <div className="space-y-4 xl:col-span-8">
          {/* Group Filter Chips */}
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setActiveGroupId("ALL")}
              className={cn(
                "rounded-xl border px-3 py-1.5 text-xs font-bold",
                activeGroupId === "ALL"
                  ? "border-[#00e676] bg-[#00e676] text-slate-950"
                  : "border-slate-800 bg-slate-900 text-slate-300"
              )}
            >
              Feed Geral
            </button>
            {groups.map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => setActiveGroupId(String(g.id))}
                className={cn(
                  "rounded-xl border px-3 py-1.5 text-xs font-bold",
                  activeGroupId === String(g.id)
                    ? "border-[#00e676] bg-[#00e676] text-slate-950"
                    : "border-slate-800 bg-slate-900 text-slate-300"
                )}
              >
                {g.name} ({g.memberCount})
              </button>
            ))}
          </div>

          {/* Post Composer */}
          <form onSubmit={handlePost} className="fp-card space-y-3 p-4 sm:p-5">
            <textarea
              rows={3}
              required
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Compartilhe sua dica de capitão, análise da rodada ou escale junto com a galera..."
              className="w-full resize-none rounded-xl border border-slate-700/80 bg-slate-950/70 p-3 text-sm text-white placeholder-slate-500 focus:border-[#00e676] focus:outline-none"
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-emerald-500/45">
                <input
                  type="checkbox"
                  checked={shareLineup}
                  onChange={(e) => setShareLineup(e.target.checked)}
                  className="accent-[#00e676]"
                />
                <Share2 className="h-3.5 w-3.5 text-emerald-400" />
                Anexar minha escalação atual
              </label>
              <button
                type="submit"
                className="fp-btn-primary inline-flex items-center gap-1.5 rounded-xl px-5 py-2 text-xs"
              >
                <Send className="h-3.5 w-3.5" />
                Publicar
              </button>
            </div>
          </form>

          {/* Feed Posts */}
          {posts.map((post) => (
            <article key={post.id} className="fp-card space-y-3.5 p-5">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <UserCrestSvg
                    config={post.author?.crestConfig}
                    size={40}
                    frame={post.author?.activeFrame}
                  />
                  <div>
                    <p className="font-display text-sm font-extrabold text-white">
                      {post.author?.clubName ?? "Clube"}{" "}
                      <span className="font-sans text-xs font-normal text-slate-400">
                        • {post.author?.name}
                      </span>
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {post.author?.activeTitle} • {formatDateTimeBr(post.createdAt)}
                    </p>
                  </div>
                </div>
              </div>

              <p className="text-sm leading-relaxed text-slate-200">{post.content}</p>

              {/* Embedded Shared Lineup Snapshot */}
              {post.lineupSnapshot && (
                <div className="rounded-2xl border border-emerald-500/30 bg-gradient-to-br from-emerald-950/45 to-slate-950/90 p-4">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-display font-extrabold text-emerald-300">
                      Escalação R{post.lineupSnapshot.roundNumber} • {post.lineupSnapshot.formation}
                    </span>
                    <span className="font-mono text-amber-300">
                      Valor: {formatCoins(post.lineupSnapshot.totalCost)}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3 md:grid-cols-4">
                    {post.lineupSnapshot.players.map((pl) => (
                      <div
                        key={pl.slotKey}
                        className="flex items-center justify-between rounded-lg border border-white/10 bg-black/40 px-2.5 py-1.5 text-[11px]"
                      >
                        <span className="flex items-center gap-1 truncate font-semibold text-white">
                          <span
                            style={{ backgroundColor: pl.clubColor }}
                            className="h-2 w-2 shrink-0 rounded-full"
                          />
                          <span className="truncate">{pl.nickname}</span>
                          {pl.isCaptain && <Crown className="h-3 w-3 shrink-0 text-amber-400" />}
                        </span>
                        <span className="ml-1 font-mono text-[9px] text-slate-400">{pl.position}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Actions */}
              <div className="flex items-center gap-4 border-t border-slate-800/80 pt-3 text-xs">
                <button
                  type="button"
                  onClick={() => handleLike(post.id)}
                  className={cn(
                    "inline-flex items-center gap-1.5 font-semibold transition",
                    post.likedByMe ? "text-rose-400" : "text-slate-400 hover:text-rose-300"
                  )}
                >
                  <Heart className={`h-4 w-4 ${post.likedByMe ? "fill-rose-400" : ""}`} />
                  <span>{post.likesCount}</span>
                </button>
                <span className="inline-flex items-center gap-1.5 text-slate-400">
                  <MessageSquare className="h-4 w-4" />
                  <span>{post.commentsCount} comentários</span>
                </span>
              </div>

              {/* Comments */}
              {post.comments.length > 0 && (
                <div className="space-y-2 rounded-xl bg-slate-950/60 p-3">
                  {post.comments.map((c) => (
                    <div key={c.id} className="text-xs">
                      <span className="font-bold text-emerald-300">{c.author?.clubName}: </span>
                      <span className="text-slate-300">{c.content}</span>
                    </div>
                  ))}
                </div>
              )}

              <div className="flex gap-2">
                <input
                  type="text"
                  value={commentInputs[post.id] ?? ""}
                  onChange={(e) =>
                    setCommentInputs((p) => ({ ...p, [post.id]: e.target.value }))
                  }
                  placeholder="Comente esta escalação..."
                  className="flex-1 rounded-xl border border-slate-800 bg-slate-950/70 px-3 py-1.5 text-xs text-white focus:border-[#00e676] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => handleComment(post.id)}
                  className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-bold text-emerald-300 hover:border-emerald-500/50"
                >
                  Enviar
                </button>
              </div>
            </article>
          ))}
        </div>

        {/* Right Sidebar: Managers Directory + Friend Groups */}
        <div className="space-y-5 xl:col-span-4">
          <div className="fp-card space-y-3 p-5">
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-emerald-400" />
              <h2 className="font-display text-base font-bold text-white">
                Técnicos & Comparação
              </h2>
            </div>
            <div className="space-y-2.5">
              {managers
                .filter((m) => !m.isMe)
                .map((m) => (
                  <div
                    key={m.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-slate-800/80 bg-slate-900/50 p-2.5 text-xs"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <UserCrestSvg config={m.crestConfig} size={32} />
                      <div className="min-w-0">
                        <p className="truncate font-bold text-white">{m.clubName}</p>
                        <p className="truncate text-[10px] text-slate-400">
                          {formatPoints(m.totalPoints)} pts • {m.followers} seg.
                        </p>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setCompareManager(m)}
                        title="Comparar desempenho"
                        className="rounded-lg border border-slate-700 p-1.5 text-slate-300 hover:border-sky-400 hover:text-sky-300"
                      >
                        <GitCompare className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleFollow(m.id)}
                        className={cn(
                          "inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[10px] font-bold",
                          m.isFollowing
                            ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
                            : "border-slate-700 bg-slate-800 text-white hover:border-emerald-500/40"
                        )}
                      >
                        {m.isFollowing ? (
                          <>
                            <UserCheck className="h-3 w-3" /> Seguindo
                          </>
                        ) : (
                          <>
                            <UserPlus className="h-3 w-3" /> Seguir
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                ))}
            </div>
          </div>

          {/* Friend Groups */}
          <div className="fp-card space-y-3 p-5">
            <h2 className="font-display text-base font-bold text-white">Grupos de Amigos</h2>
            <div className="space-y-2 text-xs">
              {groups.map((g) => (
                <div
                  key={g.id}
                  className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-900/50 px-3 py-2"
                >
                  <div>
                    <p className="font-bold text-white">{g.name}</p>
                    <p className="font-mono text-[10px] text-emerald-300">
                      Cód: {g.inviteCode} • {g.memberCount} membros
                    </p>
                  </div>
                </div>
              ))}
            </div>
            <form onSubmit={handleCreateGroup} className="flex gap-2 pt-1">
              <input
                type="text"
                required
                minLength={3}
                value={groupName}
                onChange={(e) => setGroupName(e.target.value)}
                placeholder="Novo grupo..."
                className="flex-1 rounded-xl border border-slate-700 bg-slate-950/70 px-3 py-1.5 text-xs text-white"
              />
              <button type="submit" className="fp-btn-primary inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs">
                <Plus className="h-3.5 w-3.5" /> Criar
              </button>
            </form>
            <form onSubmit={handleJoinGroup} className="flex gap-2">
              <div className="relative flex-1">
                <KeyRound className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
                <input
                  type="text"
                  required
                  value={joinGroupCode}
                  onChange={(e) => setJoinGroupCode(e.target.value.toUpperCase())}
                  placeholder="Código (MITOS25)"
                  className="w-full rounded-xl border border-slate-700 bg-slate-950/70 py-1.5 pr-2 pl-8 font-mono text-xs uppercase text-white"
                />
              </div>
              <button
                type="submit"
                className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3 py-1.5 text-xs font-bold text-emerald-300"
              >
                Entrar
              </button>
            </form>
          </div>
        </div>
      </div>

      {/* Head-to-Head Manager Compare Modal */}
      {compareManager && meRow && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-black/75 backdrop-blur-xs" onClick={() => setCompareManager(null)} />
          <div className="relative z-10 w-full max-w-md rounded-2xl border border-slate-700 bg-[#101722] p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-extrabold text-white">
                Comparação de Desempenho
              </h3>
              <button type="button" onClick={() => setCompareManager(null)} className="text-slate-400 hover:text-white">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex items-center justify-between text-center">
              <div className="flex flex-1 flex-col items-center gap-1">
                <UserCrestSvg config={meRow.crestConfig} size={50} />
                <p className="text-xs font-bold text-white">{meRow.clubName}</p>
              </div>
              <span className="font-mono text-sm font-black text-emerald-400">VS</span>
              <div className="flex flex-1 flex-col items-center gap-1">
                <UserCrestSvg config={compareManager.crestConfig} size={50} />
                <p className="text-xs font-bold text-white">{compareManager.clubName}</p>
              </div>
            </div>
            <div className="space-y-2 text-xs tabular-nums">
              {[
                { label: "Total de Pontos", a: formatPoints(meRow.totalPoints), b: formatPoints(compareManager.totalPoints) },
                { label: "Melhor Rodada", a: formatPoints(meRow.bestRound), b: formatPoints(compareManager.bestRound) },
                { label: "Vitórias Modo X1", a: String(meRow.x1Wins), b: String(compareManager.x1Wins) },
                { label: "Pontos Palpites", a: String(meRow.predictionPoints), b: String(compareManager.predictionPoints) },
                { label: "Nível XP", a: `Nv. ${meRow.level}`, b: `Nv. ${compareManager.level}` },
              ].map((row) => (
                <div key={row.label} className="flex items-center justify-between rounded-xl bg-slate-900/70 px-4 py-2.5">
                  <span className="font-mono font-bold text-emerald-300">{row.a}</span>
                  <span className="text-slate-400">{row.label}</span>
                  <span className="font-mono font-bold text-sky-300">{row.b}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
