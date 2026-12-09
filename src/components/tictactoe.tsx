/** Task 76: tic-tac-toe in a chat. Invite card, board overlay (chat strip stays visible below). */
import { useCallback, useEffect, useRef, useState } from "react";
import { Portrait } from "@/components/portrait";
import { GameReactions } from "@/components/game-reactions";
import { remoteChatUid } from "@/lib/chat-remote";
import { getSessionUserId, isBlockedEitherWay } from "@/lib/local-store";
import { playFeedback } from "@/lib/sounds";
import {
  AWAY_AFTER_MS,
  INVITE_TTL_MS,
  PRESENCE_BEAT_MS,
  applyMove,
  botMove,
  gameIdFor,
  gameStore,
  isExpired,
  isOver,
  markOf,
  newInvite,
  otherPlayer,
  winningLine,
  type GameState,
  type GameStoreImpl,
} from "@/lib/tictactoe";

type Peer = { name: string; photo: string | null; hue: number };

export function useTicTacToe(peerKind: "sample" | "user" | undefined, peerId: string | undefined) {
  const [ctx, setCtx] = useState<{ me: string; peer: string; id: string; store: GameStoreImpl; remote: boolean } | null>(null);
  const [game, setGame] = useState<GameState | null>(null);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!peerKind || !peerId) return;
    let live = true;
    void (async () => {
      const remoteMe = await remoteChatUid(peerKind, peerId).catch(() => null);
      const me = remoteMe ?? getSessionUserId();
      if (!live || !me) return;
      setCtx({ me, peer: peerId, id: gameIdFor(me, peerId), store: gameStore(Boolean(remoteMe)), remote: Boolean(remoteMe) });
    })();
    return () => {
      live = false;
    };
  }, [peerKind, peerId]);

  useEffect(() => {
    if (!ctx) return;
    return ctx.store.watch(ctx.id, setGame);
  }, [ctx]);

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  // Task 94: soft sound / vibration when the opponent moves (never for my own move, not if blocked).
  const lastMoves = useRef<number | null>(null);
  useEffect(() => {
    if (!ctx) return;
    const n = game ? game.moves : null;
    const prev = lastMoves.current;
    lastMoves.current = n;
    if (!game || prev == null || n == null || n <= prev) return;
    const mover = n % 2 === 1 ? game.inviter : otherPlayer(game, game.inviter);
    if (mover !== ctx.me && !isBlockedEitherWay(ctx.peer)) playFeedback("move");
  }, [ctx, game]);

  // My presence: "playing" while the chat is open and visible, "paused" when hidden or closed.
  const hasGame = Boolean(game);
  useEffect(() => {
    if (!ctx || !hasGame) return;
    const beat = (s: "playing" | "paused") => void ctx.store.setPresence(ctx.id, ctx.me, { s, at: Date.now() }).catch(() => {});
    const vis = () => beat(document.visibilityState === "visible" ? "playing" : "paused");
    vis();
    const t = setInterval(() => document.visibilityState === "visible" && beat("playing"), PRESENCE_BEAT_MS);
    document.addEventListener("visibilitychange", vis);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", vis);
      beat("paused");
    };
  }, [ctx, hasGame]);

  // Demo profiles: a small bot accepts the invite and plays its turns.
  const isBot = peerKind === "sample";
  useEffect(() => {
    if (!ctx || !isBot || !game) return;
    const bot = ctx.peer;
    let t: ReturnType<typeof setTimeout> | undefined;
    if (game.status === "invited" && game.inviter === ctx.me && !isExpired(game)) {
      t = setTimeout(() => {
        void ctx.store.transact(ctx.id, (cur) =>
          cur && cur.status === "invited" ? { ...cur, status: "playing", presence: { ...cur.presence, [bot]: { s: "playing", at: Date.now() } }, updatedAt: Date.now() } : undefined,
        );
      }, 1200);
    } else if (game.status === "playing" && game.turn === bot) {
      t = setTimeout(() => {
        void ctx.store.transact(ctx.id, (cur) => {
          if (!cur || cur.status !== "playing" || cur.turn !== bot) return undefined;
          const next = applyMove(cur, bot, botMove(cur.board, markOf(cur, bot)));
          return typeof next === "string" ? undefined : { ...next, presence: { ...next.presence, [bot]: { s: "playing", at: Date.now() } } };
        });
      }, 700);
    }
    return () => clearTimeout(t);
  }, [ctx, isBot, game]);

  const act = useCallback(
    (fn: (cur: GameState | null, me: string, peer: string) => GameState | null | undefined) =>
      ctx ? ctx.store.transact(ctx.id, (cur) => fn(cur, ctx.me, ctx.peer)).catch((e) => console.warn("game write failed", e)) : Promise.resolve(),
    [ctx],
  );

  return {
    ready: Boolean(ctx),
    me: ctx?.me ?? null,
    peerUid: ctx?.peer ?? null,
    remote: ctx?.remote ?? false,
    isBot: peerKind === "sample",
    game,
    now,
    /** A game is running or an invite is still open. */
    busy: Boolean(game && (game.status === "playing" || (game.status === "invited" && !isExpired(game, now)))),
    invite: () =>
      act((cur, me, peer) => (cur && !isOver(cur) && !isExpired(cur) ? undefined : newInvite(me, peer))),
    accept: () =>
      act((cur, me) =>
        cur && cur.status === "invited" && cur.inviter !== me && !isExpired(cur)
          ? { ...cur, status: "playing", presence: { ...cur.presence, [me]: { s: "playing", at: Date.now() } }, updatedAt: Date.now() }
          : undefined,
      ),
    decline: () =>
      act((cur) => (cur && cur.status === "invited" ? { ...cur, status: "declined", updatedAt: Date.now() } : undefined)),
    move: (cell: number) =>
      act((cur, me) => {
        if (!cur) return undefined;
        const next = applyMove(cur, me, cell);
        return typeof next === "string" ? undefined : next;
      }),
    /** Close a finished game / quit: the game and its moves are deleted. */
    close: () => act(() => null),
  };
}

