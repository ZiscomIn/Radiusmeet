/**
 * Task 94: a short soft sound (and a light vibration) for a new incoming message and for the
 * opponent's tic-tac-toe move. The sound is generated with Web Audio (no audio file shipped).
 * Settings are stored only on this phone (localStorage); both default to on.
 */
const SOUND_KEY = "rm_sound_on";
const VIBRATE_KEY = "rm_vibrate_on";

export type FeedbackKind = "message" | "move";

function readFlag(key: string): boolean {
  try {
    return typeof localStorage === "undefined" || localStorage.getItem(key) !== "0";
  } catch {
    return true;
  }
}
function writeFlag(key: string, on: boolean) {
  try {
    localStorage.setItem(key, on ? "1" : "0");
  } catch {
    /* storage unavailable */
  }
}

export function getFeedbackSettings() {
  return { sound: readFlag(SOUND_KEY), vibrate: readFlag(VIBRATE_KEY) };
}
export function setSoundOn(on: boolean) {
  writeFlag(SOUND_KEY, on);
}
export function setVibrateOn(on: boolean) {
  writeFlag(VIBRATE_KEY, on);
}

let audioCtx: AudioContext | null = null;
function ctx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return null;
  if (!audioCtx) audioCtx = new AC();
  if (audioCtx.state === "suspended") void audioCtx.resume().catch(() => {});
  return audioCtx;
}

function tone(kind: FeedbackKind) {
  const ac = ctx();
  if (!ac) return;
  const notes = kind === "message" ? [880, 1175] : [660];
  const t0 = ac.currentTime;
  notes.forEach((f, i) => {
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = "sine";
    osc.frequency.value = f;
    const start = t0 + i * 0.09;
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(0.08, start + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.16);
    osc.connect(gain).connect(ac.destination);
    osc.start(start);
    osc.stop(start + 0.18);
  });
}

function buzz(kind: FeedbackKind) {
  const w = window as unknown as {
    Capacitor?: { Plugins?: { Haptics?: { impact?: (o: { style: string }) => Promise<void> } } };
  };
  const haptics = w.Capacitor?.Plugins?.Haptics;
  if (haptics?.impact) {
    void haptics.impact({ style: kind === "message" ? "MEDIUM" : "LIGHT" }).catch(() => navigator.vibrate?.(30));
    return;
  }
  navigator.vibrate?.(kind === "message" ? 40 : 20);
}

/** Play the feedback for something the OTHER person did (never call it for my own actions). */
export function playFeedback(kind: FeedbackKind) {
  if (kind === "message" && typeof document !== "undefined" && (document.hidden || localStorage.getItem("rm_alert_mode") === "off")) return;
  if (typeof window === "undefined") return;
  const s = getFeedbackSettings();
  const log = ((window as unknown as { __rmFeedback?: Array<{ kind: FeedbackKind; sound: boolean; vibrate: boolean }> }).__rmFeedback ??= []);
  log.push({ kind, sound: s.sound, vibrate: s.vibrate });
  try {
    if (s.sound) tone(kind);
    if (s.vibrate) buzz(kind);
  } catch {
    /* audio / vibration unavailable */
  }
}
