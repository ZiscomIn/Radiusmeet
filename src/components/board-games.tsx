/**
 * Task 54: board games in a chat: game picker, invite card, board overlay (chat strip stays
 * visible below), "How to play" guide (open at any time), resign, rematch, 3-day move limit.
 */
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Portrait } from "@/components/portrait";
import { GameReactions } from "@/components/game-reactions";
import { remoteChatUid } from "@/lib/chat-remote";
import { getSessionUserId, isBlockedEitherWay } from "@/lib/local-store";
import { playFeedback } from "@/lib/sounds";
import { PASS_BACKUP_MS } from "@/lib/boardgames/snakes";
import {
  AWAY_AFTER_MS,
  BOARD_GAMES,
  INVITE_TTL_MS,
  MOVE_LIMIT_MS,
  PRESENCE_BEAT_MS,
  applyBoardMove,
  boardStore,
  gameDef,
  gameIdFor,
  isExpired,
  isOver,
  isStale,
  newInvite,
  otherPlayer,
  readState,
  resign,
  sideOf,
  timeoutDraw,
  type BoardGame,
  type BoardKind,
  type BoardStoreImpl,
  type Side,
} from "@/lib/boardgames";
import { SnakesBoard } from "@/components/boardgames/snakes-board";
import { CheckersBoard } from "@/components/boardgames/checkers-board";
import { LudoBoard } from "@/components/boardgames/ludo-board";
import { ChessBoard } from "@/components/boardgames/chess-board";

type Peer = { name: string; photo: string | null; hue: number };

export function useBoardGame(peerKind: "sample" | "user" | undefined, peerId: string | undefined, contact: boolean) {
  const [ctx, setCtx] = useState<{ me: string; peer: string; id: string; store: BoardStoreImpl; remote: boolean } | null>(null);
  const [game, setGame] = useState<BoardGame | null>(null);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!peerKind || !peerId) return;
    let live = true;
    void (async () => {
      const remoteMe = await remoteChatUid(peerKind, peerId).catch(() => null);
      const me = remoteMe ?? getSessionUserId();
      if (!live || !me) return;
      setCtx({ me, peer: peerId, id: gameIdFor(me, peerId), store: boardStore(Boolean(remoteMe)), remote: Boolean(remoteMe) });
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

  const act = useCallback(
    (fn: (cur: BoardGame | null, me: string, peer: string) => BoardGame | null | undefined) =>
      // BUG-080: resolves false when the save fails, so boards can show the control again.
      ctx
        ? (import.meta.env.DEV && (globalThis as { __rmFailBoardWrite?: number }).__rmFailBoardWrite
            ? (((globalThis as { __rmFailBoardWrite?: number }).__rmFailBoardWrite! -= 1), Promise.reject(new Error("test: forced write failure")))
            : ctx.store.transact(ctx.id, (cur) => fn(cur, ctx.me, ctx.peer))
          ).then(
            () => true,
            (e) => {
              console.warn("board game write failed", e);
              return false;
            },
          )
        : Promise.resolve(false),
    [ctx],
  );

  // Opponent's move: soft sound / vibration (task 94), never for my own move.
  const lastMoves = useRef<number | null>(null);
  useEffect(() => {
    if (!ctx) return;
    const n = game ? game.moves : null;
    const prev = lastMoves.current;
    lastMoves.current = n;
    if (!game || prev == null || n == null || n <= prev) return;
    if (game.turn === ctx.me && !isBlockedEitherWay(ctx.peer)) playFeedback("move");
  }, [ctx, game]);

  // Strangers: 3 days without a move -> draw (either phone writes it when it sees it).
  const stale = Boolean(game && isStale(game, now));
  useEffect(() => {
    if (!stale || !game || game.contact) return;
    void act((cur) => (cur ? timeoutDraw(cur) : undefined));
  }, [stale, game, act]);

  // vc19: snakes, the other player never tapped the die (phone off / app closed): after
  // PASS_BACKUP_MS this phone passes their turn (firestore.rules allow exactly this).
  useEffect(() => {
    if (!ctx || !game || game.kind !== "snakes" || game.status !== "playing" || game.turn === ctx.me) return;
    if (peerKind === "sample") return;
    const wait = Math.max(0, game.lastMoveAt + PASS_BACKUP_MS - Date.now()) + 500;
    const t = setTimeout(() => {
      void act((cur, _me, peer) => {
        if (!cur || cur.kind !== "snakes" || cur.status !== "playing" || cur.turn !== peer) return undefined;
        if (Date.now() - cur.lastMoveAt < PASS_BACKUP_MS) return undefined;
        const next = applyBoardMove(gameDef("snakes"), cur, peer, { pass: true });
        return typeof next === "string" ? undefined : next;
      });
    }, wait);
    return () => clearTimeout(t);
  }, [ctx, game, act, peerKind]);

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
          cur && cur.status === "invited"
            ? { ...cur, status: "playing", lastMoveAt: Date.now(), presence: { ...cur.presence, [bot]: { s: "playing", at: Date.now() } }, updatedAt: Date.now() }
            : undefined,
        );
      }, 1200);
    } else if (game.status === "playing" && game.turn === bot) {
      t = setTimeout(() => {
        void ctx.store.transact(ctx.id, (cur) => {
          if (!cur || cur.status !== "playing" || cur.turn !== bot) return undefined;
          const def = gameDef(cur.kind);
          const m = def.bot(readState(cur), sideOf(cur, bot));
          if (m == null) return undefined;
          const next = applyBoardMove(def, cur, bot, m);
          return typeof next === "string" ? undefined : { ...next, presence: { ...next.presence, [bot]: { s: "playing", at: Date.now() } } };
        });
      }, 900);
    }
    return () => clearTimeout(t);
  }, [ctx, isBot, game]);

  return {
    ready: Boolean(ctx),
    me: ctx?.me ?? null,
    peerUid: ctx?.peer ?? null,
    remote: ctx?.remote ?? false,
    isBot: peerKind === "sample",
    game,
    now,
    busy: Boolean(game && (game.status === "playing" || (game.status === "invited" && !isExpired(game, now)))),
    invite: (kind: BoardKind) =>
      act((cur, me, peer) => (cur && !isOver(cur) && !isExpired(cur) ? undefined : newInvite(gameDef(kind), me, peer, contact))),
    accept: () =>
      act((cur, me) =>
        cur && cur.status === "invited" && cur.inviter !== me && !isExpired(cur)
          ? { ...cur, status: "playing", lastMoveAt: Date.now(), presence: { ...cur.presence, [me]: { s: "playing", at: Date.now() } }, updatedAt: Date.now() }
          : undefined,
      ),
    decline: () => act((cur) => (cur && cur.status === "invited" ? { ...cur, status: "declined", updatedAt: Date.now() } : undefined)),
    move: (m: unknown) =>
      act((cur, me) => {
        if (!cur) return undefined;
        const next = applyBoardMove(gameDef(cur.kind), cur, me, m);
        if (typeof next === "string") {
          console.warn("move refused", next);
          return undefined;
        }
        return next;
      }),
    resign: () => act((cur, me) => (cur ? resign(cur, me) : undefined)),
    close: () => act(() => null),
  };
}

