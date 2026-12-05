import { useState } from "react";
import { createPortal } from "react-dom";
import type { SpenderBadge } from "@/lib/economy";
import { BADGE_INFO } from "@/lib/economy";

/** Task 99/99b: small looping animated 3D badge (trophy/diamond/crown/heart, Blender-rendered WebP) on Discover cards. Tap to enlarge. */
export type BadgeKind = SpenderBadge | "star" | "founding";

export function badgeKindFor(p: {
  badge?: SpenderBadge | null;
  star?: boolean;
  founding?: boolean;
}): BadgeKind | null {
  if (p.star) return "star";
  if (p.badge) return p.badge;
  if (p.founding) return "founding";
  return null;
}

const label = (k: BadgeKind) =>
  k === "founding" ? "Founding member" : BADGE_INFO[k].label;

export function BadgeCoin({ kind }: { kind: BadgeKind }) {
  const [open, setOpen] = useState(false);
  const src = `/badges/${kind}.webp`;
  return (
    <>
      <button
        type="button"
        data-testid="badge-coin"
        data-badge={kind}
        aria-label={`${label(kind)} badge`}
        onPointerDown={(e) => e.stopPropagation()}
        onClick={(e) => {
          e.stopPropagation();
          setOpen(true);
        }}
        className="absolute top-2 right-2 z-10 grid h-16 w-16 place-items-center"
      >
        <img
          src={src}
          alt=""
          width={64}
          height={64}
          className="badge-anim h-16 w-16 drop-shadow-[0_4px_8px_rgba(0,0,0,0.5)]"
          draggable={false}
        />
      </button>
      {open && typeof document !== "undefined"
        ? createPortal(
            <div
              data-testid="badge-coin-view"
              className="fixed inset-0 z-[60] flex flex-col items-center justify-center gap-3 bg-black/80"
              onClick={() => setOpen(false)}
            >
              <img
                src={src}
                alt={`${label(kind)} badge`}
                width={220}
                height={220}
                className="h-56 w-56"
              />
              <p className="font-display text-2xl text-white">{label(kind)}</p>
              <p className="text-xs text-white/70">Tap to close</p>
            </div>,
            document.body,
          )
        : null}
    </>
  );
}
