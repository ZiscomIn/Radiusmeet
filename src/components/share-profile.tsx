import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import QRCode from "qrcode";
import jsQR from "jsqr";
import {
  getMyShare,
  parseShareCode,
  resetShareLink,
  saveQrImage,
  setShareEnabled,
  shareText,
} from "@/lib/share-link";

/** Task 46: share my profile (link + QR) and scan someone else's QR. */
export function ShareProfileBox() {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["my-share"], queryFn: () => getMyShare() });
  const [msg, setMsg] = useState<string | null>(null);
  const [qr, setQr] = useState<string | null>(null);
  const [showQr, setShowQr] = useState(false);
  const s = q.data;

  const toggle = useMutation({
    mutationFn: (on: boolean) => setShareEnabled(on),
    // BUG-049: stop an in-flight getMyShare from landing after us and flipping the box back.
    onMutate: async () => {
      await qc.cancelQueries({ queryKey: ["my-share"] });
    },
    onSettled: () => void qc.invalidateQueries({ queryKey: ["my-share"] }),
    onSuccess: (r) => {
      qc.setQueryData(["my-share"], r);
      setMsg(r.enabled ? "Sharing is on." : "Sharing is off. Your old link no longer works.");
    },
    onError: (e) => setMsg(e instanceof Error ? e.message : "Could not save."),
  });
  const reset = useMutation({
    mutationFn: () => resetShareLink(),
    onSuccess: (r) => {
      qc.setQueryData(["my-share"], r);
      setMsg("New link made. The old link and QR code no longer work.");
    },
    onError: (e) => setMsg(e instanceof Error ? e.message : "Could not reset."),
  });

  useEffect(() => {
    if (!s?.url) {
      setQr(null);
      return;
    }
    void QRCode.toDataURL(s.url, { width: 512, margin: 2 }).then(setQr);
  }, [s?.url]);

  if (!s) return null;
  const text = s.url ? `Meet me on RadiusMeet: ${s.url}` : "";
  return (
    <div className="mt-6 rounded-2xl border border-border p-4" data-testid="share-profile">
      <p className="text-sm font-medium">Share my profile</p>
      <p className="mt-1 text-xs text-muted">
        A link and QR code that open your profile in RadiusMeet. It shows your name, photos, bio and hobbies only: never your
        distance, area, age, email or phone.
        {s.womanDefaultOff ? " Off until you turn it on." : ""}
      </p>
      <label className="mt-3 flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          data-testid="share-toggle"
          checked={s.enabled}
          disabled={toggle.isPending || q.isFetching}
          onChange={(e) => toggle.mutate(e.target.checked)}
        />
        Let people open my profile from a link
      </label>
      {s.enabled && s.url ? (
        <>
          <p className="mt-3 break-all rounded-xl bg-surface px-3 py-2 text-xs" data-testid="share-url">
            {s.url}
          </p>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <button
              type="button"
              className="rounded-full bg-primary px-3 py-1.5 text-xs font-semibold text-primary-fg"
              onClick={() =>
                void shareText(text).then((how) => setMsg(how === "copied" ? "Link copied." : null))
              }
            >
              Share link
            </button>
            <button
              type="button"
              className="rounded-full border border-border px-3 py-1.5 text-xs"
              onClick={() => void navigator.clipboard?.writeText(s.url!).then(() => setMsg("Link copied."), () => setMsg(s.url))}
            >
              Copy
            </button>
            <button
              type="button"
              className="rounded-full border border-border px-3 py-1.5 text-xs"
              onClick={() => setShowQr((v) => !v)}
            >
              {showQr ? "Hide QR code" : "QR code"}
            </button>
            <button
              type="button"
              className="rounded-full border border-border px-3 py-1.5 text-xs"
              disabled={reset.isPending}
              onClick={() => {
                if (confirm("Make a new link? Anyone with the old link or QR code can no longer open your profile.")) reset.mutate();
              }}
            >
              Reset link
            </button>
          </div>
          {showQr && qr ? (
            <div className="mt-3 flex flex-col items-center gap-2">
              <img src={qr} alt="QR code for my profile link" data-testid="share-qr" className="h-48 w-48 rounded-xl bg-white p-2" />
              <button
                type="button"
                className="rounded-full border border-border px-3 py-1.5 text-xs"
                onClick={() => setMsg(saveQrImage(qr, `radiusmeet-${s.code}.png`))}
              >
                Save QR code
              </button>
            </div>
          ) : null}
        </>
      ) : null}
      <ScanQr onMessage={setMsg} />
      {msg ? (
        <p className="mt-2 text-xs text-muted" data-testid="share-msg">
          {msg}
        </p>
      ) : null}
    </div>
  );
}