export type TicTacToe = ReturnType<typeof useTicTacToe>;

function fmt(ms: number) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/** Invite / declined / expired card shown in the chat (not the board). */
export function GameInviteCard({ t, peer, onInvite }: { t: TicTacToe; peer: Peer; onInvite?: () => void }) {
  const g = t.game;
  if (!g || !t.me) return null;
  const mine = g.inviter === t.me;
  if (g.status === "declined") {
    return (
      <div data-testid="game-declined" className="mt-2 rounded-2xl border border-border bg-surface px-3 py-2 text-xs text-muted">
        {mine ? `${peer.name} can't play right now.` : "You said not now."}{" "}
        <button type="button" className="underline" onClick={() => void t.close()}>
          OK
        </button>
      </div>
    );
  }
  if (g.status !== "invited") return null;
  const left = g.invitedAt + INVITE_TTL_MS - t.now;
  if (left <= 0) {
    return (
      <div data-testid="game-expired" className="mt-2 rounded-2xl border border-border bg-surface px-3 py-2 text-xs text-muted">
        🎮 The tic-tac-toe invite expired.{" "}
        <button type="button" className="underline" onClick={() => (onInvite ? onInvite() : void t.invite())}>
          Invite again
        </button>{" "}
        <button type="button" className="underline" onClick={() => void t.close()}>
          Dismiss
        </button>
      </div>
    );
  }
  if (mine) {
    return (
      <div data-testid="game-waiting" className="mt-2 rounded-2xl border border-border bg-surface px-3 py-2 text-xs text-muted">
        🎮 Waiting for {peer.name} to accept tic-tac-toe… ({fmt(left)}){" "}
        <button type="button" className="underline" onClick={() => void t.close()}>
          Cancel
        </button>
      </div>
    );
  }
  return (
    <div data-testid="game-invite" className="mt-2 rounded-2xl border border-gold/50 bg-surface px-3 py-2 text-sm">
      <p>🎮 {peer.name} invited you to play tic-tac-toe (free)</p>
      <p className="text-[11px] text-muted">Expires in {fmt(left)}</p>
      <div className="mt-2 flex gap-2">
        <button type="button" data-testid="game-accept" className="rounded-full bg-primary px-3 py-1 text-xs text-primary-fg" onClick={() => void t.accept()}>
          Accept
        </button>
        <button type="button" data-testid="game-decline" className="rounded-full border border-border px-3 py-1 text-xs" onClick={() => void t.decline()}>
          Not now
        </button>
      </div>
    </div>
  );
}