export type BoardGameHook = ReturnType<typeof useBoardGame>;

function fmt(ms: number) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

export const PICKER_GAMES: { id: "ttt" | BoardKind; title: string; emoji: string }[] = [
  { id: "ttt", title: "Tic-tac-toe", emoji: "❌" },
  ...(["snakes", "checkers", "ludo", "chess"] as BoardKind[])
    .filter((k) => BOARD_GAMES[k])
    .map((k) => ({ id: k, title: BOARD_GAMES[k]!.title, emoji: BOARD_GAMES[k]!.emoji })),
];

/** 🎮 sheet: choose a game. All free. */
export function GamePicker({ onPick, onClose }: { onPick: (id: "ttt" | BoardKind) => void; onClose: () => void }) {
  const [help, setHelp] = useState<BoardKind | null>(null);
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50" onClick={onClose}>
      <div data-testid="game-picker" className="w-full max-w-md rounded-t-3xl border border-border bg-bg p-4 pb-6" onClick={(e) => e.stopPropagation()}>
        <p className="mb-1 text-sm font-semibold">Play a game (free)</p>
        <p className="mb-3 text-[11px] text-muted">Moves are saved, so you can play over a few days. Nothing is won or lost.</p>
        <div className="grid grid-cols-2 gap-2">
          {PICKER_GAMES.map((g) => (
            <div key={g.id} className="flex items-center gap-1 rounded-2xl border border-border bg-surface">
              <button type="button" data-testid={`game-pick-${g.id}`} className="flex-1 px-3 py-3 text-left text-sm" onClick={() => onPick(g.id)}>
                <span className="mr-1.5">{g.emoji}</span>
                {g.title}
              </button>
              {g.id !== "ttt" ? (
                <button type="button" aria-label="How to play" data-testid={`game-help-${g.id}`} className="px-2 text-xs text-muted" onClick={() => setHelp(g.id as BoardKind)}>
                  ?
                </button>
              ) : null}
            </div>
          ))}
        </div>
      </div>
      {help ? <HowToPlay kind={help} onClose={() => setHelp(null)} /> : null}
    </div>
  );
}

