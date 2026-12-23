import { incomingChatStart, makeChatFree } from "@/lib/chat-remote";
import { ageRange } from "@/lib/public-card";
import { playFeedback } from "@/lib/sounds";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { AppGate } from "@/components/app-gate";
import { statusLabel } from "@/lib/presence";
import { Portrait } from "@/components/portrait";
import { SafetyMenu } from "@/components/safety-menu";
import { PeerProfileSheet } from "@/components/peer-profile-sheet";
import { GameBoard, GameInviteCard, useTicTacToe } from "@/components/tictactoe";
import { BoardGameView, BoardInviteCard, GamePicker, useBoardGame } from "@/components/board-games";
import type { BoardKind } from "@/lib/boardgames";
import { EARLY_PRICES_NOTE, ECONOMY, GIFT_3D_PRESETS, GIFT_PRESETS, gift3DPrice, isGift3DId, isTokenPacksEnabled } from "@/lib/economy";
import { Gift3DPopup, gift3dThumbUrl, prefetchGift3D, type Gift3DId } from "@/components/gift-3d";
import { ABUSE_WARN_AT, hasBadWords, noteAbusiveSend, useWordFilter } from "@/lib/word-filter";
import {
  deliverSampleReply,
  getChat,
  getSafetyState,
  getSampleReplyTiming,
  sendGift,
  sendGiftTokens,
  badgeChip,
  sendMessage,
  sendGameInviteLine,
  startAudio,
  startVideo,
  unlockChatMessage,
  watchRemoteChat,
} from "@/lib/local-api";

export const Route = createFileRoute("/chats/$id")({
  component: () => (
    <AppGate>
      <Thread />
    </AppGate>
  ),
});