/** 2D board over the chat; the bottom ~40% (messages + input) stays visible. */
export function GameBoard({ t, peer, onInvite }: { t: TicTacToe; peer: Peer; onInvite?: () => void }) {
  const g = t.game;
  const [minimised, setMinimised] = useState(false);
  const lastStatus = useRef<string | null>(null);
  useEffect(() => {
    if (g?.status && g.status !== lastStatus.current && g.status !== "playing") setMinimised(false);
    lastStatus.current = g?.status ?? null;
  }, [g?.status]);
  if (!g || !t.me || (g.status !== "playing" && g.status !== "won" && g.status !== "draw")) return null;
  const me = t.me;
  const peerUid = otherPlayer(g, me);
  const myMark = markOf(g, me);
  const line = winningLine(g.board) ?? [];
  const pp = g.presence?.[peerUid];
  const peerStatus = !pp || t.now - pp.at > AWAY_AFTER_MS ? "away" : pp.s;
  const myTurn = g.status === "playing" && g.turn === me;

  if (minimised) {
    return (
      <button
        type="button"
        data-testid="game-resume"
        className="fixed top-20 right-3 z-40 rounded-full border border-gold/60 bg-surface px-3 py-1.5 text-xs shadow"
        onClick={() => setMinimised(false)}
      >
        🎮 {myTurn ? "Your turn" : "Tic-tac-toe"}
      </button>
    );
  }
  const statusText =
    g.status === "won"
      ? g.winner === me
        ? "You win! 🎉"
        : `${peer.name} wins`
      : g.status === "draw"
        ? "It's a draw"
        : myTurn
          ? `Your turn (${myMark})`
          : `${peer.name}'s turn`;
  return (
    <div data-testid="game-board" data-status={g.status} className="fixed inset-x-0 top-0 bottom-[40%] z-40 flex justify-center bg-bg/95 px-5 pt-4 backdrop-blur">
      <div className="flex w-full max-w-sm flex-col items-center gap-3">
        <div className="flex w-full items-center gap-3">
          <div className="size-10 shrink-0 overflow-hidden rounded-full">
            <Portrait name={peer.name} photo={peer.photo} hue={peer.hue} />
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium" data-testid="game-peer-name">
              {peer.name} · {myMark === "X" ? "O" : "X"}
            </p>
            <p className="text-[11px] text-muted" data-testid="game-peer-status" data-state={peerStatus}>
              {peerStatus === "playing" ? "● Playing" : peerStatus === "paused" ? "Paused" : "Away"}
            </p>
          </div>
          <button type="button" data-testid="game-minimise" className="rounded-full border border-border px-3 py-1 text-xs" onClick={() => setMinimised(true)}>
            Chat
          </button>
        </div>
        <p data-testid="game-status" className="text-sm font-semibold">
          {statusText}
        </p>
        <div className="grid aspect-square w-full max-w-[min(18rem,40dvh)] grid-cols-3 grid-rows-3 gap-1.5">
          {g.board.map((c, i) => (
            <button
              key={i}
              type="button"
              data-testid={`game-cell-${i}`}
              data-mark={c}
              disabled={!myTurn || Boolean(c)}
              onClick={() => void t.move(i)}
              className={`flex h-full min-h-0 w-full items-center justify-center overflow-hidden rounded-xl border text-4xl leading-none font-bold ${
                line.includes(i) ? "border-gold bg-gold/20" : "border-border bg-surface"
              } ${c === "X" ? "text-primary" : "text-gold"}`}
            >
              {c}
            </button>
          ))}
        </div>
        {t.peerUid ? <GameReactions me={me} peer={t.peerUid} remote={t.remote} isBot={t.isBot} /> : null}
        {g.status === "playing" ? (
          <button type="button" data-testid="game-quit" className="rounded-full border border-border px-4 py-1.5 text-xs text-muted" onClick={() => void t.close()}>
            Quit game
          </button>
        ) : (
          <div className="flex gap-2">
            <button type="button" data-testid="game-rematch" className="rounded-full bg-primary px-4 py-1.5 text-xs text-primary-fg" onClick={() => (onInvite ? onInvite() : void t.invite())}>
              Rematch
            </button>
            <button type="button" data-testid="game-close" className="rounded-full border border-border px-4 py-1.5 text-xs" onClick={() => void t.close()}>
              Close
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
