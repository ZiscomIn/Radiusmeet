import { useEffect, useRef, useState } from "react";
import { isNativeApp } from "@/lib/billing";

/** Task 29: random pose, so an old photo can't be used. */
export const SELFIE_POSES = [
  "Touch your nose with one finger",
  "Show two fingers next to your face",
  "Put one hand on your head",
  "Give a thumbs up next to your chin",
  "Cover one eye with your hand",
  "Touch your ear",
] as const;

export function randomPose(): string {
  return SELFIE_POSES[Math.floor(Math.random() * SELFIE_POSES.length)]!;
}

/**
 * Live front-camera selfie (no gallery / file picker). Calls onCapture with a small JPEG.
 */
export function SelfieCapture({ onCapture, busy }: { onCapture: (data: string, pose: string) => void; busy?: boolean }) {
  const video = useRef<HTMLVideoElement>(null);
  const [pose, setPose] = useState(() => randomPose());
  const [error, setError] = useState<string | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let stream: MediaStream | null = null;
    let stopped = false;
    if (!navigator.mediaDevices?.getUserMedia) {
      setError("This device has no camera access. Use the app on your phone.");
      return;
    }
    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: "user" }, audio: false })
      .then((s) => {
        if (stopped) {
          s.getTracks().forEach((t) => t.stop());
          return;
        }
        stream = s;
        if (video.current) {
          video.current.srcObject = s;
          void video.current.play().catch(() => {});
        }
        setReady(true);
      })
      .catch(() =>
        setError(
          isNativeApp()
            ? "Allow the camera in app settings (Settings → Apps → RadiusMeet → Permissions) to take your selfie."
            : "Allow the camera to take your selfie.",
        ),
      );
    return () => {
      stopped = true;
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  function take() {
    const v = video.current;
    if (!v || !v.videoWidth) return;
    const w = 320;
    const h = Math.round((v.videoHeight / v.videoWidth) * w);
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const ctx = c.getContext("2d");
    if (!ctx) return;
    // Mirror like the preview so the pose looks the same.
    ctx.translate(w, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(v, 0, 0, w, h);
    onCapture(c.toDataURL("image/jpeg", 0.7), pose);
  }

  return (
    <div className="rounded-2xl border border-border bg-bg p-3" data-testid="selfie-capture">
      <p className="text-sm font-medium">Live selfie</p>
      <p className="text-xs text-muted">
        Pose: <strong className="text-gold" data-testid="selfie-pose">{pose}</strong>{" "}
        <button type="button" className="underline" onClick={() => setPose(randomPose())}>
          another pose
        </button>
      </p>
      {error ? (
        <p className="mt-2 text-xs text-gold">{error}</p>
      ) : (
        <video ref={video} muted playsInline className="mt-2 aspect-[3/4] w-40 -scale-x-100 rounded-xl bg-surface object-cover" />
      )}
      <button
        type="button"
        data-testid="selfie-take"
        className="mt-2 rounded-full bg-primary px-4 py-1.5 text-sm text-primary-fg"
        disabled={!ready || busy}
        onClick={take}
      >
        Take selfie
      </button>
      <p className="mt-1 text-[11px] text-muted">Only our team sees this photo. It is never shown on your profile.</p>
    </div>
  );
}