function Thread() {
  const { id } = Route.useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [text, setText] = useState("");
  const [showGifts, setShowGifts] = useState(false);
  const [isPeerTyping, setIsPeerTyping] = useState(false);
  // Task 44: words are hidden on display only; the receiver can reveal them per message.
  const { mask, maskName } = useWordFilter();
  const [revealed, setRevealed] = useState<Set<number | string>>(() => new Set());
  const [badWordWarn, setBadWordWarn] = useState(false);
  const [abuseWarn, setAbuseWarn] = useState(false);
  const [showProfile, setShowProfile] = useState(false);
  const q = useQuery({
    queryKey: ["chat", id],
    queryFn: () => getChat({ data: { conversationId: id } }),
  });
  const eligible = useQuery({
    queryKey: ["incoming-chat", id, q.data?.peerId, Boolean(q.data?.messages.length)],
    enabled: !!q.data?.wallet.can_make_free && !!q.data.messages.length,
    queryFn: async () => !!(await incomingChatStart(q.data!.peerId)),
    retry: false,
  });
  const move = useMutation({
    mutationFn: makeChatFree,
    onSuccess: () => qc.invalidateQueries({ queryKey: ["chat", id] }),
  });
  const safetyQ = useQuery({
    queryKey: ["safety", id],
    queryFn: () => getSafetyState({ data: { conversationId: id } }),
  });
  // Task 66: a paused chat (Meet new people off, not contacts) works like a block: no sending.
  const isPaused = Boolean(safetyQ.data?.paused);
  const isBlocked = Boolean(safetyQ.data?.blocked) || isPaused;
  // Task 77: a 3D gift that arrives (or that I send) while the chat is open pops up for ~3 s.
  // Gifts already in the history when the chat opens don't replay.
  const seenGifts = useRef<Set<string> | null>(null);
  const [popup, setPopup] = useState<{ gift: Gift3DId; key: string } | null>(null);
  const msgs = q.data?.messages;
  useEffect(() => {
    if (!msgs) return;
    const giftKeys = msgs.filter((m) => m.kind === "gift" && !m.locked && isGift3DId(m.payload)).map((m) => ({ key: String(m.id), gift: m.payload as Gift3DId }));
    if (!seenGifts.current) {
      seenGifts.current = new Set(giftKeys.map((g) => g.key));
      return;
    }
    const fresh = giftKeys.filter((g) => !seenGifts.current!.has(g.key));
    for (const g of fresh) seenGifts.current.add(g.key);
    const last = fresh[fresh.length - 1];
    if (last) setPopup(last);
  }, [msgs]);
  // BUG-058: scroll to the newest message on open, after I send, and on arrival when near the bottom.
  const listRef = useRef<HTMLDivElement | null>(null);
  const taRef = useRef<HTMLTextAreaElement | null>(null);
  const isBlockedRef = useRef(isBlocked);
  isBlockedRef.current = isBlocked;
  const nearBottom = useRef(true);
  const lastCount = useRef(0);
  useEffect(() => {
    const el = listRef.current;
    if (!el || !msgs) return;
    const grew = msgs.length > lastCount.current;
    const first = lastCount.current === 0;
    lastCount.current = msgs.length;
    if (!grew) return;
    const lastMsg = msgs[msgs.length - 1];
    const mine = lastMsg?.sender === "me";
    // Task 94: soft sound / vibration for a new message from the other person (not when blocked).
    if (!first && lastMsg && !mine && lastMsg.kind !== "system" && !isBlockedRef.current) playFeedback("message");
    if (first || mine || nearBottom.current) {
      requestAnimationFrame(() => {
        el.scrollTop = el.scrollHeight;
        nearBottom.current = true;
      });
    }
  }, [msgs]);
  const isMemberChat = q.data?.peerKind === "user";
  // Task 76: free tic-tac-toe in any chat.
  const ttt = useTicTacToe(q.data?.peerKind, q.data?.peerId);
  // Task 91 / BUG-055: every invite (first, re-invite after expiry, rematch) posts the free chat line.
  const postInviteLine = () =>
    sendGameInviteLine({ data: { conversationId: id } }).then(() => qc.invalidateQueries({ queryKey: ["chat", id] }));
  const inviteToGame = () => void ttt.invite().then(postInviteLine);
  // Task 54: board games (snakes and ladders, checkers, ludo, chess); one game at a time per chat.
  const board = useBoardGame(q.data?.peerKind, q.data?.peerId, Boolean(q.data?.wallet.contact));
  const inviteToBoard = (k: BoardKind) => void board.invite(k).then(postInviteLine);
  const [showPicker, setShowPicker] = useState(false);
  // Real members: live Firestore listener for this chat (BUG-017).
  useEffect(() => {
    if (!isMemberChat) return;
    return watchRemoteChat(id, () => {
      void qc.invalidateQueries({ queryKey: ["chat", id] });
      void qc.invalidateQueries({ queryKey: ["inbox"] });
    });
  }, [id, isMemberChat, qc]);
  const [blockedNote, setBlockedNote] = useState(false);
  /** Blocked people can't message, call or gift: show a note instead of the wallet. */
  const onFail = (res: { reason?: string }) => {
    if (res.reason === "blocked") {
      setBlockedNote(true);
      void qc.invalidateQueries({ queryKey: ["safety", id] });
      return;
    }
    if (res.reason === "paused") {
      void qc.invalidateQueries({ queryKey: ["safety", id] });
      return;
    }
    if (res.reason === "demo") return; // task 50: never send anyone to the wallet over a demo profile
    // Task 110e: out of free messages and tokens while packs are hidden: stay, the banner explains.
    if (res.reason === "paywall" && !isTokenPacksEnabled()) {
      void refresh();
      return;
    }
    void navigate({ to: "/wallet" });
  };

  const refresh = async () => {
    await qc.invalidateQueries({ queryKey: ["chat", id] });
    await qc.invalidateQueries({ queryKey: ["me"] });
    await qc.invalidateQueries({ queryKey: ["inbox"] });
  };

  const send = useMutation({
    mutationFn: () => sendMessage({ data: { conversationId: id, body: text } }),
    onSuccess: async (res) => {
      if (res.ok === false) {
        onFail(res);
        return;
      }
      if (hasBadWords(text) && noteAbusiveSend() >= ABUSE_WARN_AT) setAbuseWarn(true);
      setText("");
      if (taRef.current) taRef.current.style.height = "";
      setBadWordWarn(false);
      await refresh(); // show user's message immediately

      // Realistic typing delay for sample peers (online = fast, offline = few minutes)
      // Scheduled outside the mutation so Send unlocks once the message is saved (BUG-028).
      if (res.willReply) {
        const peerId = q.data?.peerId ?? "";
        void (async () => {
          const timing = peerId
            ? await getSampleReplyTiming(peerId)
            : { waitBeforeTypingMs: 1000, typingMs: 2000, online: false };
          await new Promise((r) => setTimeout(r, timing.waitBeforeTypingMs));
          setIsPeerTyping(true);
          await new Promise((r) => setTimeout(r, timing.typingMs));
          await deliverSampleReply({ data: { conversationId: id } });
          setIsPeerTyping(false);
          await refresh();
        })();
      }
    },
  });

  const [giftNote, setGiftNote] = useState<string | null>(null);
  const gift = useMutation({
    mutationFn: (giftId: string) => sendGift({ data: { conversationId: id, giftId } }),
    onSuccess: async (res) => {
      if (!res.ok) {
        if (res.reason === "tokens") {
          setGiftNote(res.message ?? "Not enough tokens.");
          return;
        }
        onFail(res);
        return;
      }
      setGiftNote(null);
      setShowGifts(false);
      await refresh();
    },
  });

  const [tokenNote, setTokenNote] = useState<string | null>(null);
  const giftTokens = useMutation({
    mutationFn: (tokens: number) => sendGiftTokens({ data: { conversationId: id, tokens } }),
    onSuccess: async (res) => {
      if (!res.ok) {
        if (res.reason === "blocked") onFail(res);
        else setTokenNote(res.message ?? "Could not send tokens");
        return;
      }
      setTokenNote(null);
      setShowGifts(false);
      await refresh();
    },
  });

  const unlock = useMutation({
    mutationFn: (messageId: number) => unlockChatMessage({ data: { messageId } }),
    onSuccess: async (res) => {
      if (!res.ok) {
        if (res.reason === "need_plan" || res.reason === "paywall") {
          void navigate({ to: "/wallet" });
        }
        return;
      }
      await refresh();
    },
  });

  const video = useMutation({
    mutationFn: () => startVideo({ data: { conversationId: id } }),
    onSuccess: (res) => {
      if (!res.ok) {
        onFail(res);
        return;
      }
      void navigate({ to: "/call/$id", params: { id } });
    },
  });

  const voice = useMutation({
    mutationFn: () => startAudio({ data: { conversationId: id } }),
    onSuccess: (res) => {
      if (!res.ok) {
        onFail(res);
        return;
      }
      void navigate({ to: "/call/$id", params: { id }, search: { mode: "audio" } });
    },
  });

  const data = q.data;
  if (q.isPending) return <p className="px-5 text-muted">Opening…</p>;
  if (!data) return <p className="px-5 text-muted">This chat is gone.</p>;

  const costs = data.costs;

  return (
    <div className="flex h-[calc(100dvh-8rem)] flex-col px-5">
      <div className="flex items-center gap-3">
        <button
          type="button"
          data-testid="chat-header-profile"
          aria-label="View profile"
          className="flex min-w-0 flex-1 items-center gap-3 text-left"
          onClick={() => setShowProfile(true)}
        >
        <div className="size-12 shrink-0 overflow-hidden rounded-full">
          <Portrait name={data.peer.name} photo={data.peer.photo} hue={data.peer.hue} />
        </div>
        <div className="min-w-0 flex-1">
          <p className="font-medium">
            {maskName(data.peer.name)}
            {data.peer.age ? `, ${data.wallet.contact ? data.peer.age : ageRange(data.peer.age)}` : ""}
            {data.peer.sample ? (
              <span
                data-testid="chat-demo-label"
                className="ml-2 rounded-full border border-border px-2 py-0.5 text-[10px] font-semibold tracking-wide text-fg"
              >
                Demo profile
              </span>
            ) : null}
            {data.wallet.contact ? (
              <span
                data-testid="chat-contact-label"
                className="ml-2 rounded-full border border-border px-2 py-0.5 text-[10px] font-semibold tracking-wide text-fg"
              >
                Contact · free
              </span>
            ) : null}
          </p>
          <p className="text-xs text-muted" data-testid="peer-presence">
            {data.peer.sample
              ? "Not a real person · scripted replies · free chat"
              : data.peer.online
                ? "Online"
                : "Offline"}
            {statusLabel(data.peer.status) ? ` · ${statusLabel(data.peer.status)}` : ""}
            {badgeChip(data.peer.badge, data.peer.star) ? (
              <span data-testid="chat-badge"> · {badgeChip(data.peer.badge, data.peer.star)}</span>
            ) : null}
          </p>
        </div>
        </button>
        {showProfile ? <PeerProfileSheet conversationId={id} onClose={() => setShowProfile(false)} /> : null}
        <Link
          to="/wallet"
          data-testid="chat-token-chip"
          aria-label={`${data.wallet.credits} tokens, open wallet`}
          className="shrink-0 rounded-full border border-gold/60 bg-gold/15 px-2.5 py-1 text-xs font-semibold text-fg"
        >
          <span aria-hidden>🪙 </span>
          {data.wallet.credits}
        </Link>
        <SafetyMenu conversationId={id} peerName={data.peer.name} context="chat" />
        {data.wallet.demo ? null : (
        <>
        <button
          className="rounded-full border border-border px-3 py-1.5 text-xs"
          disabled={voice.isPending || isBlocked}
          onClick={() => voice.mutate()}
          aria-label="Voice call"
        >
          Voice
        </button>
        <button
          className="rounded-full border border-border px-3 py-1.5 text-xs"
          disabled={video.isPending || isBlocked}
          onClick={() => video.mutate()}
        >
          Video
        </button>
        </>
        )}
      </div>

      {data.wallet.can_make_free && eligible.data && !safetyQ.data?.blocked ? (
        <div className="mt-2 text-center">
          <button type="button" disabled={move.isPending} data-testid="move-free-chat"
            className="min-h-11 rounded-full border border-primary px-4 text-sm font-semibold text-primary disabled:opacity-50"
            onClick={() => {
              if (window.confirm("Move this conversation to Personal Chats for both of you? Messages, gifts and calls will be free permanently. No message or notification will be sent.")) move.mutate(data.peerId);
            }}>
            {move.isPending ? "Moving..." : "Move to free chat"}
          </button>
          {move.isError && <p role="alert" className="text-xs text-muted">Could not move this chat. Try again.</p>}
        </div>
      ) : null}

      {isPaused && !safetyQ.data?.blocked ? (
        <p className="mt-3 rounded-2xl border border-border bg-surface px-3 py-2 text-xs text-muted" data-testid="paused-banner">
          This chat is paused because Explore Mode is off. Turn it on at the top of Home to reply. Personal Chats are always free.
        </p>
      ) : q.data?.away && !isBlocked ? (
        <p className="mt-3 rounded-2xl border border-border bg-surface px-3 py-2 text-xs text-muted" data-testid="away-banner">
          Away, will see your message later. Tokens are only charged once your message is read.
        </p>
      ) : isBlocked || blockedNote ? (
        <p className="mt-3 rounded-2xl border border-border bg-surface px-3 py-2 text-xs text-muted" data-testid="blocked-banner">
          {safetyQ.data?.blockedByMe
            ? `You blocked ${data.peer.name}. Unblock from the ⚑ menu to message, call or send gifts.`
            : "You can't message, call or send gifts to this person."}
        </p>
      ) : null}

      {/* Free-sends / paywall banners only when the chat paywall switch is on (economy.ts). */}
      {!data.wallet.chat_paywall || data.wallet.has_plan ? null : data.wallet.free_sends_left <= 0 ? (
        <p data-testid="free-used-up" className="mt-3 rounded-2xl border border-border bg-surface px-3 py-2 text-xs text-muted">
          Today's free messages are used up ({data.wallet.free_sends_per_day} a day, back at midnight)
          {data.wallet.credits >= costs.sendMessage ? (
            <>. {costs.sendMessage} token per message now.</>
          ) : isTokenPacksEnabled() ? (
            <>
              . Buy{" "}
              <Link to="/wallet" className="text-gold underline">
                Starter
              </Link>{" "}
              or use tokens to keep chatting.
            </>
          ) : null}
        </p>
      ) : data.wallet.free_sends_left < 100 ? (
        <p className="mt-3 rounded-2xl border border-border bg-surface/60 px-3 py-2 text-xs text-muted">
          {data.wallet.free_sends_left} free message{data.wallet.free_sends_left === 1 ? "" : "s"} left today · first{" "}
          {data.wallet.free_reads_per_chat} replies free to read
        </p>
      ) : null}

      <div
        ref={listRef}
        data-testid="chat-list"
        onScroll={(e) => {
          const el = e.currentTarget;
          nearBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 120;
        }}
        className="mt-4 min-h-0 flex-1 space-y-2 overflow-y-auto"
      >
        {data.messages.every((m) => m.kind === "system") ? (
          <div data-testid="chat-empty" className="flex flex-col items-center py-8 text-center">
            <span className="empty-float text-5xl" aria-hidden>👋</span>
            <p className="mt-3 font-display text-xl">Say hi to {maskName(data.peer.name)}</p>
            <p className="mt-1 text-xs text-muted">Break the ice with a message or a 3D gift.</p>
            <div className="mt-4 flex gap-2">
              <button type="button" className="rounded-full border border-border px-4 py-2 text-sm" disabled={isBlocked} onClick={() => setText("Hi! 👋")}>
                Hi! 👋
              </button>
              {data.wallet.demo && data.wallet.chat_paywall ? null : (
                <button type="button" className="rounded-full bg-primary px-4 py-2 text-sm text-primary-fg" disabled={isBlocked} onClick={() => setShowGifts(true)}>
                  <span aria-hidden>🎁 </span>Send a 3D gift
                </button>
              )}
            </div>
          </div>
        ) : null}
        {data.messages.map((m) =>
          m.kind === "system" ? (
            <div key={m.id} className="mx-auto max-w-[95%] rounded-2xl border border-border bg-surface/80 px-3 py-2 text-center text-xs text-muted">
              {m.body}
            </div>
          ) : (
          <div
            key={m.id}
            className={`max-w-[85%] rounded-2xl px-3 py-2 text-sm ${
              m.sender === "me" ? "ml-auto bg-primary text-primary-fg" : "bg-surface text-fg"
            }`}
          >
            {m.locked ? (
              <div>
                <p className="text-muted">{m.body}</p>
                <button
                  type="button"
                  className="mt-2 rounded-full bg-gold/20 px-3 py-1 text-xs text-gold"
                  disabled={unlock.isPending}
                  onClick={() => unlock.mutate(m.id)}
                >
                  Unlock ·{" "}
                  {m.kind === "gift"
                    ? costs.unlockGift
                    : m.kind === "photo"
                      ? costs.unlockPhoto
                      : costs.unlockMessage}{" "}
                  tokens
                </button>
              </div>
            ) : m.kind === "gift" && isGift3DId(m.payload) ? (
              <button
                type="button"
                className="flex items-center gap-2 text-left"
                data-testid="gift3d-message"
                data-gift={m.payload}
                onClick={() => setPopup({ gift: m.payload as Gift3DId, key: `replay-${m.id}-${Date.now()}` })}
              >
                <img src={gift3dThumbUrl(m.payload as Gift3DId)} alt="" className="h-14 w-14 rounded-xl object-cover" />
                <span className="text-base">{m.body}</span>
              </button>
            ) : m.kind === "gift" ? (
              <p className="text-2xl">{m.body}</p>
            ) : m.sender !== "me" && mask(m.body).hidden > 0 && !revealed.has(m.id) ? (
              <div data-testid="masked-message">
                <p>{mask(m.body).text}</p>
                <button
                  type="button"
                  className="mt-1 text-[11px] text-muted underline"
                  onClick={() => setRevealed((r) => new Set(r).add(m.id))}
                >
                  Show hidden words
                </button>
              </div>
            ) : (
              <p>{m.body}</p>
            )}
          </div>
          )
        )}
        {isPeerTyping ? (
          <div className="max-w-[85%] rounded-2xl bg-surface px-4 py-3 text-sm text-muted">
            <span className="inline-flex gap-1">
              <span className="animate-bounce" style={{ animationDelay: "0ms" }}>.</span>
              <span className="animate-bounce" style={{ animationDelay: "150ms" }}>.</span>
              <span className="animate-bounce" style={{ animationDelay: "300ms" }}>.</span>
            </span>
            <span className="ml-2 text-xs">typing…</span>
          </div>
        ) : null}
      </div>

      <GameInviteCard t={ttt} peer={data.peer} onInvite={inviteToGame} />
      <GameBoard t={ttt} peer={data.peer} onInvite={inviteToGame} />
      <BoardInviteCard t={board} peer={data.peer} onInvite={inviteToBoard} />
      <BoardGameView t={board} peer={data.peer} onInvite={inviteToBoard} />
      {showPicker ? (
        <GamePicker
          onClose={() => setShowPicker(false)}
          onPick={(g) => {
            setShowPicker(false);
            if (g === "ttt") inviteToGame();
            else inviteToBoard(g);
          }}
        />
      ) : null}
      {showGifts ? <PrefetchGift3D /> : null}
      {popup ? <Gift3DPopup key={popup.key} id={popup.gift} onDone={() => setPopup(null)} /> : null}
      {showGifts ? (
        <div className="mt-2 flex flex-wrap gap-2 border-t border-border pt-2" data-testid="gift-picker">
          <div className="flex w-full items-center justify-between">
            <p className="text-sm font-semibold">Send a gift</p>
            <button type="button" className="rounded-full border border-border px-3 py-1 text-xs" onClick={() => setShowGifts(false)}>
              Cancel
            </button>
          </div>
          <div className="grid w-full grid-cols-4 gap-2" data-testid="gift3d-picker">
            {GIFT_3D_PRESETS.map((g) => (
              <button
                key={g.id}
                type="button"
                data-testid={`gift3d-pick-${g.id}`}
                className="flex flex-col items-center gap-1 rounded-2xl border border-border bg-surface p-1 text-[11px] disabled:opacity-50"
                disabled={gift.isPending}
                onClick={() => gift.mutate(g.id)}
              >
                <span className="grid h-14 w-14 place-items-center overflow-hidden rounded-xl bg-gradient-to-b from-primary/25 to-gold/20 ring-1 ring-white/10">
                  <img src={gift3dThumbUrl(g.id)} alt="" className="h-12 w-12 rounded-lg object-cover" loading="lazy" />
                </span>
                <span className="leading-tight">{g.label}</span>
                <span className="text-muted" data-testid={`gift3d-price-${g.id}`}>
                  {data.wallet.free_3d_gifts ? "free" : `${gift3DPrice(g.id)} token${gift3DPrice(g.id) === 1 ? "" : "s"}`}
                </span>
              </button>
            ))}
          </div>
          {giftNote ? <p className="w-full text-xs text-gold" data-testid="gift3d-note">{giftNote}</p> : null}
          {data.wallet.demo ? null : (
          <div className="chip-scroll flex w-full gap-2 overflow-x-auto pb-1 pr-6" data-testid="gift-legacy-row">
          {GIFT_PRESETS.map((g) => (
            <button
              key={g.id}
              type="button"
              className="shrink-0 whitespace-nowrap rounded-2xl border border-border bg-surface px-3 py-2 text-sm"
              disabled={gift.isPending}
              onClick={() => gift.mutate(g.id)}
            >
              {g.emoji} {g.label} · {data.wallet.free_gifts ? "free" : `${costs.sendGift} tokens`}
            </button>
          ))}
          </div>
          )}
          {data.wallet.can_gift_tokens && !data.wallet.demo ? (
            <div className="flex w-full flex-wrap items-center gap-2" data-testid="gift-tokens">
              <span className="text-xs text-muted">Gift tokens:</span>
              {costs.giftTokenAmounts.map((n) => (
                <button
                  key={n}
                  type="button"
                  data-tokens={n}
                  className="rounded-2xl border border-gold/50 bg-surface px-3 py-1.5 text-xs"
                  disabled={giftTokens.isPending}
                  onClick={() => giftTokens.mutate(n)}
                >
                  🪙 {n}
                </button>
              ))}
            </div>
          ) : null}
          {tokenNote ? <p className="w-full text-xs text-gold">{tokenNote}</p> : null}
        </div>
      ) : null}
      {data.wallet.woman_reply_free && data.wallet.chat_paywall ? (
        <p className="mt-1 text-[11px] text-muted" data-testid="reply-free">Replying to him is free for you.</p>
      ) : null}

      {abuseWarn ? (
        <p data-testid="abuse-warning" className="mt-2 rounded-2xl border border-gold/50 bg-surface px-3 py-2 text-xs text-gold">
          You have sent several messages with abusive words. People can report you, and repeated abuse can get your
          account suspended after a review. Please keep it respectful.{" "}
          <button type="button" className="underline" onClick={() => setAbuseWarn(false)}>
            OK
          </button>
        </p>
      ) : null}
      {badWordWarn ? (
        <div data-testid="bad-word-warning" className="mt-2 rounded-2xl border border-border bg-surface px-3 py-2 text-xs text-muted">
          Your message has words that will be hidden as #### for the other person. Send it anyway?
          <div className="mt-2 flex gap-2">
            <button type="button" className="rounded-full bg-primary px-3 py-1 text-primary-fg" disabled={send.isPending} onClick={() => send.mutate()}>
              Send anyway
            </button>
            <button type="button" className="rounded-full border border-border px-3 py-1" onClick={() => setBadWordWarn(false)}>
              Edit message
            </button>
          </div>
        </div>
      ) : null}
      <form
        className="mt-2 flex items-end gap-2 border-t border-border pt-3 pb-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (!text.trim()) return;
          if (hasBadWords(text) && !badWordWarn) {
            setBadWordWarn(true);
            return;
          }
          send.mutate();
        }}
      >
        {data.wallet.demo && data.wallet.chat_paywall ? null : (
          <button
            type="button"
            data-testid="gift-open"
            className="h-9 rounded-full border border-border px-3 text-sm"
            disabled={isBlocked}
            onClick={() => setShowGifts(true)}
          >
            🎁
          </button>
        )}
        <button
          type="button"
          data-testid="game-start"
          aria-label="Play a game"
          className="h-9 rounded-full border border-border px-3 text-sm"
          disabled={isBlocked || !ttt.ready || ttt.busy || !board.ready || board.busy}
          onClick={() => setShowPicker(true)}
        >
          🎮
        </button>
        <textarea
          ref={taRef}
          rows={1}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setBadWordWarn(false);
            // BUG-071: grow with the text, up to 4 lines.
            const el = e.currentTarget;
            el.style.height = "auto";
            el.style.height = `${Math.min(el.scrollHeight, 112)}px`;
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              e.currentTarget.form?.requestSubmit();
            }
          }}
          placeholder={
            !data.wallet.chat_paywall || data.wallet.has_plan || data.wallet.free_sends_left >= 100
              ? "Message"
              : data.wallet.free_sends_left > 0
                ? `Message (${data.wallet.free_sends_left} free left today)`
                : `Message (${costs.sendMessage} token)`
          }
          className="max-h-28 min-w-0 flex-1 resize-none rounded-2xl border border-border bg-surface px-4 py-2 text-sm leading-5"
        />
        <button
          type="submit"
          disabled={send.isPending || !text.trim() || isBlocked}
          className="h-9 rounded-full bg-primary px-4 text-sm text-primary-fg"
        >
          Send
        </button>
      </form>
      {data.wallet.contact ? (
        <p data-testid="contact-chat-note" className="pb-2 text-[10px] text-muted">
          Contact chat: messages, gifts and calls are always free.
        </p>
      ) : data.wallet.free_chat ? null : data.wallet.demo ? (
        <p data-testid="demo-chat-note" className="pb-2 text-[10px] text-muted">
          Demo profile: chatting and 3D gifts are free. Calls are only for real members.
        </p>
      ) : (
        <p data-testid="price-note" className="pb-2 text-[10px] text-muted">
          {data.wallet.free_sends_per_day} messages a day free, then {ECONOMY.sendMessageCredits} token · gifts from {ECONOMY.sendGiftCredits} ·
          voice {ECONOMY.audioCreditsPerMinute}/min · video {ECONOMY.videoCreditsPerMinute}/min (first {ECONOMY.videoFreeSeconds}s free).{" "}
          <span data-testid="early-prices-note">{EARLY_PRICES_NOTE}</span>
        </p>
      )}
    </div>
  );
}

/** Warms the 3D viewer chunk + models once the gift picker is opened. */
function PrefetchGift3D() {
  useEffect(() => prefetchGift3D(), []);
  return null;
}