export function HowToPlay({ kind, onClose }: { kind: BoardKind; onClose: () => void }) {
  const def = gameDef(kind);
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-5" onClick={(e) => (e.stopPropagation(), onClose())}>
      <div data-testid="game-rules" className="max-h-[80dvh] w-full max-w-sm overflow-y-auto rounded-3xl border border-border bg-bg p-5" onClick={(e) => e.stopPropagation()}>
        <p className="mb-2 text-base font-semibold">
          {def.emoji} How to play {def.title.toLowerCase()}
        </p>
        <ul className="list-disc space-y-1.5 pl-4 text-sm">
          {def.rules.map((r, i) => (
            <li key={i}>{r}</li>
          ))}
          <li>Your moves are saved: you can leave and play on later. Games with contacts have no time limit; with new people, 3 days without a move ends the game in a draw.</li>
        </ul>
        <button type="button" data-testid="game-rules-close" className="mt-4 w-full rounded-full bg-primary py-2 text-sm text-primary-fg" onClick={onClose}>
          Got it
        </button>
      </div>
    </div>
  );
}

/** Invite / declined / expired card in the chat. */
export function BoardInviteCard({ t, peer, onInvite }: { t: BoardGameHook; peer: Peer; onInvite?: (k: BoardKind) => void }) {
  const g = t.game;
  const [help, setHelp] = useState(false);
  if (!g || !t.me) return null;
  const title = gameDef(g.kind).title.toLowerCase();
  const mine = g.inviter === t.me;
  const again = () => (onInvite ? onInvite(g.kind) : void t.invite(g.kind));
  if (g.status === "declined") {
    return (
      <div data-testid="bg-declined" className="mt-2 rounded-2xl border border-border bg-surface px-3 py-2 text-xs text-muted">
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
      <div data-testid="bg-expired" className="mt-2 rounded-2xl border border-border bg-surface px-3 py-2 text-xs text-muted">
        🎮 The {title} invite expired.{" "}
        <button type="button" className="underline" onClick={again}>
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
      <div data-testid="bg-waiting" className="mt-2 rounded-2xl border border-border bg-surface px-3 py-2 text-xs text-muted">
        🎮 Waiting for {peer.name} to accept {title}… ({fmt(left)}){" "}
        <button type="button" className="underline" onClick={() => void t.close()}>
          Cancel
        </button>
      </div>
    );
  }
  return (
    <div data-testid="bg-invite" data-kind={g.kind} className="mt-2 rounded-2xl border border-gold/50 bg-surface px-3 py-2 text-sm">
      <p>
        🎮 {peer.name} invited you to play {title} (free)
      </p>
      <p className="text-[11px] text-muted">Expires in {fmt(left)}</p>
      <div className="mt-2 flex gap-2">
        <button type="button" data-testid="bg-accept" className="rounded-full bg-primary px-3 py-1 text-xs text-primary-fg" onClick={() => void t.accept()}>
          Accept
        </button>
        <button type="button" data-testid="bg-decline" className="rounded-full border border-border px-3 py-1 text-xs" onClick={() => void t.decline()}>
          Not now
        </button>
        <button type="button" data-testid="bg-invite-help" className="ml-auto text-[11px] text-muted underline" onClick={() => setHelp(true)}>
          How to play
        </button>
      </div>
      {help ? <HowToPlay kind={g.kind} onClose={() => setHelp(false)} /> : null}
    </div>
  );
}

export type BoardProps = { state: unknown; side: Side; myTurn: boolean; onMove: (m: unknown) => void | Promise<boolean> };
function renderBoard(kind: BoardKind, p: BoardProps): ReactNode {
  switch (kind) {
    case "snakes":
      return <SnakesBoard {...p} />;
    case "checkers":
      return <CheckersBoard {...p} />;
    case "ludo":
      return <LudoBoard {...p} />;
    case "chess":
      return <ChessBoard {...p} />;
    default:
      return null;
  }
}