function decodeImageData(img: ImageData): string | null {
  return jsQR(img.data, img.width, img.height)?.data ?? null;
}

/** Scan a RadiusMeet QR code with the camera, or pick a saved QR image. */
function ScanQr({ onMessage }: { onMessage: (m: string | null) => void }) {
  const navigate = useNavigate();
  const [scanning, setScanning] = useState(false);
  const video = useRef<HTMLVideoElement>(null);
  const file = useRef<HTMLInputElement>(null);

  const found = (text: string | null) => {
    const code = parseShareCode(text);
    if (!code) {
      onMessage(text ? "That QR code is not a RadiusMeet profile link." : "No QR code found.");
      return false;
    }
    setScanning(false);
    void navigate({ to: "/p/$code", params: { code } });
    return true;
  };

  useEffect(() => {
    if (!scanning) return;
    let stream: MediaStream | null = null;
    let stop = false;
    const canvas = document.createElement("canvas");
    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
      } catch {
        onMessage("Camera not available. Pick a QR image instead.");
        setScanning(false);
        return;
      }
      const v = video.current;
      if (!v || stop) return;
      v.srcObject = stream;
      await v.play().catch(() => {});
      const tick = () => {
        if (stop) return;
        if (v.videoWidth) {
          canvas.width = v.videoWidth;
          canvas.height = v.videoHeight;
          const c = canvas.getContext("2d", { willReadFrequently: true })!;
          c.drawImage(v, 0, 0);
          const text = decodeImageData(c.getImageData(0, 0, canvas.width, canvas.height));
          if (text && parseShareCode(text)) {
            found(text);
            return;
          }
        }
        setTimeout(tick, 250);
      };
      tick();
    })();
    return () => {
      stop = true;
      stream?.getTracks().forEach((t) => t.stop());
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scanning]);

  const fromFile = async (f: File) => {
    const url = URL.createObjectURL(f);
    try {
      const img = new Image();
      await new Promise((res, rej) => {
        img.onload = res;
        img.onerror = rej;
        img.src = url;
      });
      const canvas = document.createElement("canvas");
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      const c = canvas.getContext("2d")!;
      c.drawImage(img, 0, 0);
      found(decodeImageData(c.getImageData(0, 0, canvas.width, canvas.height)));
    } catch {
      onMessage("Could not read that image.");
    } finally {
      URL.revokeObjectURL(url);
    }
  };

  return (
    <div className="mt-4 border-t border-border pt-3">
      <div className="flex flex-wrap gap-2">
        <button type="button" className="rounded-full border border-border px-3 py-1.5 text-xs" onClick={() => setScanning((v) => !v)}>
          {scanning ? "Stop scanning" : "Scan a QR code"}
        </button>
        <button type="button" className="rounded-full border border-border px-3 py-1.5 text-xs" onClick={() => file.current?.click()}>
          Open a QR image
        </button>
        <input
          ref={file}
          type="file"
          accept="image/*"
          className="hidden"
          data-testid="scan-file"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void fromFile(f);
            e.target.value = "";
          }}
        />
      </div>
      {scanning ? <video ref={video} muted playsInline className="mt-3 w-full rounded-xl" data-testid="scan-video" /> : null}
    </div>
  );
}
