import { createFileRoute, redirect } from "@tanstack/react-router";
import { useState } from "react";
import { GIFT_3D_IDS, Gift3DPopup, gift3dThumbUrl, prefetchGift3D, type Gift3DId } from "@/components/gift-3d";

// Task 77 (step A): developer demo for the 3D gift popup. Not linked from the app UI.
// /gift-demo?gift=<id>&ms=<duration> auto-plays one gift (used by e2e screenshots).
// Dev builds only: production builds redirect to the home page.
export const Route = createFileRoute("/gift-demo")({
  beforeLoad: () => {
    if (!import.meta.env.DEV) throw redirect({ to: "/" });
  },
  validateSearch: (s: Record<string, unknown>): { gift?: string; ms?: number } => ({
    gift: typeof s.gift === "string" ? s.gift : undefined,
    ms: s.ms === undefined ? undefined : Number(s.ms),
  }),
  component: GiftDemo,
});

function GiftDemo() {
  const search = Route.useSearch();
  const initial = (GIFT_3D_IDS as readonly string[]).includes(search.gift ?? "") ? (search.gift as Gift3DId) : null;
  const [playing, setPlaying] = useState<{ id: Gift3DId; n: number } | null>(initial ? { id: initial, n: 0 } : null);
  const ms = search.ms && search.ms > 0 ? search.ms : 6000;
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-4 p-5">
      <h1 className="text-xl font-semibold">3D gift demo</h1>
      <div className="grid grid-cols-2 gap-3" onPointerEnter={() => prefetchGift3D()}>
        {GIFT_3D_IDS.map((id) => (
          <button
            key={id}
            type="button"
            data-testid={`gift-demo-${id}`}
            className="flex flex-col items-center gap-2 rounded-2xl border border-border p-3 text-sm"
            onClick={() => setPlaying((p) => ({ id, n: (p?.n ?? 0) + 1 }))}
          >
            <img src={gift3dThumbUrl(id)} alt="" className="h-24 w-24 rounded-xl object-cover" />
            {id}
          </button>
        ))}
      </div>
      {playing && <Gift3DPopup key={`${playing.id}-${playing.n}`} id={playing.id} durationMs={ms} onDone={() => setPlaying(null)} />}
    </main>
  );
}