/** Board over the chat; the bottom part (messages + input) stays visible. */
export function BoardGameView({ t, peer, onInvite }: { t: BoardGameHook; peer: Peer; onInvite?: (k: BoardKind) => void }) {
  const g = t.game;
  const [minimised, setMinimised] = useState(false);
  const [help, setHelp] = useState(false);
  const lastStatus = useRef<string | null>(null);
  useEffect(() => {
    if (g?.status && g.status !== lastStatus.current && g.status !== "playing") setMinimised(false);
    lastStatus.current = g?.status ?? null;
  }, [g?.status]);
  if (!g || !t.me || (g.status !== "playing" && g.status !== "won" && g.status !== "draw")) return null;
  const def = gameDef(g.kind);
  const me = t.me;
  const side = sideOf(g, me);
  const peerUid = otherPlayer(g, me);
  const pp = g.presence?.[peerUid];
  const peerStatus = !pp || t.now - pp.at > AWAY_AFTER_MS ? "away" : pp.s;
  const myTurn = g.status === "playing" && g.turn === me;
  const quiet = g.status === "playing" && t.now - g.lastMoveAt >= MOVE_LIMIT_MS;

  if (minimised) {
    return (
      <button
        type="button"
        data-testid="bg-resume"
        className="fixed top-20 right-3 z-40 rounded-full border border-gold/60 bg-surface px-3 py-1.5 text-xs shadow"
        onClick={() => setMinimised(false)}
      >
        {def.emoji} {myTurn ? "Your turn" : def.title}
      </button>
    );
  }
  const statusText =
    g.status === "won"
      ? g.winner === me
        ? "You win! 🎉"
        : `${peer.name} wins`
      : g.status === "draw"
        ? quietEnded(g)
          ? "Draw: no move for 3 days"
          : "It's a draw"
        : myTurn
          ? "Your turn"
          : `${peer.name}'s turn`;
  return (
    <div data-testid="bg-board" data-kind={g.kind} data-status={g.status} data-turn={myTurn ? "me" : "peer"} className="fixed inset-x-0 top-0 bottom-[38%] z-40 flex justify-center overflow-y-auto bg-bg/95 px-4 pt-3 backdrop-blur">
      <div className="flex w-full max-w-sm flex-col items-center gap-2">
        <div className="flex w-full items-center gap-3">
          <div className="size-9 shrink-0 overflow-hidden rounded-full">
            <Portrait name={peer.name} photo={peer.photo} hue={peer.hue} />
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium" data-testid="bg-peer-name">
              {peer.name} · {def.title}
            </p>
            <p className="text-[11px] text-muted" data-testid="bg-peer-status" data-state={peerStatus}>
              {peerStatus === "playing" ? "● Playing" : peerStatus === "paused" ? "Paused" : "Away"}
            </p>
          </div>
          <button type="button" data-testid="bg-help" className="rounded-full border border-border px-2.5 py-1 text-xs" onClick={() => setHelp(true)}>
            How to play
          </button>
          <button type="button" data-testid="bg-minimise" className="rounded-full border border-border px-2.5 py-1 text-xs" onClick={() => setMinimised(true)}>
            Chat
          </button>
        </div>
        <p data-testid="bg-status" className="text-sm font-semibold">
          {statusText}
        </p>
        {quiet && g.contact ? (
          <p data-testid="bg-reminder" className="rounded-xl bg-gold/15 px-3 py-1 text-center text-[11px]">
            {myTurn ? `${peer.name} is waiting for your move (3+ days).` : `No move for 3 days. Maybe remind ${peer.name} in the chat 🙂`}
          </p>
        ) : null}
        {renderBoard(g.kind, { state: readState(g), side, myTurn, onMove: (m) => t.move(m) })}
        {t.peerUid ? <GameReactions me={me} peer={t.peerUid} remote={t.remote} isBot={t.isBot} /> : null}
        {g.status === "playing" ? (
          <div className="flex gap-2 pb-2">
            <button type="button" data-testid="bg-resign" className="rounded-full border border-border px-4 py-1.5 text-xs text-muted" onClick={() => void t.resign()}>
              Give up
            </button>
            <button type="button" data-testid="bg-quit" className="rounded-full border border-border px-4 py-1.5 text-xs text-muted" onClick={() => void t.close()}>
              Quit game
            </button>
          </div>
        ) : (
          <div className="flex gap-2 pb-2">
            <button type="button" data-testid="bg-rematch" className="rounded-full bg-primary px-4 py-1.5 text-xs text-primary-fg" onClick={() => (onInvite ? onInvite(g.kind) : void t.invite(g.kind))}>
              Rematch
            </button>
            <button type="button" data-testid="bg-close" className="rounded-full border border-border px-4 py-1.5 text-xs" onClick={() => void t.close()}>
              Close
            </button>
          </div>
        )}
      </div>
      {help ? <HowToPlay kind={g.kind} onClose={() => setHelp(false)} /> : null}
    </div>
  );
}

function quietEnded(g: BoardGame) {
  return !g.contact && g.updatedAt - g.lastMoveAt >= MOVE_LIMIT_MS;
}
