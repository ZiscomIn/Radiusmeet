/** Task 55: free emoji bar under any game board; the emoji floats over the board for both players. */
import { useEffect, useRef, useState } from "react";
import { REACTION_EMOJIS, REACTION_GAP_MS, reactionStore } from "@/lib/game-reactions";

type Pop = { id: string; emoji: string; mine: boolean; x: number };

export function GameReactions({ me, peer, remote, isBot }: { me: string; peer: string; remote: boolean; isBot: boolean }) {
  const pairId = [me, peer].sort().join("_");
  const [pops, setPops] = useState<Pop[]>([]);
  const [coolUntil, setCoolUntil] = useState(0);
  const [, tick] = useState(0);
  const seen = useRef(new Set<string>());
  const mineCount = useRef(0);
  const store = reactionStore(remote);

  useEffect(() => {
    return store.watch(pairId, (r) => {
      if (seen.current.has(r.k)) return;
      seen.current.add(r.k);
      const id = r.k;
      setPops((p) => [...p.slice(-5), { id, emoji: r.emoji, mine: r.by === me, x: 15 + Math.random() * 70 }]);
      setTimeout(() => setPops((p) => p.filter((x) => x.id !== id)), 2200);
      // Demo opponent sometimes reacts back (every other time).
      if (isBot && r.by === me && mineCount.current++ % 2 === 0) {
        const pick = REACTION_EMOJIS[Math.floor(Math.random() * REACTION_EMOJIS.length)];
        setTimeout(() => void store.send(pairId, peer, pick).catch(() => {}), 900 + Math.random() * 900);
      }
    });
  }, [store, pairId, me, peer, isBot]);

  const now = Date.now();
  const cooling = now < coolUntil;
  useEffect(() => {
    if (!cooling) return;
    const t = setTimeout(() => tick((n) => n + 1), coolUntil - now + 20);
    return () => clearTimeout(t);
  }, [cooling, coolUntil, now]);

  const send = (emoji: string) => {
    if (Date.now() < coolUntil) return;
    setCoolUntil(Date.now() + REACTION_GAP_MS);
    void store.send(pairId, me, emoji).catch((e) => console.warn("reaction failed", e));
  };

  return (
    <>
      <style>{`@keyframes rm-react-float{0%{transform:translateY(0) scale(.6);opacity:0}15%{transform:translateY(-10px) scale(1.25);opacity:1}100%{transform:translateY(-140px) scale(1);opacity:0}}`}</style>
      <div className="pointer-events-none absolute inset-x-0 bottom-24 z-50 h-0">
        {pops.map((p) => (
          <span
            key={p.id}
            data-testid="game-react-pop"
            data-emoji={p.emoji}
            data-by={p.mine ? "me" : "peer"}
            className="absolute text-4xl drop-shadow"
            style={{ left: `${p.x}%`, animation: "rm-react-float 2.2s ease-out forwards" }}
          >
            {p.emoji}
          </span>
        ))}
      </div>
      <div data-testid="game-react-bar" data-cooling={cooling ? "1" : "0"} className="flex gap-1 rounded-full border border-border bg-surface px-2 py-1" aria-label="Send a free reaction">
        {REACTION_EMOJIS.map((e, i) => (
          <button
            key={e}
            type="button"
            data-testid={`game-react-${i}`}
            disabled={cooling}
            onClick={() => send(e)}
            className="rounded-full px-1 text-lg leading-none disabled:opacity-40"
          >
            {e}
          </button>
        ))}
      </div>
    </>
  );
}
