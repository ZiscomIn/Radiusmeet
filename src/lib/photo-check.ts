/**
 * Task 84 (+ old task 71): free on-device photo checks, run when a photo is chosen.
 *  - Adult check on every photo (nsfwjs MobileNetV2, model bundled in the app, works offline):
 *    clear adult -> refused; borderline -> allowed but held for admin review before others see it.
 *  - Main photo must show a real face (BlazeFace, model in /models/blazeface, ~460 KB); drawings
 *    / cartoons are refused for the main photo.
 * Both models are lazy-loaded on first use and cached. If a model cannot load (weak phone,
 * no WebGL), the photo is let through to admin review instead of being blocked.
 * e2e can set window.__rmPhotoCheck to replace the models (stub).
 */

export type PhotoVerdict = {
  /** false = refused (message tells why) */
  ok: boolean;
  /** true = held for admin review before others see it */
  review: boolean;
  /** why: adult, borderline, no-face, drawing, unavailable */
  reason?: string;
  message?: string;
};

export const NO_FACE_MESSAGE = "Please use a clear photo of yourself";
export const ADULT_MESSAGE = "This photo can't be used: adult content isn't allowed.";

type Stub = (dataUrl: string, needFace: boolean) => Promise<PhotoVerdict> | PhotoVerdict;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
let modelsPromise: Promise<{ nsfw: any; face: any }> | null = null;

function loadModels() {
  if (!modelsPromise) {
    modelsPromise = (async () => {
      const tf = await import("@tensorflow/tfjs");
      try {
        await tf.setBackend("webgl");
      } catch {
        await tf.setBackend("cpu");
      }
      await tf.ready();
      const [nsfwjs, blazeface] = await Promise.all([import("nsfwjs"), import("@tensorflow-models/blazeface")]);
      const [nsfw, face] = await Promise.all([
        nsfwjs.load("MobileNetV2"),
        blazeface.load({ modelUrl: "/models/blazeface/model.json", maxFaces: 3 }),
      ]);
      return { nsfw, face };
    })();
    modelsPromise.catch(() => {
      modelsPromise = null; // try again next time
    });
  }
  return modelsPromise;
}

/** BUG-079: warm the models in the background (no-op under the e2e stub). */
export function preloadPhotoModels() {
  if (typeof window === "undefined") return;
  if (typeof (globalThis as { __rmPhotoCheck?: Stub }).__rmPhotoCheck === "function") return;
  loadModels().catch(() => {});
}

function loadImage(dataUrl: string): Promise<HTMLImageElement> {
  return new Promise((res, rej) => {
    const img = new Image();
    img.onload = () => res(img);
    img.onerror = () => rej(new Error("image"));
    img.src = dataUrl;
  });
}

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return Promise.race([p, new Promise<T>((_, rej) => setTimeout(() => rej(new Error("timeout")), ms))]);
}

/** Decide from the model scores (exported for tests). */
export function verdictFromScores(
  s: { porn: number; hentai: number; sexy: number; drawing: number; faceScore: number; faceArea: number },
  needFace: boolean,
): PhotoVerdict {
  const adult = s.porn + s.hentai;
  if (adult >= 0.7) return { ok: false, review: false, reason: "adult", message: ADULT_MESSAGE };
  if (needFace) {
    if (s.drawing >= 0.6 || s.hentai >= 0.5) return { ok: false, review: false, reason: "drawing", message: NO_FACE_MESSAGE };
    if (s.faceScore < 0.85 || s.faceArea < 0.02) return { ok: false, review: false, reason: "no-face", message: NO_FACE_MESSAGE };
  }
  if (adult >= 0.3 || s.sexy >= 0.6) return { ok: true, review: true, reason: "borderline" };
  return { ok: true, review: false };
}

export async function checkPhoto(dataUrl: string, opts: { needFace: boolean }): Promise<PhotoVerdict> {
  const stub = (globalThis as { __rmPhotoCheck?: Stub }).__rmPhotoCheck;
  if (typeof stub === "function") return stub(dataUrl, opts.needFace);
  try {
    const { nsfw, face } = await withTimeout(loadModels(), 30_000);
    const img = await loadImage(dataUrl);
    const preds: Array<{ className: string; probability: number }> = await nsfw.classify(img, 5);
    const p = (n: string) => preds.find((x) => x.className === n)?.probability ?? 0;
    let faceScore = 0;
    let faceArea = 0;
    if (opts.needFace) {
      const faces: Array<{ probability?: number[] | number; topLeft: number[]; bottomRight: number[] }> =
        await face.estimateFaces(img, false);
      const w = img.naturalWidth || img.width || 1;
      const h = img.naturalHeight || img.height || 1;
      for (const f of faces) {
        const prob = Array.isArray(f.probability) ? f.probability[0] : Number(f.probability ?? 0);
        const area = Math.abs((f.bottomRight[0] - f.topLeft[0]) * (f.bottomRight[1] - f.topLeft[1])) / (w * h);
        if (prob > faceScore) {
          faceScore = prob;
          faceArea = area;
        }
      }
    }
    return verdictFromScores(
      { porn: p("Porn"), hentai: p("Hentai"), sexy: p("Sexy"), drawing: p("Drawing"), faceScore, faceArea },
      opts.needFace,
    );
  } catch (e) {
    console.warn("photo check unavailable, sending to admin review", e);
    return { ok: true, review: true, reason: "unavailable" };
  }
}
