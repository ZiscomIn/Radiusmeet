//#region src/lib/sounds.ts
/**
* Task 94: a short soft sound (and a light vibration) for a new incoming message and for the
* opponent's tic-tac-toe move. The sound is generated with Web Audio (no audio file shipped).
* Settings are stored only on this phone (localStorage); both default to on.
*/
var SOUND_KEY = "rm_sound_on";
var VIBRATE_KEY = "rm_vibrate_on";
function readFlag(key) {
	try {
		return typeof localStorage === "undefined" || localStorage.getItem(key) !== "0";
	} catch {
		return true;
	}
}
function writeFlag(key, on) {
	try {
		localStorage.setItem(key, on ? "1" : "0");
	} catch {}
}
function getFeedbackSettings() {
	return {
		sound: readFlag(SOUND_KEY),
		vibrate: readFlag(VIBRATE_KEY)
	};
}
function setSoundOn(on) {
	writeFlag(SOUND_KEY, on);
}
function setVibrateOn(on) {
	writeFlag(VIBRATE_KEY, on);
}
var audioCtx = null;
function ctx() {
	if (typeof window === "undefined") return null;
	const AC = window.AudioContext || window.webkitAudioContext;
	if (!AC) return null;
	if (!audioCtx) audioCtx = new AC();
	if (audioCtx.state === "suspended") audioCtx.resume().catch(() => {});
	return audioCtx;
}
function tone(kind) {
	const ac = ctx();
	if (!ac) return;
	const notes = kind === "message" ? [880, 1175] : [660];
	const t0 = ac.currentTime;
	notes.forEach((f, i) => {
		const osc = ac.createOscillator();
		const gain = ac.createGain();
		osc.type = "sine";
		osc.frequency.value = f;
		const start = t0 + i * .09;
		gain.gain.setValueAtTime(1e-4, start);
		gain.gain.exponentialRampToValueAtTime(.08, start + .015);
		gain.gain.exponentialRampToValueAtTime(1e-4, start + .16);
		osc.connect(gain).connect(ac.destination);
		osc.start(start);
		osc.stop(start + .18);
	});
}
function buzz(kind) {
	const haptics = window.Capacitor?.Plugins?.Haptics;
	if (haptics?.impact) {
		haptics.impact({ style: kind === "message" ? "MEDIUM" : "LIGHT" }).catch(() => navigator.vibrate?.(30));
		return;
	}
	navigator.vibrate?.(kind === "message" ? 40 : 20);
}
/** Play the feedback for something the OTHER person did (never call it for my own actions). */
function playFeedback(kind) {
	if (kind === "message" && typeof document !== "undefined" && (document.hidden || localStorage.getItem("rm_alert_mode") === "off")) return;
	if (typeof window === "undefined") return;
	const s = getFeedbackSettings();
	(window.__rmFeedback ??= []).push({
		kind,
		sound: s.sound,
		vibrate: s.vibrate
	});
	try {
		if (s.sound) tone(kind);
		if (s.vibrate) buzz(kind);
	} catch {}
}
//#endregion
export { setVibrateOn as i, playFeedback as n, setSoundOn as r, getFeedbackSettings as t };
