import { n as __exportAll } from "../server.js";
import { L as ageRange, b as getFirebaseDb } from "./contacts-remote-C-JXJlkX.js";
import { Dn as GIFT_PRESETS, En as GIFT_3D_PRESETS, Mn as isTokenPacksEnabled, Tn as ECONOMY, U as getSessionUserId, Y as isBlockedEitherWay, jn as isGift3DId, kn as gift3DPrice, wn as EARLY_PRICES_NOTE } from "./local-store-BzWQ087i.js";
import { n as playFeedback } from "./sounds-DKd39Rwk.js";
import { r as Route } from "./router-DZjuSdSW.js";
import { n as SHARE_BASE_URL, t as AppGate } from "./app-gate-tzkr4QkR.js";
import { Ct as unlockChatMessage, F as getSampleReplyTiming, Gt as useWordFilter, Ht as noteAbusiveSend, It as statusLabel, Mt as remoteChatUid, O as getChat, P as getSafetyState, Rt as hasBadWords, it as sendMessage, k as getChatPeerProfile, nt as sendGift, rt as sendGiftTokens, st as setExtraPhotosAccess, tt as sendGameInviteLine, vt as startAudio, w as deliverSampleReply, wt as watchRemoteChat, y as badgeChip, yt as startVideo } from "./local-api-DyOqF7My.js";
import { t as Portrait } from "./portrait-LKJlIndd.js";
import { t as SafetyMenu } from "./safety-menu-UGSEzIdE.js";
import { i as prefetchGift3D, n as Gift3DPopup, r as gift3dThumbUrl } from "./gift-3d-Cpdz-eB5.js";
import { Component, Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { Fragment, jsx, jsxs } from "react/jsx-runtime";
import { collection, deleteDoc, doc, onSnapshot, runTransaction, serverTimestamp, setDoc, updateDoc } from "firebase/firestore";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
var STARTS = [0, 26];
var SAFE = [
	0,
	8,
	13,
	21,
	26,
	34,
	39,
	47
];
var absSquare = (side, p) => (STARTS[side] + p) % 52;
function movableTokens(s, side, roll = s.roll) {
	const out = [];
	s.t[side].forEach((p, i) => {
		if (p === -1 ? roll === 6 : p !== 56 && p + roll <= 56) out.push(i);
	});
	return out;
}
var ludo = {
	kind: "ludo",
	title: "Ludo",
	emoji: "🎲",
	rules: [
		"Each player has 4 pieces in their corner (you are red or yellow). Tap Roll, then tap the piece to move.",
		"Roll a 6 to bring a piece out onto your start square.",
		"Pieces go once around the board, then up your own coloured path to the centre (home).",
		"Land on your opponent's piece to send it back to their corner, except on the star and start squares (safe).",
		"Roll a 6, send a piece back or reach home and you roll again. Three 6s in a row lose the turn.",
		"You need the exact number to reach home. If no piece can move, the turn passes.",
		"Bring all 4 pieces home first to win. It's just for fun: nothing is won or lost."
	],
	init: () => ({
		t: [[
			-1,
			-1,
			-1,
			-1
		], [
			-1,
			-1,
			-1,
			-1
		]],
		roll: 0,
		sixes: 0,
		last: null
	}),
	apply(s, side, m) {
		const foe = 1 - side;
		if ("roll" in m) {
			if (s.roll) return "pick_a_piece";
			const roll = m.roll;
			if (!Number.isInteger(roll) || roll < 1 || roll > 6) return "bad_roll";
			const sixes = roll === 6 ? s.sixes + 1 : 0;
			if (sixes >= 3 || !movableTokens(s, side, roll).length) return {
				s: {
					...s,
					roll: 0,
					sixes: 0,
					last: {
						side,
						roll,
						pass: true
					}
				},
				next: foe
			};
			return {
				s: {
					...s,
					roll,
					sixes
				},
				next: side
			};
		}
		if (!("token" in m)) return "bad_move";
		const i = m.token;
		if (!s.roll) return "roll_first";
		if (!Number.isInteger(i) || !movableTokens(s, side).includes(i)) return "illegal";
		const t = [s.t[0].slice(), s.t[1].slice()];
		const from = t[side][i];
		const to = from === -1 ? 0 : from + s.roll;
		t[side][i] = to;
		let cut = false;
		if (to <= 50) {
			const sq = absSquare(side, to);
			if (!SAFE.includes(sq)) t[foe] = t[foe].map((p) => p >= 0 && p <= 50 && absSquare(foe, p) === sq ? (cut = true, -1) : p);
		}
		const win = t[side].every((p) => p === 56);
		const again = !win && (s.roll === 6 || cut || to === 56);
		return {
			s: {
				t,
				roll: 0,
				sixes: again && s.roll === 6 ? s.sixes : 0,
				last: {
					side,
					roll: s.roll,
					token: i,
					from,
					to,
					cut
				}
			},
			next: again ? side : foe,
			win
		};
	},
	bot(s, side) {
		if (!s.roll) return { roll: Math.floor(Math.random() * 6) + 1 };
		const l = movableTokens(s, side);
		if (!l.length) return null;
		return { token: l.reduce((a, b) => s.t[side][b] > s.t[side][a] ? b : a) };
	}
};
//#endregion
//#region src/lib/boardgames/ludo-path.ts
/** Task 54b: shared geometry for the ludo boards (2D grid + 3D scene).
* Grid units: the board is 15x15, x = column 0..15 left to right, y = row 0..15 top to bottom.
* scripts/3d/ludo_build.py builds the 3D board with the SAME track, so pieces stand on the modelled squares. */
/** The 52 track squares [row, col], index 0 = red's start (6,1). */
var TRACK = (() => {
	const t = [];
	for (let c = 1; c <= 5; c++) t.push([6, c]);
	for (let r = 5; r >= 0; r--) t.push([r, 6]);
	t.push([0, 7]);
	for (let r = 0; r <= 5; r++) t.push([r, 8]);
	for (let c = 9; c <= 14; c++) t.push([6, c]);
	t.push([7, 14]);
	for (let c = 14; c >= 9; c--) t.push([8, c]);
	for (let r = 9; r <= 14; r++) t.push([r, 8]);
	t.push([14, 7]);
	for (let r = 14; r >= 9; r--) t.push([r, 6]);
	for (let c = 5; c >= 0; c--) t.push([8, c]);
	t.push([7, 0]);
	t.push([6, 0]);
	return t;
})();
/** Yard spots (centre points, grid units): red top-left, yellow bottom-right. */
var YARD_C = [[3, 3], [12, 12]];
var YARD_OFF = [
	[-.9, -.9],
	[.9, -.9],
	[-.9, .9],
	[.9, .9]
];
/** Centre point (x, y in grid units) of piece i of `side` at progress p. */
function pieceXY(side, p, i) {
	if (p === -1) return [YARD_C[side][0] + YARD_OFF[i][0], YARD_C[side][1] + YARD_OFF[i][1]];
	let r, c;
	if (p <= 50) [r, c] = TRACK[absSquare(side, p)];
	else if (p < 56) [r, c] = side === 0 ? [7, p - 50] : [7, 14 - (p - 50)];
	else return [7.5 + (side === 0 ? -.75 : .75), 7.5 + (i - 1.5) * .32];
	return [c + .5, r + .5];
}
/** Progress values a piece passes through, one box at a time (excluding `from`). */
function walkPath(from, to) {
	if (from === to) return [];
	if (from === -1) return to === 0 ? [0] : [to];
	if (to === -1 || to < from) return [to];
	const out = [];
	for (let p = from + 1; p <= to; p++) out.push(p);
	return out;
}
//#endregion
//#region src/components/boardgames/use-ludo-walk.ts
/** Task 54b: plays each ludo move as an animation, the same on both phones: the die rolls, then the
* piece walks ONE BOX AT A TIME to its new square (never jumps straight there); a piece that was cut
* then flies back to its yard. Moves that arrive while one is playing are queued. Used by 2D and 3D. */
var LUDO_DICE_MS = 1100;
var copy = (t) => [t[0].slice(), t[1].slice()];
function useLudoWalk(s) {
	const [w, setW] = useState({
		shown: copy(s.t),
		step: null,
		dice: null,
		busy: false
	});
	const planned = useRef(copy(s.t));
	const shown = useRef(copy(s.t));
	const prev = useRef({
		last: JSON.stringify(s.last),
		roll: s.roll,
		diced: s.roll > 0
	});
	const queue = useRef([]);
	const running = useRef(false);
	const timer = useRef(null);
	const k = typeof window !== "undefined" && (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false) ? .25 : 1;
	useEffect(() => () => {
		if (timer.current) clearTimeout(timer.current);
	}, []);
	const key = JSON.stringify([
		s.t,
		s.roll,
		s.last
	]);
	useEffect(() => {
		const p = prev.current;
		const lastKey = JSON.stringify(s.last);
		const newLast = lastKey !== p.last;
		if (s.roll && s.roll !== p.roll) {
			queue.current.push({
				kind: "dice",
				roll: s.roll
			});
			p.diced = true;
		}
		const l = s.last;
		if (newLast && l) {
			if ("pass" in l) queue.current.push({
				kind: "dice",
				roll: l.roll
			});
			else {
				if (!p.diced) queue.current.push({
					kind: "dice",
					roll: l.roll
				});
				if (planned.current[l.side][l.token] === l.from && s.t[l.side][l.token] === l.to) {
					queue.current.push({
						kind: "walk",
						who: l.side,
						i: l.token,
						path: walkPath(l.from, l.to)
					});
					planned.current[l.side][l.token] = l.to;
				}
			}
			p.diced = s.roll > 0 && s.roll !== p.roll;
		}
		for (const who of [0, 1]) s.t[who].forEach((to, i) => {
			const from = planned.current[who][i];
			if (from !== to) queue.current.push({
				kind: "walk",
				who,
				i,
				path: walkPath(from, to)
			});
			planned.current[who][i] = to;
		});
		p.last = lastKey;
		p.roll = s.roll;
		pump();
	}, [key]);
	function pump() {
		if (running.current) return;
		const job = queue.current.shift();
		if (!job) {
			setW({
				shown: copy(shown.current),
				step: null,
				dice: null,
				busy: false
			});
			return;
		}
		running.current = true;
		const done = () => {
			running.current = false;
			pump();
		};
		if (job.kind === "dice") {
			const dur = LUDO_DICE_MS * k;
			setW({
				shown: copy(shown.current),
				step: null,
				dice: {
					roll: job.roll,
					t0: performance.now(),
					dur
				},
				busy: true
			});
			timer.current = setTimeout(done, dur);
			return;
		}
		let n = 0;
		const next = () => {
			if (n >= job.path.length) return done();
			const from = shown.current[job.who][job.i];
			const to = job.path[n++];
			const dur = Math.max(1, (to === -1 || to < from ? 900 : 360) * k);
			setW({
				shown: copy(shown.current),
				step: {
					who: job.who,
					i: job.i,
					from,
					to,
					t0: performance.now(),
					dur
				},
				dice: null,
				busy: true
			});
			timer.current = setTimeout(() => {
				shown.current[job.who][job.i] = to;
				next();
			}, dur);
		};
		next();
	}
	return w;
}
/** Drawn point (grid units) + hop lift (0..1) of a piece right now. */
function ludoXY(w, who, i, now) {
	const st = w.step;
	if (st && st.who === who && st.i === i) {
		const p = Math.min(1, Math.max(0, (now - st.t0) / st.dur));
		const e = p < .5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
		const [ax, ay] = pieceXY(who, st.from, i);
		const [bx, by] = pieceXY(who, st.to, i);
		const far = st.to === -1 || st.to < st.from;
		return {
			x: ax + (bx - ax) * e,
			y: ay + (by - ay) * e,
			lift: Math.sin(Math.PI * p) * (far ? 2.2 : 1)
		};
	}
	const [x, y] = pieceXY(who, w.shown[who][i], i);
	return {
		x,
		y,
		lift: 0
	};
}
/** Small offsets for pieces that share a track square, so all stay visible. */
function stackOffsets(w) {
	const groups = /* @__PURE__ */ new Map();
	for (const who of [0, 1]) w.shown[who].forEach((p, i) => {
		if (p === -1 || p === 56 || w.step && w.step.who === who && w.step.i === i) return;
		const [x, y] = pieceXY(who, p, i);
		const g = `${x},${y}`;
		groups.set(g, [...groups.get(g) ?? [], `${who}-${i}`]);
	});
	const out = /* @__PURE__ */ new Map();
	for (const ids of groups.values()) {
		if (ids.length < 2) continue;
		ids.forEach((id, n) => {
			const a = n / ids.length * Math.PI * 2 + Math.PI / 4;
			out.set(id, [Math.cos(a) * .2, Math.sin(a) * .2]);
		});
	}
	return out;
}
//#endregion
//#region src/lib/boardgames/snakes.ts
var LADDERS = {
	1: 38,
	4: 14,
	9: 31,
	21: 42,
	28: 84,
	36: 44,
	51: 67,
	71: 91,
	80: 100
};
var SNAKES = {
	16: 6,
	47: 26,
	49: 11,
	56: 53,
	62: 19,
	64: 60,
	87: 24,
	93: 73,
	95: 75,
	98: 78
};
var PASS_BACKUP_MS = 3e4;
var snakes = {
	kind: "snakes",
	title: "Snakes and ladders",
	emoji: "🐍",
	rules: [
		"Both players start off the board. On your turn a big die appears: tap it to roll; your piece moves that many squares.",
		"You have 8 seconds to tap the die. If you don't, your turn passes to the other player.",
		"Land on the foot of a ladder: climb up. Land on a snake's head: slide down to its tail.",
		"You need the exact number to reach 100. A roll that goes past 100 doesn't move you.",
		"Roll a 6, or climb a ladder, and you roll again.",
		"The first to reach square 100 wins. It's just for fun: nothing is won or lost."
	],
	init: () => ({
		pos: [0, 0],
		last: null
	}),
	apply(s, side, m) {
		const from = s.pos[side];
		if (m && "pass" in m && m.pass === true) return {
			s: {
				pos: s.pos,
				last: {
					side,
					roll: 0,
					from,
					to: from,
					pass: true
				}
			},
			next: 1 - side
		};
		const roll = m?.roll;
		if (!Number.isInteger(roll) || roll < 1 || roll > 6) return "bad_roll";
		let to = from + roll;
		if (to > 100) to = from;
		const ladder = LADDERS[to] != null;
		to = LADDERS[to] ?? SNAKES[to] ?? to;
		const pos = s.pos.slice();
		pos[side] = to;
		const win = to === 100;
		return {
			s: {
				pos,
				last: {
					side,
					roll,
					from,
					to
				}
			},
			next: (roll === 6 || ladder) && !win ? side : 1 - side,
			win
		};
	},
	bot: () => ({ roll: Math.floor(Math.random() * 6) + 1 })
};
//#endregion
//#region src/lib/boardgames/snakes-path.ts
/** Task 54b: shared geometry + move timeline for snakes and ladders (2D board, 3D scene).
* Grid units: the board is 10x10, x 0..10 left to right, y 0..10 top to bottom, 1 square = 1.
* scripts/3d/snakes_build.py uses the SAME snake curve formula, so a piece slides along the
* snake that is drawn / modelled. */
/** Centre of square n (1..100). 0 = the start spot just below square 1. */
function cellXY(n) {
	if (n <= 0) return [.5, 10.5];
	const i = n - 1;
	const row = Math.floor(i / 10);
	return [(row % 2 === 0 ? i % 10 : 9 - i % 10) + .5, 9 - row + .5];
}
/** Point t (0 = head, 1 = tail) on the wavy snake from square `head` to square `tail`. */
function snakePoint(head, tail, t) {
	const [hx, hy] = cellXY(head);
	const [tx, ty] = cellXY(tail);
	const dx = tx - hx, dy = ty - hy;
	const L = Math.hypot(dx, dy) || 1;
	const waves = Math.max(1, Math.round(L / 2.2));
	const w = Math.min(.42, .14 + .05 * L) * Math.sin(Math.PI * waves * t);
	return [hx + dx * t - dy / L * w, hy + dy * t + dx / L * w];
}
/** Box-by-box steps for a move from `from` with `roll`, ending at `to` (game logic result). */
function walkSteps(from, roll, to) {
	const land = from + roll;
	if (land > 100) return [];
	const out = [];
	for (let n = from; n < land; n++) out.push({
		kind: "hop",
		from: n,
		to: n + 1
	});
	if (to !== land) out.push({
		kind: LADDERS[land] === to ? "ladder" : SNAKES[land] === to ? "snake" : to > land ? "ladder" : "snake",
		from: land,
		to
	});
	return out;
}
/** Steps when the shown square is out of sync (missed update): walk forward box by box, else slide. */
function catchUpSteps(from, to) {
	if (to === from) return [];
	if (to > from && to - from <= 6) return Array.from({ length: to - from }, (_, i) => ({
		kind: "hop",
		from: from + i,
		to: from + i + 1
	}));
	return [{
		kind: to > from ? "ladder" : "snake",
		from,
		to
	}];
}
var slideMs = (s) => {
	const [ax, ay] = cellXY(s.from);
	const [bx, by] = cellXY(s.to);
	return Math.min(2200, 500 + Math.hypot(bx - ax, by - ay) * 170);
};
var stepMs = (s) => s.kind === "hop" ? 380 : slideMs(s);
/** Position (grid units) + lift (0..1, for a hop arc) at progress p (0..1) of a step. */
function stepPoint(s, p) {
	const e = p < .5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
	if (s.kind === "snake" && SNAKES[s.from] === s.to) {
		const [x, y] = snakePoint(s.from, s.to, e);
		return {
			x,
			y,
			lift: 0
		};
	}
	const [ax, ay] = cellXY(s.from);
	const [bx, by] = cellXY(s.to);
	return {
		x: ax + (bx - ax) * e,
		y: ay + (by - ay) * e,
		lift: s.kind === "hop" ? Math.sin(Math.PI * p) : 0
	};
}
//#endregion
//#region src/components/boardgames/use-snakes-walk.ts
/** Task 54b: plays each snakes-and-ladders move as an animation, the same on both phones:
* dice roll, then the piece walks ONE BOX AT A TIME to the rolled square, then slides along the
* ladder / snake. Moves that arrive while one is playing are queued. Used by the 2D and 3D boards. */
var DICE_MS = 1300;
function useSnakesWalk(s) {
	const [w, setW] = useState({
		shown: [s.pos[0], s.pos[1]],
		step: null,
		dice: null,
		busy: false
	});
	const planned = useRef([s.pos[0], s.pos[1]]);
	const lastKey = useRef(JSON.stringify(s.last));
	const queue = useRef([]);
	const running = useRef(false);
	const timer = useRef(null);
	const shown = useRef([s.pos[0], s.pos[1]]);
	const k = typeof window !== "undefined" && (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false) ? .25 : 1;
	useEffect(() => () => {
		if (timer.current) clearTimeout(timer.current);
	}, []);
	useEffect(() => {
		const key = JSON.stringify(s.last);
		const newMove = key !== lastKey.current;
		lastKey.current = key;
		for (const who of [0, 1]) {
			const from = planned.current[who];
			const to = s.pos[who];
			const l = s.last;
			if (newMove && l && l.roll > 0 && l.side === who && l.from === from && l.to === to) queue.current.push({
				who,
				roll: l.roll,
				steps: walkSteps(from, l.roll, to)
			});
			else if (from !== to) queue.current.push({
				who,
				roll: null,
				steps: catchUpSteps(from, to)
			});
			planned.current[who] = to;
		}
		pump();
	}, [
		s.pos[0],
		s.pos[1],
		JSON.stringify(s.last)
	]);
	function pump() {
		if (running.current) return;
		const job = queue.current.shift();
		if (!job) {
			setW({
				shown: [...shown.current],
				step: null,
				dice: null,
				busy: false
			});
			return;
		}
		running.current = true;
		let i = 0;
		const next = () => {
			if (i >= job.steps.length) {
				running.current = false;
				pump();
				return;
			}
			const st = job.steps[i++];
			const dur = Math.max(1, stepMs(st) * k);
			setW({
				shown: [...shown.current],
				step: {
					who: job.who,
					s: st,
					t0: performance.now(),
					dur
				},
				dice: null,
				busy: true
			});
			timer.current = setTimeout(() => {
				shown.current[job.who] = st.to;
				next();
			}, dur);
		};
		if (job.roll != null) {
			const dur = DICE_MS * k;
			setW({
				shown: [...shown.current],
				step: null,
				dice: {
					roll: job.roll,
					who: job.who,
					t0: performance.now(),
					dur
				},
				busy: true
			});
			timer.current = setTimeout(next, dur);
		} else next();
	}
	return w;
}
/** Token position (grid units) for each side right now, interpolated while a step plays. */
function tokenXY(w, who, now) {
	if (w.step && w.step.who === who) return stepPoint(w.step.s, Math.min(1, Math.max(0, (now - w.step.t0) / w.step.dur)));
	const [x, y] = cellXY(w.shown[who]);
	return {
		x,
		y,
		lift: 0
	};
}
//#endregion
//#region src/components/peer-profile-sheet.tsx
/** Task 83: tap the chat header to see the other person's profile (area + approx distance only). */
function PeerProfileSheet({ conversationId, onClose }) {
	const { mask, maskName } = useWordFilter();
	const [msg, setMsg] = useState(null);
	const q = useQuery({
		queryKey: ["peer-profile", conversationId],
		queryFn: () => getChatPeerProfile({ data: { conversationId } })
	});
	const p = q.data;
	const qc = useQueryClient();
	const toggle = useMutation({
		mutationFn: (allow) => setExtraPhotosAccess({ data: {
			conversationId,
			allow
		} }),
		onSuccess: (r) => {
			if (!r.ok) setMsg(r.message);
			qc.invalidateQueries({ queryKey: ["peer-profile", conversationId] });
			qc.invalidateQueries({ queryKey: ["me"] });
		}
	});
	const share = async () => {
		const text = `Meet people nearby on RadiusMeet: ${SHARE_BASE_URL}`;
		try {
			if (navigator.share) await navigator.share({ text });
			else {
				await navigator.clipboard.writeText(text);
				setMsg("Link copied.");
			}
		} catch {
			setMsg("Could not share.");
		}
	};
	return /* @__PURE__ */ jsx("div", {
		className: "fixed inset-0 z-50 flex items-end justify-center bg-black/60",
		onClick: onClose,
		children: /* @__PURE__ */ jsx("div", {
			"data-testid": "peer-profile-sheet",
			className: "max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-surface pb-6",
			onClick: (e) => e.stopPropagation(),
			children: !p ? /* @__PURE__ */ jsx("p", {
				className: "p-5 text-muted",
				children: q.isPending ? "Loading…" : "Profile not available."
			}) : /* @__PURE__ */ jsxs(Fragment, { children: [/* @__PURE__ */ jsx(PhotoGallery, {
				name: p.name,
				hue: p.hue,
				photos: [p.photo, ...p.extras]
			}), /* @__PURE__ */ jsxs("div", {
				className: "space-y-2 px-5 pt-4",
				children: [
					/* @__PURE__ */ jsxs("p", {
						className: "font-display text-2xl",
						"data-testid": "peer-profile-name",
						children: [maskName(p.name), p.age ? `, ${p.age}` : p.age_range ? `, ${p.age_range}` : ""]
					}),
					/* @__PURE__ */ jsxs("div", {
						className: "flex flex-wrap gap-2 text-[11px]",
						children: [
							p.sample ? /* @__PURE__ */ jsx("span", {
								className: "rounded-full border border-border px-2 py-0.5",
								children: "Demo profile"
							}) : null,
							badgeChip(p.badge, p.star) ? /* @__PURE__ */ jsx("span", {
								"data-testid": "peer-profile-badge",
								className: "rounded-full bg-bg px-2 py-0.5",
								children: badgeChip(p.badge, p.star)
							}) : null,
							p.founding ? /* @__PURE__ */ jsx("span", {
								className: "whitespace-nowrap rounded-full bg-gold/20 px-2 py-0.5 text-gold",
								children: "🌱 Founding"
							}) : null
						]
					}),
					p.area || p.distance ? /* @__PURE__ */ jsx("p", {
						"data-testid": "peer-profile-place",
						className: "text-sm text-fg/90",
						children: [p.area, p.distance].filter(Boolean).join(", ")
					}) : null,
					p.bio ? /* @__PURE__ */ jsx("p", {
						className: "text-muted",
						"data-testid": "peer-profile-bio",
						children: mask(p.bio).text
					}) : null,
					p.goals.length ? /* @__PURE__ */ jsx("div", {
						className: "flex flex-wrap gap-1",
						"data-testid": "peer-profile-goals",
						children: p.goals.map((g) => /* @__PURE__ */ jsx("span", {
							className: "rounded-full border border-border px-2 py-0.5 text-[11px]",
							children: g
						}, g))
					}) : null,
					p.canShareExtras ? /* @__PURE__ */ jsx("button", {
						type: "button",
						"data-testid": "share-extras-toggle",
						disabled: toggle.isPending,
						className: "rounded-full border border-border px-3 py-1.5 text-xs",
						onClick: () => toggle.mutate(!p.sharingExtras),
						children: p.sharingExtras ? "🔓 Your extra photos are visible to them · Lock" : "🔒 Let them see your extra photos"
					}) : null,
					p.interests.length ? /* @__PURE__ */ jsx("div", {
						className: "flex flex-wrap gap-2",
						children: p.interests.map((t) => /* @__PURE__ */ jsx("span", {
							className: "rounded-full border border-border px-2 py-0.5 text-xs",
							children: t
						}, t))
					}) : null,
					/* @__PURE__ */ jsxs("div", {
						className: "flex items-center gap-3 pt-3",
						children: [
							/* @__PURE__ */ jsx(SafetyMenu, {
								conversationId,
								peerName: p.name,
								context: "chat"
							}),
							/* @__PURE__ */ jsx("button", {
								"data-testid": "peer-profile-share",
								className: "rounded-full border border-border px-3 py-1.5 text-xs",
								onClick: share,
								children: "Share profile"
							}),
							/* @__PURE__ */ jsx("button", {
								className: "ml-auto rounded-full bg-primary px-4 py-1.5 text-xs font-semibold text-primary-fg",
								onClick: onClose,
								children: "Close"
							})
						]
					}),
					msg ? /* @__PURE__ */ jsx("p", {
						className: "text-xs text-muted",
						children: msg
					}) : null
				]
			})] })
		})
	});
}
/** Task 99b: one full photo at a time (no cut-off strips), tap the sides to move, "1 / 3" pill. */
function PhotoGallery({ name, hue, photos }) {
	const list = photos.filter((x, i) => i === 0 || Boolean(x));
	const [i, setI] = useState(0);
	const n = list.length;
	const cur = Math.min(i, n - 1);
	return /* @__PURE__ */ jsxs("div", {
		className: "relative aspect-[4/5] w-full overflow-hidden rounded-t-3xl",
		"data-testid": "peer-photo-gallery",
		children: [/* @__PURE__ */ jsx(Portrait, {
			name,
			photo: list[cur] ?? null,
			hue
		}), n > 1 ? /* @__PURE__ */ jsxs(Fragment, { children: [
			/* @__PURE__ */ jsx("button", {
				type: "button",
				"aria-label": "Previous photo",
				className: "absolute inset-y-0 left-0 w-1/3",
				onClick: () => setI((cur - 1 + n) % n)
			}),
			/* @__PURE__ */ jsx("button", {
				type: "button",
				"aria-label": "Next photo",
				"data-testid": "peer-photo-next",
				className: "absolute inset-y-0 right-0 w-1/3",
				onClick: () => setI((cur + 1) % n)
			}),
			/* @__PURE__ */ jsxs("span", {
				"data-testid": "peer-photo-count",
				className: "absolute top-3 right-3 rounded-full bg-black/60 px-2.5 py-0.5 text-xs font-semibold text-white",
				children: [
					cur + 1,
					" / ",
					n
				]
			}),
			/* @__PURE__ */ jsx("div", {
				className: "absolute inset-x-0 top-1.5 flex gap-1 px-3",
				"aria-hidden": true,
				children: list.map((_, k) => /* @__PURE__ */ jsx("span", { className: `h-1 flex-1 rounded-full ${k === cur ? "bg-white" : "bg-white/35"}` }, k))
			})
		] }) : null]
	});
}
//#endregion
//#region src/lib/game-reactions.ts
/**
* Task 55: free in-game emoji reactions (all games). Never charged, no earnings, not chat messages.
* Backend: gameReactions/{uidA_uidB}/from/{uid} = { emoji, k, at: serverTime } (one doc per player,
* overwritten each time; rules: players only, fixed emoji list, 1 per 1.5 s).
* Demo / same-device: the same shape in localStorage.
*/
var REACTION_EMOJIS = [
	"😊",
	"🙂",
	"😀",
	"😂",
	"😍",
	"😮",
	"😢",
	"👍",
	"👏",
	"🔥"
];
var REACTION_GAP_MS = 2e3;
var newKey = () => Math.random().toString(36).slice(2, 10);
var LS_KEY$2 = "radiusmeet.gamereactions.v1";
var localWatchers$2 = /* @__PURE__ */ new Map();
function lsRead$2() {
	try {
		return JSON.parse(localStorage.getItem(LS_KEY$2) || "{}");
	} catch {
		return {};
	}
}
var seenLocal = /* @__PURE__ */ new Set();
function emitLocal(pairId, by, r) {
	for (const cb of localWatchers$2.get(pairId) ?? []) cb({
		by,
		emoji: r.emoji,
		k: r.k
	});
}
if (typeof window !== "undefined") window.addEventListener("storage", (e) => {
	if (e.key !== LS_KEY$2) return;
	const all = lsRead$2();
	for (const [pairId, per] of Object.entries(all)) for (const [by, r] of Object.entries(per)) {
		if (seenLocal.has(r.k)) continue;
		seenLocal.add(r.k);
		if (Date.now() - r.at < 1e4) emitLocal(pairId, by, r);
	}
});
var localReactionStore = {
	watch(pairId, cb) {
		let set = localWatchers$2.get(pairId);
		if (!set) localWatchers$2.set(pairId, set = /* @__PURE__ */ new Set());
		set.add(cb);
		return () => void set.delete(cb);
	},
	async send(pairId, me, emoji) {
		const self = getSessionUserId();
		const other = pairId.split("_").find((u) => u !== self);
		if (self && other && pairId.split("_").includes(self) && isBlockedEitherWay(other)) throw new Error("blocked");
		const all = lsRead$2();
		const r = {
			emoji,
			k: newKey(),
			at: Date.now()
		};
		all[pairId] = {
			...all[pairId] ?? {},
			[me]: r
		};
		seenLocal.add(r.k);
		localStorage.setItem(LS_KEY$2, JSON.stringify(all));
		emitLocal(pairId, me, r);
	}
};
var firestoreReactionStore = {
	watch(pairId, cb) {
		const db = getFirebaseDb();
		if (!db) return () => {};
		let first = true;
		return onSnapshot(collection(db, "gameReactions", pairId, "from"), (s) => {
			if (first) {
				first = false;
				return;
			}
			for (const ch of s.docChanges()) {
				if (ch.type === "removed") continue;
				const d = ch.doc.data();
				if (d.emoji && d.k) cb({
					by: ch.doc.id,
					emoji: d.emoji,
					k: d.k
				});
			}
		}, (e) => console.warn("reactions listener failed", e));
	},
	async send(pairId, me, emoji) {
		const db = getFirebaseDb();
		if (!db) return;
		await setDoc(doc(db, "gameReactions", pairId, "from", me), {
			emoji,
			k: newKey(),
			at: serverTimestamp()
		});
	}
};
function reactionStore(remote) {
	return remote ? firestoreReactionStore : localReactionStore;
}
//#endregion
//#region src/components/game-reactions.tsx
/** Task 55: free emoji bar under any game board; the emoji floats over the board for both players. */
function GameReactions({ me, peer, remote, isBot }) {
	const pairId = [me, peer].sort().join("_");
	const [pops, setPops] = useState([]);
	const [coolUntil, setCoolUntil] = useState(0);
	const [, tick] = useState(0);
	const seen = useRef(/* @__PURE__ */ new Set());
	const mineCount = useRef(0);
	const store = reactionStore(remote);
	useEffect(() => {
		return store.watch(pairId, (r) => {
			if (seen.current.has(r.k)) return;
			seen.current.add(r.k);
			const id = r.k;
			setPops((p) => [...p.slice(-5), {
				id,
				emoji: r.emoji,
				mine: r.by === me,
				x: 15 + Math.random() * 70
			}]);
			setTimeout(() => setPops((p) => p.filter((x) => x.id !== id)), 2200);
			if (isBot && r.by === me && mineCount.current++ % 2 === 0) {
				const pick = REACTION_EMOJIS[Math.floor(Math.random() * REACTION_EMOJIS.length)];
				setTimeout(() => void store.send(pairId, peer, pick).catch(() => {}), 900 + Math.random() * 900);
			}
		});
	}, [
		store,
		pairId,
		me,
		peer,
		isBot
	]);
	const now = Date.now();
	const cooling = now < coolUntil;
	useEffect(() => {
		if (!cooling) return;
		const t = setTimeout(() => tick((n) => n + 1), coolUntil - now + 20);
		return () => clearTimeout(t);
	}, [
		cooling,
		coolUntil,
		now
	]);
	const send = (emoji) => {
		if (Date.now() < coolUntil) return;
		setCoolUntil(Date.now() + REACTION_GAP_MS);
		store.send(pairId, me, emoji).catch((e) => console.warn("reaction failed", e));
	};
	return /* @__PURE__ */ jsxs(Fragment, { children: [
		/* @__PURE__ */ jsx("style", { children: `@keyframes rm-react-float{0%{transform:translateY(0) scale(.6);opacity:0}15%{transform:translateY(-10px) scale(1.25);opacity:1}100%{transform:translateY(-140px) scale(1);opacity:0}}` }),
		/* @__PURE__ */ jsx("div", {
			className: "pointer-events-none absolute inset-x-0 bottom-24 z-50 h-0",
			children: pops.map((p) => /* @__PURE__ */ jsx("span", {
				"data-testid": "game-react-pop",
				"data-emoji": p.emoji,
				"data-by": p.mine ? "me" : "peer",
				className: "absolute text-4xl drop-shadow",
				style: {
					left: `${p.x}%`,
					animation: "rm-react-float 2.2s ease-out forwards"
				},
				children: p.emoji
			}, p.id))
		}),
		/* @__PURE__ */ jsx("div", {
			"data-testid": "game-react-bar",
			"data-cooling": cooling ? "1" : "0",
			className: "flex gap-1 rounded-full border border-border bg-surface px-2 py-1",
			"aria-label": "Send a free reaction",
			children: REACTION_EMOJIS.map((e, i) => /* @__PURE__ */ jsx("button", {
				type: "button",
				"data-testid": `game-react-${i}`,
				disabled: cooling,
				onClick: () => send(e),
				className: "rounded-full px-1 text-lg leading-none disabled:opacity-40",
				children: e
			}, e))
		})
	] });
}
//#endregion
//#region src/lib/tictactoe.ts
/**
* Task 76: free tic-tac-toe inside any chat.
*
*  games/{uidA_uidB}   (Firestore, same id as the conversation; firestore.rules check every move)
*    players [a,b] sorted, inviter (plays X and moves first), status invited|playing|won|draw|declined,
*    invitedAt (ms, invite valid 10 min), board 9 x ""|"X"|"O", cell (last move, -1 none), turn,
*    winner (uid|null), moves, presence.{uid} = { s: "playing"|"paused", at: ms }, updatedAt.
* The doc (with its moves) is deleted when a player closes a finished game or quits.
* Local demo mode / same-device accounts / sample peers: the same doc shape in localStorage;
* sample (demo) peers are played by a small bot in the UI hook.
*/
var INVITE_TTL_MS$1 = 6e5;
var PRESENCE_BEAT_MS$1 = 25e3;
var LINES = [
	[
		0,
		1,
		2
	],
	[
		3,
		4,
		5
	],
	[
		6,
		7,
		8
	],
	[
		0,
		3,
		6
	],
	[
		1,
		4,
		7
	],
	[
		2,
		5,
		8
	],
	[
		0,
		4,
		8
	],
	[
		2,
		4,
		6
	]
];
function gameIdFor$1(a, b) {
	return [a, b].sort().join("_");
}
function markOf(g, uid) {
	return g.inviter === uid ? "X" : "O";
}
function otherPlayer$1(g, uid) {
	return g.players[0] === uid ? g.players[1] : g.players[0];
}
function winningLine(board) {
	for (const l of LINES) if (board[l[0]] && board[l[0]] === board[l[1]] && board[l[1]] === board[l[2]]) return l;
	return null;
}
function isExpired$1(g, now = Date.now()) {
	return g.status === "invited" && now - g.invitedAt >= 6e5;
}
function isOver$1(g) {
	return g.status === "won" || g.status === "draw" || g.status === "declined";
}
function newInvite$1(me, peer, now = Date.now()) {
	return {
		players: [me, peer].sort(),
		inviter: me,
		status: "invited",
		invitedAt: now,
		board: [
			"",
			"",
			"",
			"",
			"",
			"",
			"",
			"",
			""
		],
		cell: -1,
		turn: me,
		winner: null,
		moves: 0,
		presence: { [me]: {
			s: "playing",
			at: now
		} },
		updatedAt: now
	};
}
/** Returns the next state, or a reason string when the move isn't allowed. */
function applyMove(g, uid, cell, now = Date.now()) {
	if (g.status !== "playing") return "not_playing";
	if (g.turn !== uid) return "not_your_turn";
	if (!Number.isInteger(cell) || cell < 0 || cell > 8 || g.board[cell]) return "bad_cell";
	const m = markOf(g, uid);
	const board = g.board.slice();
	board[cell] = m;
	const won = winningLine(board) !== null;
	const full = board.every((c) => c);
	return {
		...g,
		board,
		cell,
		moves: g.moves + 1,
		turn: otherPlayer$1(g, uid),
		status: won ? "won" : full ? "draw" : "playing",
		winner: won ? uid : null,
		updatedAt: now
	};
}
/** Demo bot: win, block, centre, corner, any. */
function botMove(board, mark) {
	const foe = mark === "X" ? "O" : "X";
	const free = board.map((c, i) => c ? -1 : i).filter((i) => i >= 0);
	for (const who of [mark, foe]) for (const i of free) {
		const b = board.slice();
		b[i] = who;
		if (winningLine(b)) return i;
	}
	if (free.includes(4)) return 4;
	const corners = [
		0,
		2,
		6,
		8
	].filter((i) => free.includes(i));
	if (corners.length) return corners[Math.floor(Math.random() * corners.length)];
	return free[Math.floor(Math.random() * free.length)];
}
var LS_KEY$1 = "radiusmeet.games.v1";
var localWatchers$1 = /* @__PURE__ */ new Map();
function lsRead$1() {
	try {
		return JSON.parse(localStorage.getItem(LS_KEY$1) || "{}");
	} catch {
		return {};
	}
}
function lsWrite$1(all, id) {
	localStorage.setItem(LS_KEY$1, JSON.stringify(all));
	for (const cb of localWatchers$1.get(id) ?? []) cb(all[id] ?? null);
}
if (typeof window !== "undefined") window.addEventListener("storage", (e) => {
	if (e.key !== LS_KEY$1) return;
	const all = lsRead$1();
	for (const [id, set] of localWatchers$1) for (const cb of set) cb(all[id] ?? null);
});
var localGameStore = {
	watch(id, cb) {
		let set = localWatchers$1.get(id);
		if (!set) localWatchers$1.set(id, set = /* @__PURE__ */ new Set());
		set.add(cb);
		cb(lsRead$1()[id] ?? null);
		return () => void set.delete(cb);
	},
	async transact(id, fn) {
		const all = lsRead$1();
		const next = fn(all[id] ?? null);
		if (next === void 0) return;
		if (next === null) delete all[id];
		else all[id] = next;
		lsWrite$1(all, id);
	},
	async setPresence(id, uid, p) {
		const all = lsRead$1();
		if (!all[id]) return;
		all[id] = {
			...all[id],
			presence: {
				...all[id].presence,
				[uid]: p
			}
		};
		lsWrite$1(all, id);
	},
	async remove(id) {
		const all = lsRead$1();
		delete all[id];
		lsWrite$1(all, id);
	}
};
var firestoreGameStore = {
	watch(id, cb) {
		const db = getFirebaseDb();
		if (!db) return () => {};
		return onSnapshot(doc(db, "games", id), (s) => cb(s.exists() ? s.data() : null), (e) => console.warn("game listener failed", e));
	},
	async transact(id, fn) {
		const db = getFirebaseDb();
		if (!db) throw new Error("Firebase not configured");
		const ref = doc(db, "games", id);
		await runTransaction(db, async (tx) => {
			const s = await tx.get(ref);
			const next = fn(s.exists() ? s.data() : null);
			if (next === void 0) return;
			if (next === null) tx.delete(ref);
			else tx.set(ref, next);
		});
	},
	async setPresence(id, uid, p) {
		const db = getFirebaseDb();
		if (!db) return;
		await updateDoc(doc(db, "games", id), { [`presence.${uid}`]: p });
	},
	async remove(id) {
		const db = getFirebaseDb();
		if (!db) return;
		await deleteDoc(doc(db, "games", id));
	}
};
var override$1 = null;
function gameStore(remote) {
	return override$1 ?? (remote ? firestoreGameStore : localGameStore);
}
//#endregion
//#region src/components/tictactoe.tsx
/** Task 76: tic-tac-toe in a chat. Invite card, board overlay (chat strip stays visible below). */
function useTicTacToe(peerKind, peerId) {
	const [ctx, setCtx] = useState(null);
	const [game, setGame] = useState(null);
	const [now, setNow] = useState(() => Date.now());
	useEffect(() => {
		if (!peerKind || !peerId) return;
		let live = true;
		(async () => {
			const remoteMe = await remoteChatUid(peerKind, peerId).catch(() => null);
			const me = remoteMe ?? getSessionUserId();
			if (!live || !me) return;
			setCtx({
				me,
				peer: peerId,
				id: gameIdFor$1(me, peerId),
				store: gameStore(Boolean(remoteMe)),
				remote: Boolean(remoteMe)
			});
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
		const t = setInterval(() => setNow(Date.now()), 1e3);
		return () => clearInterval(t);
	}, []);
	const lastMoves = useRef(null);
	useEffect(() => {
		if (!ctx) return;
		const n = game ? game.moves : null;
		const prev = lastMoves.current;
		lastMoves.current = n;
		if (!game || prev == null || n == null || n <= prev) return;
		if ((n % 2 === 1 ? game.inviter : otherPlayer$1(game, game.inviter)) !== ctx.me && !isBlockedEitherWay(ctx.peer)) playFeedback("move");
	}, [ctx, game]);
	const hasGame = Boolean(game);
	useEffect(() => {
		if (!ctx || !hasGame) return;
		const beat = (s) => void ctx.store.setPresence(ctx.id, ctx.me, {
			s,
			at: Date.now()
		}).catch(() => {});
		const vis = () => beat(document.visibilityState === "visible" ? "playing" : "paused");
		vis();
		const t = setInterval(() => document.visibilityState === "visible" && beat("playing"), PRESENCE_BEAT_MS$1);
		document.addEventListener("visibilitychange", vis);
		return () => {
			clearInterval(t);
			document.removeEventListener("visibilitychange", vis);
			beat("paused");
		};
	}, [ctx, hasGame]);
	const isBot = peerKind === "sample";
	useEffect(() => {
		if (!ctx || !isBot || !game) return;
		const bot = ctx.peer;
		let t;
		if (game.status === "invited" && game.inviter === ctx.me && !isExpired$1(game)) t = setTimeout(() => {
			ctx.store.transact(ctx.id, (cur) => cur && cur.status === "invited" ? {
				...cur,
				status: "playing",
				presence: {
					...cur.presence,
					[bot]: {
						s: "playing",
						at: Date.now()
					}
				},
				updatedAt: Date.now()
			} : void 0);
		}, 1200);
		else if (game.status === "playing" && game.turn === bot) t = setTimeout(() => {
			ctx.store.transact(ctx.id, (cur) => {
				if (!cur || cur.status !== "playing" || cur.turn !== bot) return void 0;
				const next = applyMove(cur, bot, botMove(cur.board, markOf(cur, bot)));
				return typeof next === "string" ? void 0 : {
					...next,
					presence: {
						...next.presence,
						[bot]: {
							s: "playing",
							at: Date.now()
						}
					}
				};
			});
		}, 700);
		return () => clearTimeout(t);
	}, [
		ctx,
		isBot,
		game
	]);
	const act = useCallback((fn) => ctx ? ctx.store.transact(ctx.id, (cur) => fn(cur, ctx.me, ctx.peer)).catch((e) => console.warn("game write failed", e)) : Promise.resolve(), [ctx]);
	return {
		ready: Boolean(ctx),
		me: ctx?.me ?? null,
		peerUid: ctx?.peer ?? null,
		remote: ctx?.remote ?? false,
		isBot: peerKind === "sample",
		game,
		now,
		/** A game is running or an invite is still open. */
		busy: Boolean(game && (game.status === "playing" || game.status === "invited" && !isExpired$1(game, now))),
		invite: () => act((cur, me, peer) => cur && !isOver$1(cur) && !isExpired$1(cur) ? void 0 : newInvite$1(me, peer)),
		accept: () => act((cur, me) => cur && cur.status === "invited" && cur.inviter !== me && !isExpired$1(cur) ? {
			...cur,
			status: "playing",
			presence: {
				...cur.presence,
				[me]: {
					s: "playing",
					at: Date.now()
				}
			},
			updatedAt: Date.now()
		} : void 0),
		decline: () => act((cur) => cur && cur.status === "invited" ? {
			...cur,
			status: "declined",
			updatedAt: Date.now()
		} : void 0),
		move: (cell) => act((cur, me) => {
			if (!cur) return void 0;
			const next = applyMove(cur, me, cell);
			return typeof next === "string" ? void 0 : next;
		}),
		/** Close a finished game / quit: the game and its moves are deleted. */
		close: () => act(() => null)
	};
}
function fmt$1(ms) {
	const s = Math.max(0, Math.ceil(ms / 1e3));
	return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}
/** Invite / declined / expired card shown in the chat (not the board). */
function GameInviteCard({ t, peer, onInvite }) {
	const g = t.game;
	if (!g || !t.me) return null;
	const mine = g.inviter === t.me;
	if (g.status === "declined") return /* @__PURE__ */ jsxs("div", {
		"data-testid": "game-declined",
		className: "mt-2 rounded-2xl border border-border bg-surface px-3 py-2 text-xs text-muted",
		children: [
			mine ? `${peer.name} can't play right now.` : "You said not now.",
			" ",
			/* @__PURE__ */ jsx("button", {
				type: "button",
				className: "underline",
				onClick: () => void t.close(),
				children: "OK"
			})
		]
	});
	if (g.status !== "invited") return null;
	const left = g.invitedAt + INVITE_TTL_MS$1 - t.now;
	if (left <= 0) return /* @__PURE__ */ jsxs("div", {
		"data-testid": "game-expired",
		className: "mt-2 rounded-2xl border border-border bg-surface px-3 py-2 text-xs text-muted",
		children: [
			"🎮 The tic-tac-toe invite expired.",
			" ",
			/* @__PURE__ */ jsx("button", {
				type: "button",
				className: "underline",
				onClick: () => onInvite ? onInvite() : void t.invite(),
				children: "Invite again"
			}),
			" ",
			/* @__PURE__ */ jsx("button", {
				type: "button",
				className: "underline",
				onClick: () => void t.close(),
				children: "Dismiss"
			})
		]
	});
	if (mine) return /* @__PURE__ */ jsxs("div", {
		"data-testid": "game-waiting",
		className: "mt-2 rounded-2xl border border-border bg-surface px-3 py-2 text-xs text-muted",
		children: [
			"🎮 Waiting for ",
			peer.name,
			" to accept tic-tac-toe… (",
			fmt$1(left),
			")",
			" ",
			/* @__PURE__ */ jsx("button", {
				type: "button",
				className: "underline",
				onClick: () => void t.close(),
				children: "Cancel"
			})
		]
	});
	return /* @__PURE__ */ jsxs("div", {
		"data-testid": "game-invite",
		className: "mt-2 rounded-2xl border border-gold/50 bg-surface px-3 py-2 text-sm",
		children: [
			/* @__PURE__ */ jsxs("p", { children: [
				"🎮 ",
				peer.name,
				" invited you to play tic-tac-toe (free)"
			] }),
			/* @__PURE__ */ jsxs("p", {
				className: "text-[11px] text-muted",
				children: ["Expires in ", fmt$1(left)]
			}),
			/* @__PURE__ */ jsxs("div", {
				className: "mt-2 flex gap-2",
				children: [/* @__PURE__ */ jsx("button", {
					type: "button",
					"data-testid": "game-accept",
					className: "rounded-full bg-primary px-3 py-1 text-xs text-primary-fg",
					onClick: () => void t.accept(),
					children: "Accept"
				}), /* @__PURE__ */ jsx("button", {
					type: "button",
					"data-testid": "game-decline",
					className: "rounded-full border border-border px-3 py-1 text-xs",
					onClick: () => void t.decline(),
					children: "Not now"
				})]
			})
		]
	});
}
/** 2D board over the chat; the bottom ~40% (messages + input) stays visible. */
function GameBoard({ t, peer, onInvite }) {
	const g = t.game;
	const [minimised, setMinimised] = useState(false);
	const lastStatus = useRef(null);
	useEffect(() => {
		if (g?.status && g.status !== lastStatus.current && g.status !== "playing") setMinimised(false);
		lastStatus.current = g?.status ?? null;
	}, [g?.status]);
	if (!g || !t.me || g.status !== "playing" && g.status !== "won" && g.status !== "draw") return null;
	const me = t.me;
	const peerUid = otherPlayer$1(g, me);
	const myMark = markOf(g, me);
	const line = winningLine(g.board) ?? [];
	const pp = g.presence?.[peerUid];
	const peerStatus = !pp || t.now - pp.at > 75e3 ? "away" : pp.s;
	const myTurn = g.status === "playing" && g.turn === me;
	if (minimised) return /* @__PURE__ */ jsxs("button", {
		type: "button",
		"data-testid": "game-resume",
		className: "fixed top-20 right-3 z-40 rounded-full border border-gold/60 bg-surface px-3 py-1.5 text-xs shadow",
		onClick: () => setMinimised(false),
		children: ["🎮 ", myTurn ? "Your turn" : "Tic-tac-toe"]
	});
	const statusText = g.status === "won" ? g.winner === me ? "You win! 🎉" : `${peer.name} wins` : g.status === "draw" ? "It's a draw" : myTurn ? `Your turn (${myMark})` : `${peer.name}'s turn`;
	return /* @__PURE__ */ jsx("div", {
		"data-testid": "game-board",
		"data-status": g.status,
		className: "fixed inset-x-0 top-0 bottom-[40%] z-40 flex justify-center bg-bg/95 px-5 pt-4 backdrop-blur",
		children: /* @__PURE__ */ jsxs("div", {
			className: "flex w-full max-w-sm flex-col items-center gap-3",
			children: [
				/* @__PURE__ */ jsxs("div", {
					className: "flex w-full items-center gap-3",
					children: [
						/* @__PURE__ */ jsx("div", {
							className: "size-10 shrink-0 overflow-hidden rounded-full",
							children: /* @__PURE__ */ jsx(Portrait, {
								name: peer.name,
								photo: peer.photo,
								hue: peer.hue
							})
						}),
						/* @__PURE__ */ jsxs("div", {
							className: "min-w-0 flex-1",
							children: [/* @__PURE__ */ jsxs("p", {
								className: "truncate text-sm font-medium",
								"data-testid": "game-peer-name",
								children: [
									peer.name,
									" · ",
									myMark === "X" ? "O" : "X"
								]
							}), /* @__PURE__ */ jsx("p", {
								className: "text-[11px] text-muted",
								"data-testid": "game-peer-status",
								"data-state": peerStatus,
								children: peerStatus === "playing" ? "● Playing" : peerStatus === "paused" ? "Paused" : "Away"
							})]
						}),
						/* @__PURE__ */ jsx("button", {
							type: "button",
							"data-testid": "game-minimise",
							className: "rounded-full border border-border px-3 py-1 text-xs",
							onClick: () => setMinimised(true),
							children: "Chat"
						})
					]
				}),
				/* @__PURE__ */ jsx("p", {
					"data-testid": "game-status",
					className: "text-sm font-semibold",
					children: statusText
				}),
				/* @__PURE__ */ jsx("div", {
					className: "grid aspect-square w-full max-w-[min(18rem,40dvh)] grid-cols-3 grid-rows-3 gap-1.5",
					children: g.board.map((c, i) => /* @__PURE__ */ jsx("button", {
						type: "button",
						"data-testid": `game-cell-${i}`,
						"data-mark": c,
						disabled: !myTurn || Boolean(c),
						onClick: () => void t.move(i),
						className: `flex h-full min-h-0 w-full items-center justify-center overflow-hidden rounded-xl border text-4xl leading-none font-bold ${line.includes(i) ? "border-gold bg-gold/20" : "border-border bg-surface"} ${c === "X" ? "text-primary" : "text-gold"}`,
						children: c
					}, i))
				}),
				t.peerUid ? /* @__PURE__ */ jsx(GameReactions, {
					me,
					peer: t.peerUid,
					remote: t.remote,
					isBot: t.isBot
				}) : null,
				g.status === "playing" ? /* @__PURE__ */ jsx("button", {
					type: "button",
					"data-testid": "game-quit",
					className: "rounded-full border border-border px-4 py-1.5 text-xs text-muted",
					onClick: () => void t.close(),
					children: "Quit game"
				}) : /* @__PURE__ */ jsxs("div", {
					className: "flex gap-2",
					children: [/* @__PURE__ */ jsx("button", {
						type: "button",
						"data-testid": "game-rematch",
						className: "rounded-full bg-primary px-4 py-1.5 text-xs text-primary-fg",
						onClick: () => onInvite ? onInvite() : void t.invite(),
						children: "Rematch"
					}), /* @__PURE__ */ jsx("button", {
						type: "button",
						"data-testid": "game-close",
						className: "rounded-full border border-border px-4 py-1.5 text-xs",
						onClick: () => void t.close(),
						children: "Close"
					})]
				})
			]
		})
	});
}
//#endregion
//#region src/lib/boardgames/checkers.ts
var DRAW_QUIET = 80;
function initCheckers() {
	let b = "";
	for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) b += (r + c) % 2 === 1 ? r < 3 ? "z" : r > 4 ? "a" : "." : ".";
	return {
		b,
		jump: -1,
		quiet: 0,
		last: null
	};
}
var ownerOf = (p) => p === "a" || p === "A" ? 0 : p === "z" || p === "Z" ? 1 : null;
var isKing = (p) => p === "A" || p === "Z";
function dirs(p) {
	if (isKing(p)) return [
		[-1, -1],
		[-1, 1],
		[1, -1],
		[1, 1]
	];
	return ownerOf(p) === 0 ? [[-1, -1], [-1, 1]] : [[1, -1], [1, 1]];
}
var at = (r, c) => r >= 0 && r < 8 && c >= 0 && c < 8 ? r * 8 + c : -1;
function capturesFrom(b, sq) {
	const p = b[sq];
	const me = ownerOf(p);
	if (me == null) return [];
	const r = Math.floor(sq / 8), c = sq % 8;
	const out = [];
	for (const [dr, dc] of dirs(p)) {
		const mid = at(r + dr, c + dc), to = at(r + 2 * dr, c + 2 * dc);
		if (mid < 0 || to < 0) continue;
		const o = ownerOf(b[mid]);
		if (o != null && o !== me && b[to] === ".") out.push({
			from: sq,
			to
		});
	}
	return out;
}
function stepsFrom(b, sq) {
	const p = b[sq];
	const r = Math.floor(sq / 8), c = sq % 8;
	const out = [];
	for (const [dr, dc] of dirs(p)) {
		const to = at(r + dr, c + dc);
		if (to >= 0 && b[to] === ".") out.push({
			from: sq,
			to
		});
	}
	return out;
}
/** All legal moves (captures are compulsory; a jump in progress must continue). */
function legalCheckers(s, side) {
	if (s.jump >= 0) return capturesFrom(s.b, s.jump);
	const caps = [];
	const steps = [];
	for (let i = 0; i < 64; i++) {
		if (ownerOf(s.b[i]) !== side) continue;
		caps.push(...capturesFrom(s.b, i));
		if (!caps.length) steps.push(...stepsFrom(s.b, i));
	}
	return caps.length ? caps : steps;
}
var checkers = {
	kind: "checkers",
	title: "Checkers",
	emoji: "⛀",
	rules: [
		"Each player has 12 pieces on the dark squares. The player who sent the invite moves first.",
		"Pieces move one square diagonally forward. Tap a piece, then tap where it should go.",
		"Jump over an opponent's piece to an empty square right behind it to capture it.",
		"Captures are compulsory: if you can jump, you must. After a jump, keep jumping with the same piece if you can.",
		"A piece that reaches the far row becomes a king (♛) and can move and jump backwards too.",
		"You win when your opponent has no pieces left or can't move. 40 moves each without a capture or a plain piece moving is a draw."
	],
	init: initCheckers,
	apply(s, side, m) {
		if (!m || !Number.isInteger(m.from) || !Number.isInteger(m.to)) return "bad_move";
		if (!legalCheckers(s, side).some((x) => x.from === m.from && x.to === m.to)) return "illegal";
		const arr = s.b.split("");
		const p = arr[m.from];
		const capture = Math.abs(m.to - m.from) > 9;
		arr[m.from] = ".";
		if (capture) arr[(m.from + m.to) / 2] = ".";
		const row = Math.floor(m.to / 8);
		const promote = !isKing(p) && (side === 0 && row === 0 || side === 1 && row === 7);
		arr[m.to] = promote ? p.toUpperCase() : p;
		const b = arr.join("");
		const quiet = capture || !isKing(p) ? 0 : s.quiet + 1;
		if (capture && !promote && capturesFrom(b, m.to).length) return {
			s: {
				b,
				jump: m.to,
				quiet,
				last: [m.from, m.to]
			},
			next: side
		};
		const ns = {
			b,
			jump: -1,
			quiet,
			last: [m.from, m.to]
		};
		const foe = 1 - side;
		if (!legalCheckers(ns, foe).length) return {
			s: ns,
			next: foe,
			win: true
		};
		return {
			s: ns,
			next: foe,
			draw: quiet >= DRAW_QUIET
		};
	},
	bot(s, side) {
		const l = legalCheckers(s, side);
		return l.length ? l[Math.floor(Math.random() * l.length)] : null;
	}
};
//#endregion
//#region src/lib/boardgames/chess.ts
var START = "rnbqkbnrpppppppp................................PPPPPPPPRNBQKBNR";
var sideOfPiece = (p) => p === "." ? null : p === p.toUpperCase() ? 0 : 1;
var rc = (sq) => [Math.floor(sq / 8), sq % 8];
var on = (r, c) => r >= 0 && r < 8 && c >= 0 && c < 8;
var KN = [
	[-2, -1],
	[-2, 1],
	[-1, -2],
	[-1, 2],
	[1, -2],
	[1, 2],
	[2, -1],
	[2, 1]
];
var KG = [
	[-1, -1],
	[-1, 0],
	[-1, 1],
	[0, -1],
	[0, 1],
	[1, -1],
	[1, 0],
	[1, 1]
];
var DIAG = [
	[-1, -1],
	[-1, 1],
	[1, -1],
	[1, 1]
];
var ORTH = [
	[-1, 0],
	[1, 0],
	[0, -1],
	[0, 1]
];
/** Is square sq attacked by side `by`? */
function attacked(b, sq, by) {
	const [r, c] = rc(sq);
	const is = (rr, cc, kinds) => {
		if (!on(rr, cc)) return false;
		const p = b[rr * 8 + cc];
		return p !== "." && sideOfPiece(p) === by && kinds.includes(p.toLowerCase());
	};
	const pr = by === 0 ? r + 1 : r - 1;
	if (is(pr, c - 1, "p") || is(pr, c + 1, "p")) return true;
	for (const [dr, dc] of KN) if (is(r + dr, c + dc, "n")) return true;
	for (const [dr, dc] of KG) if (is(r + dr, c + dc, "k")) return true;
	const ray = (dirs, kinds) => {
		for (const [dr, dc] of dirs) {
			let rr = r + dr, cc = c + dc;
			while (on(rr, cc)) {
				const p = b[rr * 8 + cc];
				if (p !== ".") {
					if (sideOfPiece(p) === by && kinds.includes(p.toLowerCase())) return true;
					break;
				}
				rr += dr;
				cc += dc;
			}
		}
		return false;
	};
	return ray(DIAG, "bq") || ray(ORTH, "rq");
}
var kingSq = (b, side) => b.indexOf(side === 0 ? "K" : "k");
var inCheck = (b, side) => attacked(b, kingSq(b, side), 1 - side);
function pseudo(s, side) {
	const out = [];
	const b = s.b;
	for (let sq = 0; sq < 64; sq++) {
		const p = b[sq];
		if (sideOfPiece(p) !== side) continue;
		const [r, c] = rc(sq);
		const k = p.toLowerCase();
		const add = (rr, cc) => {
			if (!on(rr, cc)) return false;
			const t = b[rr * 8 + cc];
			if (t !== "." && sideOfPiece(t) === side) return false;
			out.push({
				from: sq,
				to: rr * 8 + cc
			});
			return t === ".";
		};
		if (k === "p") {
			const d = side === 0 ? -1 : 1;
			const r1 = r + d;
			const promo = r1 === 0 || r1 === 7;
			const push = (to) => {
				if (promo) for (const pr of [
					"q",
					"r",
					"b",
					"n"
				]) out.push({
					from: sq,
					to,
					promo: pr
				});
				else out.push({
					from: sq,
					to
				});
			};
			if (on(r1, c) && b[r1 * 8 + c] === ".") {
				push(r1 * 8 + c);
				if (r === (side === 0 ? 6 : 1) && b[(r + 2 * d) * 8 + c] === ".") out.push({
					from: sq,
					to: (r + 2 * d) * 8 + c
				});
			}
			for (const dc of [-1, 1]) {
				if (!on(r1, c + dc)) continue;
				const to = r1 * 8 + c + dc;
				const t = b[to];
				if (t !== "." && sideOfPiece(t) !== side || to === s.ep) push(to);
			}
		} else if (k === "n") for (const [dr, dc] of KN) add(r + dr, c + dc);
		else if (k === "k") {
			for (const [dr, dc] of KG) add(r + dr, c + dc);
			const foe = 1 - side;
			const row = side === 0 ? 7 : 0;
			if (sq === row * 8 + 4 && !attacked(b, sq, foe)) {
				const [kk, qq] = side === 0 ? ["K", "Q"] : ["k", "q"];
				if (s.c.includes(kk) && b[row * 8 + 5] === "." && b[row * 8 + 6] === "." && !attacked(b, row * 8 + 5, foe) && !attacked(b, row * 8 + 6, foe)) out.push({
					from: sq,
					to: row * 8 + 6
				});
				if (s.c.includes(qq) && b[row * 8 + 3] === "." && b[row * 8 + 2] === "." && b[row * 8 + 1] === "." && !attacked(b, row * 8 + 3, foe) && !attacked(b, row * 8 + 2, foe)) out.push({
					from: sq,
					to: row * 8 + 2
				});
			}
		} else {
			const dirs = k === "b" ? DIAG : k === "r" ? ORTH : [...DIAG, ...ORTH];
			for (const [dr, dc] of dirs) {
				let rr = r + dr, cc = c + dc;
				while (add(rr, cc)) {
					rr += dr;
					cc += dc;
				}
			}
		}
	}
	return out;
}
/** Board after a move (no legality check). */
function play(s, side, m) {
	const a = s.b.split("");
	const p = a[m.from];
	const k = p.toLowerCase();
	const capture = a[m.to] !== "." || k === "p" && m.to === s.ep;
	if (k === "p" && m.to === s.ep) a[m.to + (side === 0 ? 8 : -8)] = ".";
	if (k === "k" && Math.abs(m.to - m.from) === 2) {
		const row = Math.floor(m.from / 8) * 8;
		if (m.to % 8 === 6) [a[row + 5], a[row + 7]] = [a[row + 7], "."];
		else [a[row + 3], a[row]] = [a[row], "."];
	}
	a[m.from] = ".";
	const row = Math.floor(m.to / 8);
	a[m.to] = k === "p" && (row === 0 || row === 7) ? side === 0 ? (m.promo ?? "q").toUpperCase() : m.promo ?? "q" : p;
	let c = s.c;
	const drop = (ch) => c = c.replace(ch, "");
	if (p === "K") drop("K"), drop("Q");
	if (p === "k") drop("k"), drop("q");
	for (const sq of [m.from, m.to]) {
		if (sq === 63) drop("K");
		if (sq === 56) drop("Q");
		if (sq === 7) drop("k");
		if (sq === 0) drop("q");
	}
	const b = a.join("");
	return {
		b,
		c,
		ep: k === "p" && Math.abs(m.to - m.from) === 16 ? (m.from + m.to) / 2 : -1,
		half: capture || k === "p" ? 0 : s.half + 1,
		last: [m.from, m.to],
		check: inCheck(b, 1 - side)
	};
}
function legalChess(s, side) {
	return pseudo(s, side).filter((m) => !inCheck(play(s, side, m).b, side));
}
function insufficient(b) {
	const rest = b.replace(/[.kK]/g, "");
	return rest === "" || rest === "n" || rest === "N" || rest === "b" || rest === "B";
}
var chess = {
	kind: "chess",
	title: "Chess",
	emoji: "♟️",
	rules: [
		"The player who sent the invite plays white and moves first. Tap a piece, then tap a highlighted square.",
		"King: one square any way. Queen: any distance straight or diagonal. Rook: straight. Bishop: diagonal. Knight: an L-shape, jumping over pieces.",
		"Pawns move one square forward (two on their first move) and capture one square diagonally forward. A pawn reaching the far row becomes a queen (or choose another piece).",
		"Castling: move the king two squares toward a rook that hasn't moved; the rook jumps over. Not allowed out of, through or into check.",
		"En passant: a pawn that moved two squares can be taken by a pawn beside it, as if it moved one, right away on the next move.",
		"You can never leave your own king in check. Checkmate (the king is in check and can't escape) wins.",
		"Draws: stalemate (no legal move but not in check), only kings left (or a single bishop/knight), or 50 moves each without a capture or pawn move."
	],
	init: () => ({
		b: START,
		c: "KQkq",
		ep: -1,
		half: 0,
		last: null,
		check: false
	}),
	apply(s, side, m) {
		if (!m || !Number.isInteger(m.from) || !Number.isInteger(m.to)) return "bad_move";
		const legal = legalChess(s, side).filter((x) => x.from === m.from && x.to === m.to);
		if (!legal.length) return "illegal";
		const mv = legal.find((x) => x.promo === (m.promo ?? (legal[0].promo ? "q" : void 0)));
		if (!mv) return "bad_promo";
		const ns = play(s, side, mv);
		const foe = 1 - side;
		if (!legalChess(ns, foe).length) return ns.check ? {
			s: ns,
			next: foe,
			win: true
		} : {
			s: ns,
			next: foe,
			draw: true
		};
		return {
			s: ns,
			next: foe,
			draw: ns.half >= 100 || insufficient(ns.b)
		};
	},
	bot(s, side) {
		const l = legalChess(s, side);
		if (!l.length) return null;
		const caps = l.filter((m) => s.b[m.to] !== "." && (!m.promo || m.promo === "q"));
		const pool = caps.length && Math.random() < .7 ? caps : l.filter((m) => !m.promo || m.promo === "q");
		return pool[Math.floor(Math.random() * pool.length)];
	}
};
//#endregion
//#region src/lib/boardgames/core.ts
/**
* Task 54: 2-player board games in a chat (snakes and ladders, checkers, ludo for 2, chess).
* Tic-tac-toe keeps its own doc (task 76, src/lib/tictactoe.ts).
*
*  boardGames/{uidA_uidB}   (Firestore, same id as the conversation; one board game per pair)
*    players [a,b] sorted, inviter (side 0, moves first), kind, status invited|playing|won|draw|declined,
*    invitedAt (ms, invite valid 10 min), state (JSON string, the game's own state), turn (uid),
*    winner (uid|null), moves, lastMoveAt (ms), contact (true for contacts: no move limit),
*    presence.{uid} = { s, at }, updatedAt.
* Every move is checked by the game's own code (apply) on both phones; firestore.rules check who
* moves, the move counter, turn, result and the 3-day limit. Moves are saved, so a player can move
* the next day. Contacts: no limit (a friendly reminder after 3 days). Strangers: 3 days without a
* move, then the game ends in a draw. Nothing can be won (no tokens/credits). The doc is deleted
* when a player closes a finished game or quits.
*/
var INVITE_TTL_MS = 6e5;
var PRESENCE_BEAT_MS = 25e3;
function gameIdFor(a, b) {
	return [a, b].sort().join("_");
}
function sideOf(g, uid) {
	return g.inviter === uid ? 0 : 1;
}
function uidOf(g, side) {
	return side === 0 ? g.inviter : otherPlayer(g, g.inviter);
}
function otherPlayer(g, uid) {
	return g.players[0] === uid ? g.players[1] : g.players[0];
}
function isExpired(g, now = Date.now()) {
	return g.status === "invited" && now - g.invitedAt >= 6e5;
}
function isOver(g) {
	return g.status === "won" || g.status === "draw" || g.status === "declined";
}
/** No move for 3 days. Strangers: the game becomes a draw; contacts: a reminder only. */
function isStale(g, now = Date.now()) {
	return g.status === "playing" && now - g.lastMoveAt >= 2592e5;
}
function newInvite(def, me, peer, contact, now = Date.now()) {
	return {
		players: [me, peer].sort(),
		inviter: me,
		kind: def.kind,
		status: "invited",
		invitedAt: now,
		state: JSON.stringify(def.init()),
		turn: me,
		winner: null,
		moves: 0,
		lastMoveAt: now,
		contact,
		presence: { [me]: {
			s: "playing",
			at: now
		} },
		updatedAt: now
	};
}
function readState(g) {
	return JSON.parse(g.state);
}
/** Apply a move to the doc: the next doc, or a reason string. */
function applyBoardMove(def, g, uid, m, now = Date.now()) {
	if (g.kind !== def.kind) return "wrong_game";
	if (g.status !== "playing") return "not_playing";
	if (g.turn !== uid) return "not_your_turn";
	const side = sideOf(g, uid);
	let r;
	try {
		r = def.apply(readState(g), side, m);
	} catch {
		return "bad_move";
	}
	if (typeof r === "string") return r;
	const state = JSON.stringify(r.s);
	if (state.length > 4e3) return "too_big";
	return {
		...g,
		state,
		moves: g.moves + 1,
		turn: r.win || r.draw ? otherPlayer(g, uid) : uidOf(g, r.next),
		status: r.win ? "won" : r.draw ? "draw" : "playing",
		winner: r.win ? uid : null,
		lastMoveAt: now,
		updatedAt: now
	};
}
function resign(g, uid, now = Date.now()) {
	if (g.status !== "playing") return void 0;
	return {
		...g,
		status: "won",
		winner: otherPlayer(g, uid),
		updatedAt: now
	};
}
function timeoutDraw(g, now = Date.now()) {
	if (g.contact || !isStale(g, now)) return void 0;
	return {
		...g,
		status: "draw",
		updatedAt: now
	};
}
function rollDie() {
	const a = /* @__PURE__ */ new Uint32Array(1);
	crypto.getRandomValues(a);
	return a[0] % 6 + 1;
}
var LS_KEY = "radiusmeet.boardgames.v1";
var localWatchers = /* @__PURE__ */ new Map();
function lsRead() {
	try {
		return JSON.parse(localStorage.getItem(LS_KEY) || "{}");
	} catch {
		return {};
	}
}
function lsWrite(all, id) {
	localStorage.setItem(LS_KEY, JSON.stringify(all));
	for (const cb of localWatchers.get(id) ?? []) cb(all[id] ?? null);
}
if (typeof window !== "undefined") window.addEventListener("storage", (e) => {
	if (e.key !== LS_KEY) return;
	const all = lsRead();
	for (const [id, set] of localWatchers) for (const cb of set) cb(all[id] ?? null);
});
var localBoardStore = {
	watch(id, cb) {
		let set = localWatchers.get(id);
		if (!set) localWatchers.set(id, set = /* @__PURE__ */ new Set());
		set.add(cb);
		cb(lsRead()[id] ?? null);
		return () => void set.delete(cb);
	},
	async transact(id, fn) {
		const all = lsRead();
		const next = fn(all[id] ?? null);
		if (next === void 0) return;
		if (next === null) delete all[id];
		else all[id] = next;
		lsWrite(all, id);
	},
	async setPresence(id, uid, p) {
		const all = lsRead();
		if (!all[id]) return;
		all[id] = {
			...all[id],
			presence: {
				...all[id].presence,
				[uid]: p
			}
		};
		lsWrite(all, id);
	}
};
var firestoreBoardStore = {
	watch(id, cb) {
		const db = getFirebaseDb();
		if (!db) return () => {};
		return onSnapshot(doc(db, "boardGames", id), (s) => cb(s.exists() ? s.data() : null), (e) => console.warn("board game listener failed", e));
	},
	async transact(id, fn) {
		const db = getFirebaseDb();
		if (!db) throw new Error("Firebase not configured");
		const ref = doc(db, "boardGames", id);
		await runTransaction(db, async (tx) => {
			const s = await tx.get(ref);
			const next = fn(s.exists() ? s.data() : null);
			if (next === void 0) return;
			if (next === null) tx.delete(ref);
			else tx.set(ref, next);
		});
	},
	async setPresence(id, uid, p) {
		const db = getFirebaseDb();
		if (!db) return;
		await updateDoc(doc(db, "boardGames", id), { [`presence.${uid}`]: p });
	}
};
var override = null;
function boardStore(remote) {
	return override ?? (remote ? firestoreBoardStore : localBoardStore);
}
//#endregion
//#region src/lib/boardgames/index.ts
var BOARD_GAMES = {
	snakes,
	checkers,
	ludo,
	chess
};
function gameDef(kind) {
	const d = BOARD_GAMES[kind];
	if (!d) throw new Error(`unknown game ${kind}`);
	return d;
}
//#endregion
//#region src/components/boardgames/snakes-board.tsx
/** Task 54: snakes and ladders board (10x10, square 1 bottom-left, zig-zag up).
* Task 54b: 3D board first (lazy three.js chunk), this 2D board only if 3D fails; 2D/3D button to switch.
* Both play every move the same way: dice, then the piece walks box by box, then ladder / snake slide. */
var DICE$1 = [
	"",
	"⚀",
	"⚁",
	"⚂",
	"⚃",
	"⚄",
	"⚅"
];
var Snakes3DScene = lazy(() => import("./snakes-3d-scene-CasgyFri.js"));
var Scene3DBoundary$2 = class extends Component {
	state = { bad: false };
	static getDerivedStateFromError() {
		return { bad: true };
	}
	componentDidCatch() {
		this.props.onError();
	}
	render() {
		return this.state.bad ? null : this.props.children;
	}
};
function Board2D$1({ walk }) {
	const [now, setNow] = useState(() => performance.now());
	useEffect(() => {
		if (!walk.step) return;
		let raf = requestAnimationFrame(function f(t) {
			setNow(t);
			raf = requestAnimationFrame(f);
		});
		return () => cancelAnimationFrame(raf);
	}, [walk.step]);
	const cells = [];
	for (let r = 9; r >= 0; r--) for (let c = 0; c < 10; c++) {
		const n = r * 10 + (r % 2 === 0 ? c + 1 : 10 - c);
		cells.push(/* @__PURE__ */ jsx("div", {
			className: `flex items-start justify-start p-0.5 text-[8px] leading-none text-muted ${(r + c) % 2 ? "bg-surface" : "bg-gold/10"}`,
			children: n
		}, n));
	}
	const tok = (who) => {
		if (!walk.shown[who] && !(walk.step && walk.step.who === who)) return null;
		const p = tokenXY(walk, who, walk.step ? now : performance.now());
		const dx = who === 0 ? -.18 : .18;
		return /* @__PURE__ */ jsx("circle", {
			"data-testid": `snakes-tok-${who}`,
			"data-sq": walk.shown[who],
			cx: p.x + dx,
			cy: p.y + .1 - p.lift * .35,
			r: .28,
			className: who === 0 ? "fill-primary" : "fill-gold",
			stroke: "white",
			strokeWidth: .06
		}, who);
	};
	return /* @__PURE__ */ jsxs("div", {
		"data-testid": "snakes-2d",
		className: "relative aspect-square w-full max-w-[min(20rem,36dvh)] overflow-hidden rounded-xl border border-border",
		children: [/* @__PURE__ */ jsx("div", {
			className: "grid h-full w-full grid-cols-10 grid-rows-10",
			children: cells
		}), /* @__PURE__ */ jsxs("svg", {
			viewBox: "0 0 10 10",
			className: "pointer-events-none absolute inset-0 h-full w-full",
			children: [
				Object.entries(LADDERS).map(([a, b]) => {
					const [x1, y1] = cellXY(+a);
					const [x2, y2] = cellXY(b);
					return /* @__PURE__ */ jsx("line", {
						x1,
						y1,
						x2,
						y2,
						stroke: "#3fb950",
						strokeWidth: .14,
						strokeLinecap: "round",
						strokeDasharray: "0.25 0.12"
					}, "l" + a);
				}),
				Object.entries(SNAKES).map(([a, b]) => {
					const pts = Array.from({ length: 25 }, (_, i) => snakePoint(+a, b, i / 24));
					const [hx, hy] = pts[0];
					return /* @__PURE__ */ jsxs("g", { children: [/* @__PURE__ */ jsx("polyline", {
						points: pts.map((p) => p.join(",")).join(" "),
						stroke: "#e5534b",
						strokeWidth: .16,
						fill: "none",
						strokeLinecap: "round",
						strokeLinejoin: "round"
					}), /* @__PURE__ */ jsx("circle", {
						cx: hx,
						cy: hy,
						r: .16,
						fill: "#e5534b"
					})] }, "s" + a);
				}),
				tok(0),
				tok(1)
			]
		})]
	});
}
/** vc19: the big die over the board. Waiting: tap to roll, 8 s ring; rolling: it tumbles. */
function BigDie({ waiting, rolling, face, onRoll, onTimeout }) {
	const [left, setLeft] = useState(8e3);
	const [tapped, setTapped] = useState(false);
	const [err, setErr] = useState(false);
	const [round, setRound] = useState(0);
	const tappedRef = useRef(false);
	const send = async (fn) => {
		if (await fn() === false) {
			setErr(true);
			setRound((r) => r + 1);
		} else setErr(false);
	};
	useEffect(() => {
		if (!waiting) return;
		setTapped(false);
		tappedRef.current = false;
		const end = performance.now() + 8e3;
		let done = false;
		let raf = requestAnimationFrame(function f(t) {
			const l = Math.max(0, end - t);
			setLeft(l);
			if (l <= 0 && !done) {
				done = true;
				if (!tappedRef.current) {
					tappedRef.current = true;
					send(onTimeout);
				}
				return;
			}
			raf = requestAnimationFrame(f);
		});
		return () => cancelAnimationFrame(raf);
	}, [waiting, round]);
	if (!(waiting && !tapped) && !rolling) return null;
	const frac = left / 8e3;
	const C = 2 * Math.PI * 46;
	return /* @__PURE__ */ jsx("div", {
		className: "pointer-events-none absolute inset-0 z-10 flex items-center justify-center bg-black/25",
		"data-testid": "snakes-die-layer",
		children: /* @__PURE__ */ jsxs("button", {
			type: "button",
			"data-testid": "snakes-roll",
			"data-left": Math.ceil(left / 1e3),
			disabled: !waiting || tapped,
			"aria-label": "Tap the die to roll",
			onClick: () => {
				if (tappedRef.current) return;
				tappedRef.current = true;
				setTapped(true);
				send(onRoll);
			},
			className: "pointer-events-auto relative flex size-32 items-center justify-center",
			children: [
				waiting && !tapped ? /* @__PURE__ */ jsxs("svg", {
					viewBox: "0 0 100 100",
					className: "absolute inset-0 h-full w-full -rotate-90",
					children: [/* @__PURE__ */ jsx("circle", {
						cx: "50",
						cy: "50",
						r: "46",
						fill: "none",
						stroke: "rgba(255,255,255,0.25)",
						strokeWidth: "5"
					}), /* @__PURE__ */ jsx("circle", {
						cx: "50",
						cy: "50",
						r: "46",
						fill: "none",
						stroke: frac < .3 ? "#e5534b" : "#3fb950",
						strokeWidth: "5",
						strokeLinecap: "round",
						strokeDasharray: C,
						strokeDashoffset: C * (1 - frac)
					})]
				}) : null,
				/* @__PURE__ */ jsx("span", {
					className: `text-[5.5rem] leading-none text-white drop-shadow-lg ${rolling ? "animate-spin" : "animate-bounce"}`,
					children: rolling ? "🎲" : DICE$1[face] || "🎲"
				}),
				waiting && !tapped ? /* @__PURE__ */ jsxs("span", {
					className: "absolute -bottom-5 text-xs font-semibold text-white drop-shadow",
					children: [
						"Tap to roll · ",
						Math.ceil(left / 1e3),
						"s"
					]
				}) : null,
				waiting && !tapped && err ? /* @__PURE__ */ jsx("span", {
					"data-testid": "snakes-roll-error",
					className: "absolute -top-6 whitespace-nowrap rounded bg-black/60 px-2 text-xs font-semibold text-white",
					children: "Couldn't roll, tap again"
				}) : null
			]
		})
	});
}
function SnakesBoard({ state, side, myTurn, onMove }) {
	const s = state;
	const walk = useSnakesWalk(s);
	const [use3D, setUse3D] = useState(true);
	const [failed3D, setFailed3D] = useState(false);
	const show3D = use3D && !failed3D;
	const toggle3D = () => {
		setFailed3D(false);
		setUse3D(!show3D);
	};
	const meName = (who) => who === side ? "You" : "Them";
	const settled = !walk.busy;
	const waiting = myTurn && settled;
	return /* @__PURE__ */ jsxs("div", {
		className: "flex w-full flex-col items-center gap-2",
		"data-testid": "snakes-board",
		"data-shown": walk.shown.join(","),
		"data-busy": walk.busy ? "1" : "0",
		children: [
			/* @__PURE__ */ jsxs("div", {
				className: "relative w-full flex justify-center",
				children: [show3D ? /* @__PURE__ */ jsx("div", {
					"data-testid": "snakes-3d",
					className: "relative aspect-square w-full max-w-[min(22rem,40dvh)] overflow-hidden rounded-xl",
					children: /* @__PURE__ */ jsx(Suspense, {
						fallback: /* @__PURE__ */ jsx("div", { className: "h-full w-full animate-pulse rounded-xl bg-surface" }),
						children: /* @__PURE__ */ jsx(Scene3DBoundary$2, {
							onError: () => setFailed3D(true),
							children: /* @__PURE__ */ jsx(Snakes3DScene, {
								walk,
								onError: () => setFailed3D(true)
							})
						})
					})
				}) : /* @__PURE__ */ jsx(Board2D$1, { walk }), /* @__PURE__ */ jsx(BigDie, {
					waiting,
					rolling: !show3D && Boolean(walk.dice),
					face: s.last?.roll ?? 0,
					onRoll: () => onMove({ roll: rollDie() }),
					onTimeout: () => onMove({ pass: true })
				})]
			}),
			/* @__PURE__ */ jsxs("div", {
				className: "flex w-full items-center justify-between text-xs",
				children: [
					/* @__PURE__ */ jsxs("span", {
						"data-testid": "snakes-pos-me",
						"data-pos": s.pos[side],
						children: [
							/* @__PURE__ */ jsx("span", { className: `mr-1 inline-block size-2.5 rounded-full ${side === 0 ? "bg-primary" : "bg-gold"}` }),
							meName(side),
							": ",
							walk.shown[side] || "start"
						]
					}),
					/* @__PURE__ */ jsx("span", {
						className: "text-2xl leading-none",
						"data-testid": "snakes-last",
						"data-roll": s.last?.roll ?? 0,
						children: walk.dice ? /* @__PURE__ */ jsx("span", {
							className: "inline-block animate-spin",
							children: "🎲"
						}) : s.last ? DICE$1[s.last.roll] : ""
					}),
					/* @__PURE__ */ jsxs("span", {
						"data-testid": "snakes-pos-peer",
						"data-pos": s.pos[1 - side],
						children: [
							/* @__PURE__ */ jsx("span", { className: `mr-1 inline-block size-2.5 rounded-full ${side === 1 ? "bg-primary" : "bg-gold"}` }),
							meName(1 - side),
							": ",
							walk.shown[1 - side] || "start"
						]
					})
				]
			}),
			s.last?.pass && settled ? /* @__PURE__ */ jsxs("p", {
				className: "text-[11px] text-muted",
				"data-testid": "snakes-passed",
				children: [s.last.side === side ? "You" : "They", " didn't roll in time: turn passed."]
			}) : s.last && settled ? /* @__PURE__ */ jsxs("p", {
				className: "text-[11px] text-muted",
				children: [
					s.last.side === side ? "You" : "They",
					" rolled ",
					s.last.roll,
					": ",
					s.last.from || "start",
					" → ",
					s.last.to,
					LADDERS[s.last.from + s.last.roll] ? " (ladder! roll again)" : SNAKES[s.last.from + s.last.roll] ? " (snake!)" : ""
				]
			}) : null,
			/* @__PURE__ */ jsxs("div", {
				className: "flex items-center gap-2",
				children: [/* @__PURE__ */ jsx("span", {
					className: "text-[11px] text-muted",
					children: waiting ? "Your turn: tap the die" : myTurn ? "" : "Their turn"
				}), /* @__PURE__ */ jsx("button", {
					type: "button",
					"data-testid": "snakes-view",
					onClick: toggle3D,
					className: "rounded-full border border-border px-2 py-0.5 text-[10px] font-semibold",
					children: show3D ? "2D" : "3D"
				})]
			})
		]
	});
}
//#endregion
//#region src/components/boardgames/checkers-board.tsx
/** Task 54: 2D checkers board, seen from my side (side 1 sees it turned around). */
function CheckersBoard({ state, side, myTurn, onMove }) {
	const s = state;
	const [sel, setSel] = useState(null);
	useEffect(() => setSel(s.jump >= 0 ? s.jump : null), [s.b, s.jump]);
	const legal = myTurn ? legalCheckers(s, side) : [];
	const targets = new Set(legal.filter((m) => m.from === sel).map((m) => m.to));
	const movable = new Set(legal.map((m) => m.from));
	const order = Array.from({ length: 64 }, (_, i) => side === 0 ? i : 63 - i);
	const count = (who) => s.b.split("").filter((p) => ownerOf(p) === who).length;
	return /* @__PURE__ */ jsxs("div", {
		className: "flex w-full flex-col items-center gap-2",
		children: [/* @__PURE__ */ jsx("div", {
			className: "grid aspect-square w-full max-w-[min(20rem,36dvh)] grid-cols-8 grid-rows-8 overflow-hidden rounded-xl border border-border",
			children: order.map((sq) => {
				const dark = (Math.floor(sq / 8) + sq % 8) % 2 === 1;
				const p = s.b[sq];
				const o = ownerOf(p);
				const last = s.last && (s.last[0] === sq || s.last[1] === sq);
				return /* @__PURE__ */ jsx("button", {
					type: "button",
					"data-testid": `ck-${sq}`,
					"data-piece": p,
					"data-target": targets.has(sq) ? "1" : void 0,
					"data-movable": movable.has(sq) ? "1" : void 0,
					disabled: !dark || !myTurn,
					onClick: () => {
						if (targets.has(sq) && sel != null) {
							onMove({
								from: sel,
								to: sq
							});
							setSel(null);
						} else if (movable.has(sq) && s.jump < 0) setSel(sq);
					},
					className: `relative flex items-center justify-center ${dark ? "bg-[#5b3b26]" : "bg-[#e8d3b0]"} ${sel === sq ? "ring-2 ring-gold ring-inset" : ""} ${last ? "after:absolute after:inset-0 after:bg-gold/20" : ""}`,
					children: o != null ? /* @__PURE__ */ jsx("span", {
						className: `flex size-[78%] items-center justify-center rounded-full border-2 text-[10px] font-bold shadow ${o === 0 ? "border-white/70 bg-primary text-white" : "border-black/40 bg-gold text-black"} ${movable.has(sq) && sel == null ? "ring-1 ring-white/60" : ""}`,
						children: p === "A" || p === "Z" ? "♛" : ""
					}) : targets.has(sq) ? /* @__PURE__ */ jsx("span", { className: "size-3 rounded-full bg-gold/80" }) : null
				}, sq);
			})
		}), /* @__PURE__ */ jsxs("p", {
			className: "text-[11px] text-muted",
			children: [
				"You: ",
				count(side),
				" pieces · Them: ",
				count(1 - side),
				" pieces",
				s.jump >= 0 && myTurn ? " · keep jumping!" : ""
			]
		})]
	});
}
//#endregion
//#region src/components/boardgames/ludo-board.tsx
/** Task 54: ludo board (15x15). Red (side 0) top-left, yellow (side 1) bottom-right.
* Task 54b: 3D board first (lazy three.js chunk), this 2D board only if 3D fails; 2D/3D button to switch.
* Both play every move the same way: the die rolls, then the piece walks one box at a time. */
var COL = ["#e5534b", "#e3b341"];
var DICE = [
	"",
	"⚀",
	"⚁",
	"⚂",
	"⚃",
	"⚄",
	"⚅"
];
var Ludo3DScene = lazy(() => import("./ludo-3d-scene-DbmNYM3f.js"));
var Scene3DBoundary$1 = class extends Component {
	state = { bad: false };
	static getDerivedStateFromError() {
		return { bad: true };
	}
	componentDidCatch() {
		this.props.onError();
	}
	render() {
		return this.state.bad ? null : this.props.children;
	}
};
function cellColour(r, c) {
	if (r < 6 && c < 6) return "bg-[#e5534b]/35";
	if (r > 8 && c > 8) return "bg-[#e3b341]/35";
	if (r < 6 && c > 8) return "bg-emerald-600/15";
	if (r > 8 && c < 6) return "bg-sky-600/15";
	if (r === 7 && c >= 1 && c <= 5) return "bg-[#e5534b]/70";
	if (r === 7 && c >= 9 && c <= 13) return "bg-[#e3b341]/70";
	if (r >= 6 && r <= 8 && c >= 6 && c <= 8) return "bg-gradient-to-br from-[#e5534b]/60 to-[#e3b341]/60";
	return "bg-surface";
}
function Board2D({ walk, side, movable, onPick }) {
	const [now, setNow] = useState(() => performance.now());
	useEffect(() => {
		if (!walk.step) return;
		let raf = requestAnimationFrame(function f(t) {
			setNow(t);
			raf = requestAnimationFrame(f);
		});
		return () => cancelAnimationFrame(raf);
	}, [walk.step]);
	const safe = new Set(SAFE.map((i) => TRACK[i].join(",")));
	const cells = [];
	for (let r = 0; r < 15; r++) for (let c = 0; c < 15; c++) cells.push(/* @__PURE__ */ jsx("div", {
		className: `flex items-center justify-center border-[0.5px] border-black/10 text-[9px] text-white/60 ${cellColour(r, c)}`,
		children: safe.has(`${r},${c}`) ? "★" : ""
	}, `${r},${c}`));
	const offs = stackOffsets(walk);
	const pct = 100 / 15;
	const t = walk.step ? now : performance.now();
	return /* @__PURE__ */ jsxs("div", {
		"data-testid": "ludo-2d",
		className: "relative aspect-square w-full max-w-[min(20rem,36dvh)] overflow-hidden rounded-xl border border-border",
		children: [/* @__PURE__ */ jsx("div", {
			className: "grid h-full w-full grid-cols-[repeat(15,1fr)] grid-rows-[repeat(15,1fr)]",
			children: cells
		}), [0, 1].flatMap((who) => [
			0,
			1,
			2,
			3
		].map((i) => {
			const mine = who === side;
			const can = mine && movable.has(i);
			const p = ludoXY(walk, who, i, t);
			const off = offs.get(`${who}-${i}`) ?? [0, 0];
			return /* @__PURE__ */ jsx("button", {
				type: "button",
				"data-testid": mine ? `ludo-token-${i}` : `ludo-foe-${i}`,
				"data-pos": walk.shown[who][i],
				"data-movable": can ? "1" : void 0,
				disabled: !can,
				onClick: () => onPick(i),
				style: {
					left: `${(p.x + off[0] - .35) * pct}%`,
					top: `${(p.y + off[1] - .35 - p.lift * .4) * pct}%`,
					width: `${pct * .7}%`,
					height: `${pct * .7}%`,
					background: COL[who],
					position: "absolute"
				},
				className: `absolute rounded-full border-2 border-white shadow ${can ? "animate-pulse ring-2 ring-white" : ""}`
			}, `${who}-${i}`);
		}))]
	});
}
function LudoBoard({ state, side, myTurn, onMove }) {
	const s = state;
	const walk = useLudoWalk(s);
	const [use3D, setUse3D] = useState(true);
	const [failed3D, setFailed3D] = useState(false);
	const show3D = use3D && !failed3D;
	const settled = !walk.busy;
	const movableList = myTurn && s.roll && settled ? movableTokens(s, side) : [];
	const movable = new Set(movableList);
	const pick = (i) => {
		if (movable.has(i)) onMove({ token: i });
	};
	const last = s.last;
	const home = (who) => walk.shown[who].filter((p) => p === 56).length;
	return /* @__PURE__ */ jsxs("div", {
		className: "flex w-full flex-col items-center gap-2",
		"data-testid": "ludo-board",
		"data-shown": walk.shown.map((x) => x.join(",")).join("|"),
		"data-busy": walk.busy ? "1" : "0",
		children: [
			show3D ? /* @__PURE__ */ jsx("div", {
				"data-testid": "ludo-3d",
				className: "relative aspect-square w-full max-w-[min(22rem,40dvh)] overflow-hidden rounded-xl",
				children: /* @__PURE__ */ jsx(Suspense, {
					fallback: /* @__PURE__ */ jsx("div", { className: "h-full w-full animate-pulse rounded-xl bg-surface" }),
					children: /* @__PURE__ */ jsx(Scene3DBoundary$1, {
						onError: () => setFailed3D(true),
						children: /* @__PURE__ */ jsx(Ludo3DScene, {
							walk,
							side,
							movable: movableList,
							onPick: pick,
							onError: () => setFailed3D(true)
						})
					})
				})
			}) : /* @__PURE__ */ jsx(Board2D, {
				walk,
				side,
				movable,
				onPick: pick
			}),
			/* @__PURE__ */ jsxs("div", {
				className: "flex w-full items-center justify-between text-xs",
				children: [
					/* @__PURE__ */ jsxs("span", { children: [
						/* @__PURE__ */ jsx("span", {
							className: "mr-1 inline-block size-2.5 rounded-full",
							style: { background: COL[side] }
						}),
						"You: ",
						home(side),
						"/4 home"
					] }),
					/* @__PURE__ */ jsx("span", {
						className: "text-2xl leading-none",
						"data-testid": "ludo-dice",
						"data-roll": s.roll || last?.roll || 0,
						children: walk.dice ? /* @__PURE__ */ jsx("span", {
							className: "inline-block animate-spin",
							children: "🎲"
						}) : DICE[s.roll || last?.roll || 0]
					}),
					/* @__PURE__ */ jsxs("span", { children: [
						/* @__PURE__ */ jsx("span", {
							className: "mr-1 inline-block size-2.5 rounded-full",
							style: { background: COL[1 - side] }
						}),
						"Them: ",
						home(1 - side),
						"/4 home"
					] })
				]
			}),
			last && !s.roll && settled ? /* @__PURE__ */ jsxs("p", {
				className: "text-[11px] text-muted",
				children: [
					last.side === side ? "You" : "They",
					" rolled ",
					last.roll,
					"pass" in last ? ": no move" : "cut" in last && last.cut ? ": sent a piece back!" : ""
				]
			}) : null,
			/* @__PURE__ */ jsxs("div", {
				className: "flex items-center gap-2",
				children: [myTurn && s.roll ? /* @__PURE__ */ jsx("p", {
					className: "text-xs",
					"data-testid": "ludo-pick",
					children: settled ? `You rolled ${s.roll}: tap a glowing piece` : "Rolling…"
				}) : /* @__PURE__ */ jsx("button", {
					type: "button",
					"data-testid": "ludo-roll",
					disabled: !myTurn || !settled,
					onClick: () => onMove({ roll: rollDie() }),
					className: "rounded-full bg-primary px-6 py-2 text-sm text-primary-fg disabled:opacity-40",
					children: "🎲 Roll"
				}), /* @__PURE__ */ jsx("button", {
					type: "button",
					"data-testid": "ludo-view",
					onClick: () => {
						setFailed3D(false);
						setUse3D(!show3D);
					},
					className: "rounded-full border border-border px-2 py-0.5 text-[10px] font-semibold",
					children: show3D ? "2D" : "3D"
				})]
			})
		]
	});
}
//#endregion
//#region src/components/boardgames/chess-board.tsx
/** Task 54: chess board, seen from my side (black sees it turned around).
* Task 54b: 3D board (lazy three.js chunk), 2D grid only if the 3D scene fails; 2D/3D button to switch. */
var GLYPH = {
	k: "♚",
	q: "♛",
	r: "♜",
	b: "♝",
	n: "♞",
	p: "♟"
};
var Chess3DScene = lazy(() => import("./chess-3d-scene-DhgYcMB5.js"));
/** 54b-fix (user 2026-12-09): 3D always first on every phone; 2D only when 3D fails (no WebGL, model
* load error, render/runtime error caught by the boundary below). The 2D/3D button is a manual switch
* for this board only (not saved, so the next game opens in 3D again). */
var Scene3DBoundary = class extends Component {
	state = { bad: false };
	static getDerivedStateFromError() {
		return { bad: true };
	}
	componentDidCatch() {
		this.props.onError();
	}
	render() {
		return this.state.bad ? null : this.props.children;
	}
};
function ChessBoard({ state, side, myTurn, onMove }) {
	const s = state;
	const [sel, setSel] = useState(null);
	const [promo, setPromo] = useState(null);
	const [use3D, setUse3D] = useState(true);
	const [failed3D, setFailed3D] = useState(false);
	const toggle3D = () => {
		const next = !(use3D && !failed3D);
		setFailed3D(false);
		setUse3D(next);
	};
	const show3D = use3D && !failed3D;
	useEffect(() => {
		setSel(null);
		setPromo(null);
	}, [s.b]);
	const legal = myTurn ? legalChess(s, side) : [];
	const targets = new Set(legal.filter((m) => m.from === sel).map((m) => m.to));
	const movable = new Set(legal.map((m) => m.from));
	const order = Array.from({ length: 64 }, (_, i) => side === 0 ? i : 63 - i);
	const checkSq = s.check ? kingSq(s.b, s.last ? 1 - (sideOfPiece(s.b[s.last[1]]) ?? 0) : 0) : -1;
	const tap = (sq) => {
		if (sel != null && targets.has(sq)) {
			if (legal.filter((m) => m.from === sel && m.to === sq).some((m) => m.promo)) setPromo({
				from: sel,
				to: sq
			});
			else onMove({
				from: sel,
				to: sq
			});
			setSel(null);
		} else if (movable.has(sq)) setSel(sq === sel ? null : sq);
		else setSel(null);
	};
	const targetList = [...targets].join(",");
	const view3D = useMemo(() => ({
		board: s.b,
		side,
		sel,
		targets: targetList ? targetList.split(",").map(Number) : [],
		last: s.last,
		checkSq
	}), [
		s.b,
		side,
		sel,
		targetList,
		s.last,
		checkSq
	]);
	const promoPicker = promo ? /* @__PURE__ */ jsx("div", {
		"data-testid": "ch-promo",
		className: "absolute inset-0 flex items-center justify-center gap-2 bg-black/60",
		children: [
			"q",
			"r",
			"b",
			"n"
		].map((k) => /* @__PURE__ */ jsx("button", {
			type: "button",
			"data-testid": `ch-promo-${k}`,
			className: "flex size-11 items-center justify-center rounded-xl bg-surface text-3xl",
			onClick: () => {
				onMove({
					...promo,
					promo: k
				});
				setPromo(null);
			},
			children: GLYPH[k]
		}, k))
	}) : null;
	const info = /* @__PURE__ */ jsxs("p", {
		className: "flex items-center gap-2 text-[11px] text-muted",
		"data-testid": "ch-info",
		children: [/* @__PURE__ */ jsxs("span", { children: [
			"You play ",
			side === 0 ? "white" : "black",
			s.check ? " · Check!" : ""
		] }), /* @__PURE__ */ jsx("button", {
			type: "button",
			"data-testid": "ch-view",
			onClick: toggle3D,
			className: "rounded-full border border-border px-2 py-0.5 text-[10px] font-semibold",
			children: show3D ? "2D" : "3D"
		})]
	});
	if (show3D) return /* @__PURE__ */ jsxs("div", {
		className: "flex w-full flex-col items-center gap-2",
		children: [/* @__PURE__ */ jsxs("div", {
			"data-testid": "ch-3d",
			className: "relative aspect-square w-full max-w-[min(22rem,40dvh)] overflow-hidden rounded-xl",
			children: [/* @__PURE__ */ jsx(Suspense, {
				fallback: /* @__PURE__ */ jsx("div", { className: "h-full w-full animate-pulse rounded-xl bg-surface" }),
				children: /* @__PURE__ */ jsx(Scene3DBoundary, {
					onError: () => setFailed3D(true),
					children: /* @__PURE__ */ jsx(Chess3DScene, {
						view: view3D,
						onTap: (sq) => myTurn && tap(sq),
						onError: () => setFailed3D(true)
					})
				})
			}), promoPicker]
		}), info]
	});
	return /* @__PURE__ */ jsxs("div", {
		className: "flex w-full flex-col items-center gap-2",
		children: [/* @__PURE__ */ jsxs("div", {
			className: "relative grid aspect-square w-full max-w-[min(20rem,36dvh)] grid-cols-8 grid-rows-8 overflow-hidden rounded-xl border border-border",
			children: [order.map((sq) => {
				const light = (Math.floor(sq / 8) + sq % 8) % 2 === 0;
				const p = s.b[sq];
				const o = sideOfPiece(p);
				const last = s.last && (s.last[0] === sq || s.last[1] === sq);
				return /* @__PURE__ */ jsxs("button", {
					type: "button",
					"data-testid": `ch-${sq}`,
					"data-piece": p,
					"data-target": targets.has(sq) ? "1" : void 0,
					"data-movable": movable.has(sq) ? "1" : void 0,
					disabled: !myTurn,
					onClick: () => tap(sq),
					className: `relative flex items-center justify-center text-[min(7vw,1.6rem)] leading-none ${light ? "bg-[#ecd8b6]" : "bg-[#9c6b43]"} ${sel === sq ? "ring-2 ring-gold ring-inset" : ""} ${last ? "after:absolute after:inset-0 after:bg-yellow-300/30" : ""} ${checkSq === sq ? "bg-red-500/80" : ""}`,
					children: [o != null ? /* @__PURE__ */ jsx("span", {
						className: o === 0 ? "text-white [text-shadow:0_0_2px_#000,0_0_1px_#000]" : "text-black [text-shadow:0_0_1px_#fff8]",
						children: GLYPH[p.toLowerCase()]
					}) : targets.has(sq) ? /* @__PURE__ */ jsx("span", { className: "size-2.5 rounded-full bg-black/30" }) : null, o != null && targets.has(sq) ? /* @__PURE__ */ jsx("span", { className: "absolute inset-0.5 rounded-full border-2 border-black/30" }) : null]
				}, sq);
			}), promoPicker]
		}), info]
	});
}
//#endregion
//#region src/components/board-games.tsx
/**
* Task 54: board games in a chat: game picker, invite card, board overlay (chat strip stays
* visible below), "How to play" guide (open at any time), resign, rematch, 3-day move limit.
*/
function useBoardGame(peerKind, peerId, contact) {
	const [ctx, setCtx] = useState(null);
	const [game, setGame] = useState(null);
	const [now, setNow] = useState(() => Date.now());
	useEffect(() => {
		if (!peerKind || !peerId) return;
		let live = true;
		(async () => {
			const remoteMe = await remoteChatUid(peerKind, peerId).catch(() => null);
			const me = remoteMe ?? getSessionUserId();
			if (!live || !me) return;
			setCtx({
				me,
				peer: peerId,
				id: gameIdFor(me, peerId),
				store: boardStore(Boolean(remoteMe)),
				remote: Boolean(remoteMe)
			});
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
		const t = setInterval(() => setNow(Date.now()), 1e3);
		return () => clearInterval(t);
	}, []);
	const act = useCallback((fn) => ctx ? ctx.store.transact(ctx.id, (cur) => fn(cur, ctx.me, ctx.peer)).then(() => true, (e) => {
		console.warn("board game write failed", e);
		return false;
	}) : Promise.resolve(false), [ctx]);
	const lastMoves = useRef(null);
	useEffect(() => {
		if (!ctx) return;
		const n = game ? game.moves : null;
		const prev = lastMoves.current;
		lastMoves.current = n;
		if (!game || prev == null || n == null || n <= prev) return;
		if (game.turn === ctx.me && !isBlockedEitherWay(ctx.peer)) playFeedback("move");
	}, [ctx, game]);
	const stale = Boolean(game && isStale(game, now));
	useEffect(() => {
		if (!stale || !game || game.contact) return;
		act((cur) => cur ? timeoutDraw(cur) : void 0);
	}, [
		stale,
		game,
		act
	]);
	useEffect(() => {
		if (!ctx || !game || game.kind !== "snakes" || game.status !== "playing" || game.turn === ctx.me) return;
		if (peerKind === "sample") return;
		const wait = Math.max(0, game.lastMoveAt + PASS_BACKUP_MS - Date.now()) + 500;
		const t = setTimeout(() => {
			act((cur, _me, peer) => {
				if (!cur || cur.kind !== "snakes" || cur.status !== "playing" || cur.turn !== peer) return void 0;
				if (Date.now() - cur.lastMoveAt < 3e4) return void 0;
				const next = applyBoardMove(gameDef("snakes"), cur, peer, { pass: true });
				return typeof next === "string" ? void 0 : next;
			});
		}, wait);
		return () => clearTimeout(t);
	}, [
		ctx,
		game,
		act,
		peerKind
	]);
	const hasGame = Boolean(game);
	useEffect(() => {
		if (!ctx || !hasGame) return;
		const beat = (s) => void ctx.store.setPresence(ctx.id, ctx.me, {
			s,
			at: Date.now()
		}).catch(() => {});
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
	const isBot = peerKind === "sample";
	useEffect(() => {
		if (!ctx || !isBot || !game) return;
		const bot = ctx.peer;
		let t;
		if (game.status === "invited" && game.inviter === ctx.me && !isExpired(game)) t = setTimeout(() => {
			ctx.store.transact(ctx.id, (cur) => cur && cur.status === "invited" ? {
				...cur,
				status: "playing",
				lastMoveAt: Date.now(),
				presence: {
					...cur.presence,
					[bot]: {
						s: "playing",
						at: Date.now()
					}
				},
				updatedAt: Date.now()
			} : void 0);
		}, 1200);
		else if (game.status === "playing" && game.turn === bot) t = setTimeout(() => {
			ctx.store.transact(ctx.id, (cur) => {
				if (!cur || cur.status !== "playing" || cur.turn !== bot) return void 0;
				const def = gameDef(cur.kind);
				const m = def.bot(readState(cur), sideOf(cur, bot));
				if (m == null) return void 0;
				const next = applyBoardMove(def, cur, bot, m);
				return typeof next === "string" ? void 0 : {
					...next,
					presence: {
						...next.presence,
						[bot]: {
							s: "playing",
							at: Date.now()
						}
					}
				};
			});
		}, 900);
		return () => clearTimeout(t);
	}, [
		ctx,
		isBot,
		game
	]);
	return {
		ready: Boolean(ctx),
		me: ctx?.me ?? null,
		peerUid: ctx?.peer ?? null,
		remote: ctx?.remote ?? false,
		isBot: peerKind === "sample",
		game,
		now,
		busy: Boolean(game && (game.status === "playing" || game.status === "invited" && !isExpired(game, now))),
		invite: (kind) => act((cur, me, peer) => cur && !isOver(cur) && !isExpired(cur) ? void 0 : newInvite(gameDef(kind), me, peer, contact)),
		accept: () => act((cur, me) => cur && cur.status === "invited" && cur.inviter !== me && !isExpired(cur) ? {
			...cur,
			status: "playing",
			lastMoveAt: Date.now(),
			presence: {
				...cur.presence,
				[me]: {
					s: "playing",
					at: Date.now()
				}
			},
			updatedAt: Date.now()
		} : void 0),
		decline: () => act((cur) => cur && cur.status === "invited" ? {
			...cur,
			status: "declined",
			updatedAt: Date.now()
		} : void 0),
		move: (m) => act((cur, me) => {
			if (!cur) return void 0;
			const next = applyBoardMove(gameDef(cur.kind), cur, me, m);
			if (typeof next === "string") {
				console.warn("move refused", next);
				return;
			}
			return next;
		}),
		resign: () => act((cur, me) => cur ? resign(cur, me) : void 0),
		close: () => act(() => null)
	};
}
function fmt(ms) {
	const s = Math.max(0, Math.ceil(ms / 1e3));
	return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}
var PICKER_GAMES = [{
	id: "ttt",
	title: "Tic-tac-toe",
	emoji: "❌"
}, ...[
	"snakes",
	"checkers",
	"ludo",
	"chess"
].filter((k) => BOARD_GAMES[k]).map((k) => ({
	id: k,
	title: BOARD_GAMES[k].title,
	emoji: BOARD_GAMES[k].emoji
}))];
/** 🎮 sheet: choose a game. All free. */
function GamePicker({ onPick, onClose }) {
	const [help, setHelp] = useState(null);
	return /* @__PURE__ */ jsxs("div", {
		className: "fixed inset-0 z-50 flex items-end justify-center bg-black/50",
		onClick: onClose,
		children: [/* @__PURE__ */ jsxs("div", {
			"data-testid": "game-picker",
			className: "w-full max-w-md rounded-t-3xl border border-border bg-bg p-4 pb-6",
			onClick: (e) => e.stopPropagation(),
			children: [
				/* @__PURE__ */ jsx("p", {
					className: "mb-1 text-sm font-semibold",
					children: "Play a game (free)"
				}),
				/* @__PURE__ */ jsx("p", {
					className: "mb-3 text-[11px] text-muted",
					children: "Moves are saved, so you can play over a few days. Nothing is won or lost."
				}),
				/* @__PURE__ */ jsx("div", {
					className: "grid grid-cols-2 gap-2",
					children: PICKER_GAMES.map((g) => /* @__PURE__ */ jsxs("div", {
						className: "flex items-center gap-1 rounded-2xl border border-border bg-surface",
						children: [/* @__PURE__ */ jsxs("button", {
							type: "button",
							"data-testid": `game-pick-${g.id}`,
							className: "flex-1 px-3 py-3 text-left text-sm",
							onClick: () => onPick(g.id),
							children: [/* @__PURE__ */ jsx("span", {
								className: "mr-1.5",
								children: g.emoji
							}), g.title]
						}), g.id !== "ttt" ? /* @__PURE__ */ jsx("button", {
							type: "button",
							"aria-label": "How to play",
							"data-testid": `game-help-${g.id}`,
							className: "px-2 text-xs text-muted",
							onClick: () => setHelp(g.id),
							children: "?"
						}) : null]
					}, g.id))
				})
			]
		}), help ? /* @__PURE__ */ jsx(HowToPlay, {
			kind: help,
			onClose: () => setHelp(null)
		}) : null]
	});
}
function HowToPlay({ kind, onClose }) {
	const def = gameDef(kind);
	return /* @__PURE__ */ jsx("div", {
		className: "fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-5",
		onClick: (e) => (e.stopPropagation(), onClose()),
		children: /* @__PURE__ */ jsxs("div", {
			"data-testid": "game-rules",
			className: "max-h-[80dvh] w-full max-w-sm overflow-y-auto rounded-3xl border border-border bg-bg p-5",
			onClick: (e) => e.stopPropagation(),
			children: [
				/* @__PURE__ */ jsxs("p", {
					className: "mb-2 text-base font-semibold",
					children: [
						def.emoji,
						" How to play ",
						def.title.toLowerCase()
					]
				}),
				/* @__PURE__ */ jsxs("ul", {
					className: "list-disc space-y-1.5 pl-4 text-sm",
					children: [def.rules.map((r, i) => /* @__PURE__ */ jsx("li", { children: r }, i)), /* @__PURE__ */ jsx("li", { children: "Your moves are saved: you can leave and play on later. Games with contacts have no time limit; with new people, 3 days without a move ends the game in a draw." })]
				}),
				/* @__PURE__ */ jsx("button", {
					type: "button",
					"data-testid": "game-rules-close",
					className: "mt-4 w-full rounded-full bg-primary py-2 text-sm text-primary-fg",
					onClick: onClose,
					children: "Got it"
				})
			]
		})
	});
}
/** Invite / declined / expired card in the chat. */
function BoardInviteCard({ t, peer, onInvite }) {
	const g = t.game;
	const [help, setHelp] = useState(false);
	if (!g || !t.me) return null;
	const title = gameDef(g.kind).title.toLowerCase();
	const mine = g.inviter === t.me;
	const again = () => onInvite ? onInvite(g.kind) : void t.invite(g.kind);
	if (g.status === "declined") return /* @__PURE__ */ jsxs("div", {
		"data-testid": "bg-declined",
		className: "mt-2 rounded-2xl border border-border bg-surface px-3 py-2 text-xs text-muted",
		children: [
			mine ? `${peer.name} can't play right now.` : "You said not now.",
			" ",
			/* @__PURE__ */ jsx("button", {
				type: "button",
				className: "underline",
				onClick: () => void t.close(),
				children: "OK"
			})
		]
	});
	if (g.status !== "invited") return null;
	const left = g.invitedAt + INVITE_TTL_MS - t.now;
	if (left <= 0) return /* @__PURE__ */ jsxs("div", {
		"data-testid": "bg-expired",
		className: "mt-2 rounded-2xl border border-border bg-surface px-3 py-2 text-xs text-muted",
		children: [
			"🎮 The ",
			title,
			" invite expired.",
			" ",
			/* @__PURE__ */ jsx("button", {
				type: "button",
				className: "underline",
				onClick: again,
				children: "Invite again"
			}),
			" ",
			/* @__PURE__ */ jsx("button", {
				type: "button",
				className: "underline",
				onClick: () => void t.close(),
				children: "Dismiss"
			})
		]
	});
	if (mine) return /* @__PURE__ */ jsxs("div", {
		"data-testid": "bg-waiting",
		className: "mt-2 rounded-2xl border border-border bg-surface px-3 py-2 text-xs text-muted",
		children: [
			"🎮 Waiting for ",
			peer.name,
			" to accept ",
			title,
			"… (",
			fmt(left),
			")",
			" ",
			/* @__PURE__ */ jsx("button", {
				type: "button",
				className: "underline",
				onClick: () => void t.close(),
				children: "Cancel"
			})
		]
	});
	return /* @__PURE__ */ jsxs("div", {
		"data-testid": "bg-invite",
		"data-kind": g.kind,
		className: "mt-2 rounded-2xl border border-gold/50 bg-surface px-3 py-2 text-sm",
		children: [
			/* @__PURE__ */ jsxs("p", { children: [
				"🎮 ",
				peer.name,
				" invited you to play ",
				title,
				" (free)"
			] }),
			/* @__PURE__ */ jsxs("p", {
				className: "text-[11px] text-muted",
				children: ["Expires in ", fmt(left)]
			}),
			/* @__PURE__ */ jsxs("div", {
				className: "mt-2 flex gap-2",
				children: [
					/* @__PURE__ */ jsx("button", {
						type: "button",
						"data-testid": "bg-accept",
						className: "rounded-full bg-primary px-3 py-1 text-xs text-primary-fg",
						onClick: () => void t.accept(),
						children: "Accept"
					}),
					/* @__PURE__ */ jsx("button", {
						type: "button",
						"data-testid": "bg-decline",
						className: "rounded-full border border-border px-3 py-1 text-xs",
						onClick: () => void t.decline(),
						children: "Not now"
					}),
					/* @__PURE__ */ jsx("button", {
						type: "button",
						"data-testid": "bg-invite-help",
						className: "ml-auto text-[11px] text-muted underline",
						onClick: () => setHelp(true),
						children: "How to play"
					})
				]
			}),
			help ? /* @__PURE__ */ jsx(HowToPlay, {
				kind: g.kind,
				onClose: () => setHelp(false)
			}) : null
		]
	});
}
function renderBoard(kind, p) {
	switch (kind) {
		case "snakes": return /* @__PURE__ */ jsx(SnakesBoard, { ...p });
		case "checkers": return /* @__PURE__ */ jsx(CheckersBoard, { ...p });
		case "ludo": return /* @__PURE__ */ jsx(LudoBoard, { ...p });
		case "chess": return /* @__PURE__ */ jsx(ChessBoard, { ...p });
		default: return null;
	}
}
/** Board over the chat; the bottom part (messages + input) stays visible. */
function BoardGameView({ t, peer, onInvite }) {
	const g = t.game;
	const [minimised, setMinimised] = useState(false);
	const [help, setHelp] = useState(false);
	const lastStatus = useRef(null);
	useEffect(() => {
		if (g?.status && g.status !== lastStatus.current && g.status !== "playing") setMinimised(false);
		lastStatus.current = g?.status ?? null;
	}, [g?.status]);
	if (!g || !t.me || g.status !== "playing" && g.status !== "won" && g.status !== "draw") return null;
	const def = gameDef(g.kind);
	const me = t.me;
	const side = sideOf(g, me);
	const peerUid = otherPlayer(g, me);
	const pp = g.presence?.[peerUid];
	const peerStatus = !pp || t.now - pp.at > 75e3 ? "away" : pp.s;
	const myTurn = g.status === "playing" && g.turn === me;
	const quiet = g.status === "playing" && t.now - g.lastMoveAt >= 2592e5;
	if (minimised) return /* @__PURE__ */ jsxs("button", {
		type: "button",
		"data-testid": "bg-resume",
		className: "fixed top-20 right-3 z-40 rounded-full border border-gold/60 bg-surface px-3 py-1.5 text-xs shadow",
		onClick: () => setMinimised(false),
		children: [
			def.emoji,
			" ",
			myTurn ? "Your turn" : def.title
		]
	});
	const statusText = g.status === "won" ? g.winner === me ? "You win! 🎉" : `${peer.name} wins` : g.status === "draw" ? quietEnded(g) ? "Draw: no move for 3 days" : "It's a draw" : myTurn ? "Your turn" : `${peer.name}'s turn`;
	return /* @__PURE__ */ jsxs("div", {
		"data-testid": "bg-board",
		"data-kind": g.kind,
		"data-status": g.status,
		"data-turn": myTurn ? "me" : "peer",
		className: "fixed inset-x-0 top-0 bottom-[38%] z-40 flex justify-center overflow-y-auto bg-bg/95 px-4 pt-3 backdrop-blur",
		children: [/* @__PURE__ */ jsxs("div", {
			className: "flex w-full max-w-sm flex-col items-center gap-2",
			children: [
				/* @__PURE__ */ jsxs("div", {
					className: "flex w-full items-center gap-3",
					children: [
						/* @__PURE__ */ jsx("div", {
							className: "size-9 shrink-0 overflow-hidden rounded-full",
							children: /* @__PURE__ */ jsx(Portrait, {
								name: peer.name,
								photo: peer.photo,
								hue: peer.hue
							})
						}),
						/* @__PURE__ */ jsxs("div", {
							className: "min-w-0 flex-1",
							children: [/* @__PURE__ */ jsxs("p", {
								className: "truncate text-sm font-medium",
								"data-testid": "bg-peer-name",
								children: [
									peer.name,
									" · ",
									def.title
								]
							}), /* @__PURE__ */ jsx("p", {
								className: "text-[11px] text-muted",
								"data-testid": "bg-peer-status",
								"data-state": peerStatus,
								children: peerStatus === "playing" ? "● Playing" : peerStatus === "paused" ? "Paused" : "Away"
							})]
						}),
						/* @__PURE__ */ jsx("button", {
							type: "button",
							"data-testid": "bg-help",
							className: "rounded-full border border-border px-2.5 py-1 text-xs",
							onClick: () => setHelp(true),
							children: "How to play"
						}),
						/* @__PURE__ */ jsx("button", {
							type: "button",
							"data-testid": "bg-minimise",
							className: "rounded-full border border-border px-2.5 py-1 text-xs",
							onClick: () => setMinimised(true),
							children: "Chat"
						})
					]
				}),
				/* @__PURE__ */ jsx("p", {
					"data-testid": "bg-status",
					className: "text-sm font-semibold",
					children: statusText
				}),
				quiet && g.contact ? /* @__PURE__ */ jsx("p", {
					"data-testid": "bg-reminder",
					className: "rounded-xl bg-gold/15 px-3 py-1 text-center text-[11px]",
					children: myTurn ? `${peer.name} is waiting for your move (3+ days).` : `No move for 3 days. Maybe remind ${peer.name} in the chat 🙂`
				}) : null,
				renderBoard(g.kind, {
					state: readState(g),
					side,
					myTurn,
					onMove: (m) => t.move(m)
				}),
				t.peerUid ? /* @__PURE__ */ jsx(GameReactions, {
					me,
					peer: t.peerUid,
					remote: t.remote,
					isBot: t.isBot
				}) : null,
				g.status === "playing" ? /* @__PURE__ */ jsxs("div", {
					className: "flex gap-2 pb-2",
					children: [/* @__PURE__ */ jsx("button", {
						type: "button",
						"data-testid": "bg-resign",
						className: "rounded-full border border-border px-4 py-1.5 text-xs text-muted",
						onClick: () => void t.resign(),
						children: "Give up"
					}), /* @__PURE__ */ jsx("button", {
						type: "button",
						"data-testid": "bg-quit",
						className: "rounded-full border border-border px-4 py-1.5 text-xs text-muted",
						onClick: () => void t.close(),
						children: "Quit game"
					})]
				}) : /* @__PURE__ */ jsxs("div", {
					className: "flex gap-2 pb-2",
					children: [/* @__PURE__ */ jsx("button", {
						type: "button",
						"data-testid": "bg-rematch",
						className: "rounded-full bg-primary px-4 py-1.5 text-xs text-primary-fg",
						onClick: () => onInvite ? onInvite(g.kind) : void t.invite(g.kind),
						children: "Rematch"
					}), /* @__PURE__ */ jsx("button", {
						type: "button",
						"data-testid": "bg-close",
						className: "rounded-full border border-border px-4 py-1.5 text-xs",
						onClick: () => void t.close(),
						children: "Close"
					})]
				})
			]
		}), help ? /* @__PURE__ */ jsx(HowToPlay, {
			kind: g.kind,
			onClose: () => setHelp(false)
		}) : null]
	});
}
function quietEnded(g) {
	return !g.contact && g.updatedAt - g.lastMoveAt >= 2592e5;
}
//#endregion
//#region src/routes/chats.$id.tsx?tsr-split=component
var chats_$id_exports = /* @__PURE__ */ __exportAll({ component: () => SplitComponent });
function Thread() {
	const { id } = Route.useParams();
	const navigate = useNavigate();
	const qc = useQueryClient();
	const [text, setText] = useState("");
	const [showGifts, setShowGifts] = useState(false);
	const [isPeerTyping, setIsPeerTyping] = useState(false);
	const { mask, maskName } = useWordFilter();
	const [revealed, setRevealed] = useState(() => /* @__PURE__ */ new Set());
	const [badWordWarn, setBadWordWarn] = useState(false);
	const [abuseWarn, setAbuseWarn] = useState(false);
	const [showProfile, setShowProfile] = useState(false);
	const q = useQuery({
		queryKey: ["chat", id],
		queryFn: () => getChat({ data: { conversationId: id } })
	});
	const safetyQ = useQuery({
		queryKey: ["safety", id],
		queryFn: () => getSafetyState({ data: { conversationId: id } })
	});
	const isPaused = Boolean(safetyQ.data?.paused);
	const isBlocked = Boolean(safetyQ.data?.blocked) || isPaused;
	const seenGifts = useRef(null);
	const [popup, setPopup] = useState(null);
	const msgs = q.data?.messages;
	useEffect(() => {
		if (!msgs) return;
		const giftKeys = msgs.filter((m) => m.kind === "gift" && !m.locked && isGift3DId(m.payload)).map((m) => ({
			key: String(m.id),
			gift: m.payload
		}));
		if (!seenGifts.current) {
			seenGifts.current = new Set(giftKeys.map((g) => g.key));
			return;
		}
		const fresh = giftKeys.filter((g) => !seenGifts.current.has(g.key));
		for (const g of fresh) seenGifts.current.add(g.key);
		const last = fresh[fresh.length - 1];
		if (last) setPopup(last);
	}, [msgs]);
	const listRef = useRef(null);
	const taRef = useRef(null);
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
		if (!first && lastMsg && !mine && lastMsg.kind !== "system" && !isBlockedRef.current) playFeedback("message");
		if (first || mine || nearBottom.current) requestAnimationFrame(() => {
			el.scrollTop = el.scrollHeight;
			nearBottom.current = true;
		});
	}, [msgs]);
	const isMemberChat = q.data?.peerKind === "user";
	const ttt = useTicTacToe(q.data?.peerKind, q.data?.peerId);
	const postInviteLine = () => sendGameInviteLine({ data: { conversationId: id } }).then(() => qc.invalidateQueries({ queryKey: ["chat", id] }));
	const inviteToGame = () => void ttt.invite().then(postInviteLine);
	const board = useBoardGame(q.data?.peerKind, q.data?.peerId, Boolean(q.data?.wallet.contact));
	const inviteToBoard = (k) => void board.invite(k).then(postInviteLine);
	const [showPicker, setShowPicker] = useState(false);
	useEffect(() => {
		if (!isMemberChat) return;
		return watchRemoteChat(id, () => {
			qc.invalidateQueries({ queryKey: ["chat", id] });
			qc.invalidateQueries({ queryKey: ["inbox"] });
		});
	}, [
		id,
		isMemberChat,
		qc
	]);
	const [blockedNote, setBlockedNote] = useState(false);
	/** Blocked people can't message, call or gift: show a note instead of the wallet. */
	const onFail = (res) => {
		if (res.reason === "blocked") {
			setBlockedNote(true);
			qc.invalidateQueries({ queryKey: ["safety", id] });
			return;
		}
		if (res.reason === "paused") {
			qc.invalidateQueries({ queryKey: ["safety", id] });
			return;
		}
		if (res.reason === "demo") return;
		if (res.reason === "paywall" && !isTokenPacksEnabled()) {
			refresh();
			return;
		}
		navigate({ to: "/wallet" });
	};
	const refresh = async () => {
		await qc.invalidateQueries({ queryKey: ["chat", id] });
		await qc.invalidateQueries({ queryKey: ["me"] });
		await qc.invalidateQueries({ queryKey: ["inbox"] });
	};
	const send = useMutation({
		mutationFn: () => sendMessage({ data: {
			conversationId: id,
			body: text
		} }),
		onSuccess: async (res) => {
			if (res.ok === false) {
				onFail(res);
				return;
			}
			if (hasBadWords(text) && noteAbusiveSend() >= 3) setAbuseWarn(true);
			setText("");
			if (taRef.current) taRef.current.style.height = "";
			setBadWordWarn(false);
			await refresh();
			if (res.willReply) {
				const peerId = q.data?.peerId ?? "";
				(async () => {
					const timing = peerId ? await getSampleReplyTiming(peerId) : {
						waitBeforeTypingMs: 1e3,
						typingMs: 2e3,
						online: false
					};
					await new Promise((r) => setTimeout(r, timing.waitBeforeTypingMs));
					setIsPeerTyping(true);
					await new Promise((r) => setTimeout(r, timing.typingMs));
					await deliverSampleReply({ data: { conversationId: id } });
					setIsPeerTyping(false);
					await refresh();
				})();
			}
		}
	});
	const [giftNote, setGiftNote] = useState(null);
	const gift = useMutation({
		mutationFn: (giftId) => sendGift({ data: {
			conversationId: id,
			giftId
		} }),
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
		}
	});
	const [tokenNote, setTokenNote] = useState(null);
	const giftTokens = useMutation({
		mutationFn: (tokens) => sendGiftTokens({ data: {
			conversationId: id,
			tokens
		} }),
		onSuccess: async (res) => {
			if (!res.ok) {
				if (res.reason === "blocked") onFail(res);
				else setTokenNote(res.message ?? "Could not send tokens");
				return;
			}
			setTokenNote(null);
			setShowGifts(false);
			await refresh();
		}
	});
	const unlock = useMutation({
		mutationFn: (messageId) => unlockChatMessage({ data: { messageId } }),
		onSuccess: async (res) => {
			if (!res.ok) {
				if (res.reason === "need_plan" || res.reason === "paywall") navigate({ to: "/wallet" });
				return;
			}
			await refresh();
		}
	});
	const video = useMutation({
		mutationFn: () => startVideo({ data: { conversationId: id } }),
		onSuccess: (res) => {
			if (!res.ok) {
				onFail(res);
				return;
			}
			navigate({
				to: "/call/$id",
				params: { id }
			});
		}
	});
	const voice = useMutation({
		mutationFn: () => startAudio({ data: { conversationId: id } }),
		onSuccess: (res) => {
			if (!res.ok) {
				onFail(res);
				return;
			}
			navigate({
				to: "/call/$id",
				params: { id },
				search: { mode: "audio" }
			});
		}
	});
	const data = q.data;
	if (q.isPending) return /* @__PURE__ */ jsx("p", {
		className: "px-5 text-muted",
		children: "Opening…"
	});
	if (!data) return /* @__PURE__ */ jsx("p", {
		className: "px-5 text-muted",
		children: "This chat is gone."
	});
	const costs = data.costs;
	return /* @__PURE__ */ jsxs("div", {
		className: "flex h-[calc(100dvh-8rem)] flex-col px-5",
		children: [
			/* @__PURE__ */ jsxs("div", {
				className: "flex items-center gap-3",
				children: [
					/* @__PURE__ */ jsxs("button", {
						type: "button",
						"data-testid": "chat-header-profile",
						"aria-label": "View profile",
						className: "flex min-w-0 flex-1 items-center gap-3 text-left",
						onClick: () => setShowProfile(true),
						children: [/* @__PURE__ */ jsx("div", {
							className: "size-12 shrink-0 overflow-hidden rounded-full",
							children: /* @__PURE__ */ jsx(Portrait, {
								name: data.peer.name,
								photo: data.peer.photo,
								hue: data.peer.hue
							})
						}), /* @__PURE__ */ jsxs("div", {
							className: "min-w-0 flex-1",
							children: [/* @__PURE__ */ jsxs("p", {
								className: "font-medium",
								children: [
									maskName(data.peer.name),
									data.peer.age ? `, ${data.wallet.contact ? data.peer.age : ageRange(data.peer.age)}` : "",
									data.peer.sample ? /* @__PURE__ */ jsx("span", {
										"data-testid": "chat-demo-label",
										className: "ml-2 rounded-full border border-border px-2 py-0.5 text-[10px] font-semibold tracking-wide text-fg",
										children: "Demo profile"
									}) : null,
									data.wallet.contact ? /* @__PURE__ */ jsx("span", {
										"data-testid": "chat-contact-label",
										className: "ml-2 rounded-full border border-border px-2 py-0.5 text-[10px] font-semibold tracking-wide text-fg",
										children: "Contact · free"
									}) : null
								]
							}), /* @__PURE__ */ jsxs("p", {
								className: "text-xs text-muted",
								"data-testid": "peer-presence",
								children: [
									data.peer.sample ? "Not a real person · scripted replies · free chat" : data.peer.online ? "Online" : "Offline",
									statusLabel(data.peer.status) ? ` · ${statusLabel(data.peer.status)}` : "",
									badgeChip(data.peer.badge, data.peer.star) ? /* @__PURE__ */ jsxs("span", {
										"data-testid": "chat-badge",
										children: [" · ", badgeChip(data.peer.badge, data.peer.star)]
									}) : null
								]
							})]
						})]
					}),
					showProfile ? /* @__PURE__ */ jsx(PeerProfileSheet, {
						conversationId: id,
						onClose: () => setShowProfile(false)
					}) : null,
					/* @__PURE__ */ jsxs(Link, {
						to: "/wallet",
						"data-testid": "chat-token-chip",
						"aria-label": `${data.wallet.credits} tokens, open wallet`,
						className: "shrink-0 rounded-full border border-gold/60 bg-gold/15 px-2.5 py-1 text-xs font-semibold text-fg",
						children: [/* @__PURE__ */ jsx("span", {
							"aria-hidden": true,
							children: "🪙 "
						}), data.wallet.credits]
					}),
					/* @__PURE__ */ jsx(SafetyMenu, {
						conversationId: id,
						peerName: data.peer.name,
						context: "chat"
					}),
					data.wallet.demo ? null : /* @__PURE__ */ jsxs(Fragment, { children: [/* @__PURE__ */ jsx("button", {
						className: "rounded-full border border-border px-3 py-1.5 text-xs",
						disabled: voice.isPending || isBlocked,
						onClick: () => voice.mutate(),
						"aria-label": "Voice call",
						children: "Voice"
					}), /* @__PURE__ */ jsx("button", {
						className: "rounded-full border border-border px-3 py-1.5 text-xs",
						disabled: video.isPending || isBlocked,
						onClick: () => video.mutate(),
						children: "Video"
					})] })
				]
			}),
			isPaused && !safetyQ.data?.blocked ? /* @__PURE__ */ jsx("p", {
				className: "mt-3 rounded-2xl border border-border bg-surface px-3 py-2 text-xs text-muted",
				"data-testid": "paused-banner",
				children: "This chat is paused because Find friends is off. Turn it on (top right of Chats) to reply. Contacts can always chat for free."
			}) : q.data?.away && !isBlocked ? /* @__PURE__ */ jsx("p", {
				className: "mt-3 rounded-2xl border border-border bg-surface px-3 py-2 text-xs text-muted",
				"data-testid": "away-banner",
				children: "Away, will see your message later. Tokens are only charged once your message is read."
			}) : isBlocked || blockedNote ? /* @__PURE__ */ jsx("p", {
				className: "mt-3 rounded-2xl border border-border bg-surface px-3 py-2 text-xs text-muted",
				"data-testid": "blocked-banner",
				children: safetyQ.data?.blockedByMe ? `You blocked ${data.peer.name}. Unblock from the ⚑ menu to message, call or send gifts.` : "You can't message, call or send gifts to this person."
			}) : null,
			!data.wallet.chat_paywall || data.wallet.has_plan ? null : data.wallet.free_sends_left <= 0 ? /* @__PURE__ */ jsxs("p", {
				"data-testid": "free-used-up",
				className: "mt-3 rounded-2xl border border-border bg-surface px-3 py-2 text-xs text-muted",
				children: [
					"Today's free messages are used up (",
					data.wallet.free_sends_per_day,
					" a day, back at midnight)",
					data.wallet.credits >= costs.sendMessage ? /* @__PURE__ */ jsxs(Fragment, { children: [
						". ",
						costs.sendMessage,
						" token per message now."
					] }) : isTokenPacksEnabled() ? /* @__PURE__ */ jsxs(Fragment, { children: [
						". Buy",
						" ",
						/* @__PURE__ */ jsx(Link, {
							to: "/wallet",
							className: "text-gold underline",
							children: "Starter"
						}),
						" ",
						"or use tokens to keep chatting."
					] }) : null
				]
			}) : data.wallet.free_sends_left < 100 ? /* @__PURE__ */ jsxs("p", {
				className: "mt-3 rounded-2xl border border-border bg-surface/60 px-3 py-2 text-xs text-muted",
				children: [
					data.wallet.free_sends_left,
					" free message",
					data.wallet.free_sends_left === 1 ? "" : "s",
					" left today · first",
					" ",
					data.wallet.free_reads_per_chat,
					" replies free to read"
				]
			}) : null,
			/* @__PURE__ */ jsxs("div", {
				ref: listRef,
				"data-testid": "chat-list",
				onScroll: (e) => {
					const el = e.currentTarget;
					nearBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 120;
				},
				className: "mt-4 min-h-0 flex-1 space-y-2 overflow-y-auto",
				children: [
					data.messages.every((m) => m.kind === "system") ? /* @__PURE__ */ jsxs("div", {
						"data-testid": "chat-empty",
						className: "flex flex-col items-center py-8 text-center",
						children: [
							/* @__PURE__ */ jsx("span", {
								className: "empty-float text-5xl",
								"aria-hidden": true,
								children: "👋"
							}),
							/* @__PURE__ */ jsxs("p", {
								className: "mt-3 font-display text-xl",
								children: ["Say hi to ", maskName(data.peer.name)]
							}),
							/* @__PURE__ */ jsx("p", {
								className: "mt-1 text-xs text-muted",
								children: "Break the ice with a message or a 3D gift."
							}),
							/* @__PURE__ */ jsxs("div", {
								className: "mt-4 flex gap-2",
								children: [/* @__PURE__ */ jsx("button", {
									type: "button",
									className: "rounded-full border border-border px-4 py-2 text-sm",
									disabled: isBlocked,
									onClick: () => setText("Hi! 👋"),
									children: "Hi! 👋"
								}), data.wallet.demo && data.wallet.chat_paywall ? null : /* @__PURE__ */ jsxs("button", {
									type: "button",
									className: "rounded-full bg-primary px-4 py-2 text-sm text-primary-fg",
									disabled: isBlocked,
									onClick: () => setShowGifts(true),
									children: [/* @__PURE__ */ jsx("span", {
										"aria-hidden": true,
										children: "🎁 "
									}), "Send a 3D gift"]
								})]
							})
						]
					}) : null,
					data.messages.map((m) => m.kind === "system" ? /* @__PURE__ */ jsx("div", {
						className: "mx-auto max-w-[95%] rounded-2xl border border-border bg-surface/80 px-3 py-2 text-center text-xs text-muted",
						children: m.body
					}, m.id) : /* @__PURE__ */ jsx("div", {
						className: `max-w-[85%] rounded-2xl px-3 py-2 text-sm ${m.sender === "me" ? "ml-auto bg-primary text-primary-fg" : "bg-surface text-fg"}`,
						children: m.locked ? /* @__PURE__ */ jsxs("div", { children: [/* @__PURE__ */ jsx("p", {
							className: "text-muted",
							children: m.body
						}), /* @__PURE__ */ jsxs("button", {
							type: "button",
							className: "mt-2 rounded-full bg-gold/20 px-3 py-1 text-xs text-gold",
							disabled: unlock.isPending,
							onClick: () => unlock.mutate(m.id),
							children: [
								"Unlock ·",
								" ",
								m.kind === "gift" ? costs.unlockGift : m.kind === "photo" ? costs.unlockPhoto : costs.unlockMessage,
								" ",
								"tokens"
							]
						})] }) : m.kind === "gift" && isGift3DId(m.payload) ? /* @__PURE__ */ jsxs("button", {
							type: "button",
							className: "flex items-center gap-2 text-left",
							"data-testid": "gift3d-message",
							"data-gift": m.payload,
							onClick: () => setPopup({
								gift: m.payload,
								key: `replay-${m.id}-${Date.now()}`
							}),
							children: [/* @__PURE__ */ jsx("img", {
								src: gift3dThumbUrl(m.payload),
								alt: "",
								className: "h-14 w-14 rounded-xl object-cover"
							}), /* @__PURE__ */ jsx("span", {
								className: "text-base",
								children: m.body
							})]
						}) : m.kind === "gift" ? /* @__PURE__ */ jsx("p", {
							className: "text-2xl",
							children: m.body
						}) : m.sender !== "me" && mask(m.body).hidden > 0 && !revealed.has(m.id) ? /* @__PURE__ */ jsxs("div", {
							"data-testid": "masked-message",
							children: [/* @__PURE__ */ jsx("p", { children: mask(m.body).text }), /* @__PURE__ */ jsx("button", {
								type: "button",
								className: "mt-1 text-[11px] text-muted underline",
								onClick: () => setRevealed((r) => new Set(r).add(m.id)),
								children: "Show hidden words"
							})]
						}) : /* @__PURE__ */ jsx("p", { children: m.body })
					}, m.id)),
					isPeerTyping ? /* @__PURE__ */ jsxs("div", {
						className: "max-w-[85%] rounded-2xl bg-surface px-4 py-3 text-sm text-muted",
						children: [/* @__PURE__ */ jsxs("span", {
							className: "inline-flex gap-1",
							children: [
								/* @__PURE__ */ jsx("span", {
									className: "animate-bounce",
									style: { animationDelay: "0ms" },
									children: "."
								}),
								/* @__PURE__ */ jsx("span", {
									className: "animate-bounce",
									style: { animationDelay: "150ms" },
									children: "."
								}),
								/* @__PURE__ */ jsx("span", {
									className: "animate-bounce",
									style: { animationDelay: "300ms" },
									children: "."
								})
							]
						}), /* @__PURE__ */ jsx("span", {
							className: "ml-2 text-xs",
							children: "typing…"
						})]
					}) : null
				]
			}),
			/* @__PURE__ */ jsx(GameInviteCard, {
				t: ttt,
				peer: data.peer,
				onInvite: inviteToGame
			}),
			/* @__PURE__ */ jsx(GameBoard, {
				t: ttt,
				peer: data.peer,
				onInvite: inviteToGame
			}),
			/* @__PURE__ */ jsx(BoardInviteCard, {
				t: board,
				peer: data.peer,
				onInvite: inviteToBoard
			}),
			/* @__PURE__ */ jsx(BoardGameView, {
				t: board,
				peer: data.peer,
				onInvite: inviteToBoard
			}),
			showPicker ? /* @__PURE__ */ jsx(GamePicker, {
				onClose: () => setShowPicker(false),
				onPick: (g) => {
					setShowPicker(false);
					if (g === "ttt") inviteToGame();
					else inviteToBoard(g);
				}
			}) : null,
			showGifts ? /* @__PURE__ */ jsx(PrefetchGift3D, {}) : null,
			popup ? /* @__PURE__ */ jsx(Gift3DPopup, {
				id: popup.gift,
				onDone: () => setPopup(null)
			}, popup.key) : null,
			showGifts ? /* @__PURE__ */ jsxs("div", {
				className: "mt-2 flex flex-wrap gap-2 border-t border-border pt-2",
				"data-testid": "gift-picker",
				children: [
					/* @__PURE__ */ jsxs("div", {
						className: "flex w-full items-center justify-between",
						children: [/* @__PURE__ */ jsx("p", {
							className: "text-sm font-semibold",
							children: "Send a gift"
						}), /* @__PURE__ */ jsx("button", {
							type: "button",
							className: "rounded-full border border-border px-3 py-1 text-xs",
							onClick: () => setShowGifts(false),
							children: "Cancel"
						})]
					}),
					/* @__PURE__ */ jsx("div", {
						className: "grid w-full grid-cols-4 gap-2",
						"data-testid": "gift3d-picker",
						children: GIFT_3D_PRESETS.map((g) => /* @__PURE__ */ jsxs("button", {
							type: "button",
							"data-testid": `gift3d-pick-${g.id}`,
							className: "flex flex-col items-center gap-1 rounded-2xl border border-border bg-surface p-1 text-[11px] disabled:opacity-50",
							disabled: gift.isPending,
							onClick: () => gift.mutate(g.id),
							children: [
								/* @__PURE__ */ jsx("span", {
									className: "grid h-14 w-14 place-items-center overflow-hidden rounded-xl bg-gradient-to-b from-primary/25 to-gold/20 ring-1 ring-white/10",
									children: /* @__PURE__ */ jsx("img", {
										src: gift3dThumbUrl(g.id),
										alt: "",
										className: "h-12 w-12 rounded-lg object-cover",
										loading: "lazy"
									})
								}),
								/* @__PURE__ */ jsx("span", {
									className: "leading-tight",
									children: g.label
								}),
								/* @__PURE__ */ jsx("span", {
									className: "text-muted",
									"data-testid": `gift3d-price-${g.id}`,
									children: data.wallet.free_3d_gifts ? "free" : `${gift3DPrice(g.id)} token${gift3DPrice(g.id) === 1 ? "" : "s"}`
								})
							]
						}, g.id))
					}),
					giftNote ? /* @__PURE__ */ jsx("p", {
						className: "w-full text-xs text-gold",
						"data-testid": "gift3d-note",
						children: giftNote
					}) : null,
					data.wallet.demo ? null : /* @__PURE__ */ jsx("div", {
						className: "chip-scroll flex w-full gap-2 overflow-x-auto pb-1 pr-6",
						"data-testid": "gift-legacy-row",
						children: GIFT_PRESETS.map((g) => /* @__PURE__ */ jsxs("button", {
							type: "button",
							className: "shrink-0 whitespace-nowrap rounded-2xl border border-border bg-surface px-3 py-2 text-sm",
							disabled: gift.isPending,
							onClick: () => gift.mutate(g.id),
							children: [
								g.emoji,
								" ",
								g.label,
								" · ",
								data.wallet.free_gifts ? "free" : `${costs.sendGift} tokens`
							]
						}, g.id))
					}),
					data.wallet.can_gift_tokens && !data.wallet.demo ? /* @__PURE__ */ jsxs("div", {
						className: "flex w-full flex-wrap items-center gap-2",
						"data-testid": "gift-tokens",
						children: [/* @__PURE__ */ jsx("span", {
							className: "text-xs text-muted",
							children: "Gift tokens:"
						}), costs.giftTokenAmounts.map((n) => /* @__PURE__ */ jsxs("button", {
							type: "button",
							"data-tokens": n,
							className: "rounded-2xl border border-gold/50 bg-surface px-3 py-1.5 text-xs",
							disabled: giftTokens.isPending,
							onClick: () => giftTokens.mutate(n),
							children: ["🪙 ", n]
						}, n))]
					}) : null,
					tokenNote ? /* @__PURE__ */ jsx("p", {
						className: "w-full text-xs text-gold",
						children: tokenNote
					}) : null
				]
			}) : null,
			data.wallet.woman_reply_free && data.wallet.chat_paywall ? /* @__PURE__ */ jsx("p", {
				className: "mt-1 text-[11px] text-muted",
				"data-testid": "reply-free",
				children: "Replying to him is free for you."
			}) : null,
			abuseWarn ? /* @__PURE__ */ jsxs("p", {
				"data-testid": "abuse-warning",
				className: "mt-2 rounded-2xl border border-gold/50 bg-surface px-3 py-2 text-xs text-gold",
				children: [
					"You have sent several messages with abusive words. People can report you, and repeated abuse can get your account suspended after a review. Please keep it respectful.",
					" ",
					/* @__PURE__ */ jsx("button", {
						type: "button",
						className: "underline",
						onClick: () => setAbuseWarn(false),
						children: "OK"
					})
				]
			}) : null,
			badWordWarn ? /* @__PURE__ */ jsxs("div", {
				"data-testid": "bad-word-warning",
				className: "mt-2 rounded-2xl border border-border bg-surface px-3 py-2 text-xs text-muted",
				children: ["Your message has words that will be hidden as #### for the other person. Send it anyway?", /* @__PURE__ */ jsxs("div", {
					className: "mt-2 flex gap-2",
					children: [/* @__PURE__ */ jsx("button", {
						type: "button",
						className: "rounded-full bg-primary px-3 py-1 text-primary-fg",
						disabled: send.isPending,
						onClick: () => send.mutate(),
						children: "Send anyway"
					}), /* @__PURE__ */ jsx("button", {
						type: "button",
						className: "rounded-full border border-border px-3 py-1",
						onClick: () => setBadWordWarn(false),
						children: "Edit message"
					})]
				})]
			}) : null,
			/* @__PURE__ */ jsxs("form", {
				className: "mt-2 flex items-end gap-2 border-t border-border pt-3 pb-2",
				onSubmit: (e) => {
					e.preventDefault();
					if (!text.trim()) return;
					if (hasBadWords(text) && !badWordWarn) {
						setBadWordWarn(true);
						return;
					}
					send.mutate();
				},
				children: [
					data.wallet.demo && data.wallet.chat_paywall ? null : /* @__PURE__ */ jsx("button", {
						type: "button",
						"data-testid": "gift-open",
						className: "h-9 rounded-full border border-border px-3 text-sm",
						disabled: isBlocked,
						onClick: () => setShowGifts(true),
						children: "🎁"
					}),
					/* @__PURE__ */ jsx("button", {
						type: "button",
						"data-testid": "game-start",
						"aria-label": "Play a game",
						className: "h-9 rounded-full border border-border px-3 text-sm",
						disabled: isBlocked || !ttt.ready || ttt.busy || !board.ready || board.busy,
						onClick: () => setShowPicker(true),
						children: "🎮"
					}),
					/* @__PURE__ */ jsx("textarea", {
						ref: taRef,
						rows: 1,
						value: text,
						onChange: (e) => {
							setText(e.target.value);
							setBadWordWarn(false);
							const el = e.currentTarget;
							el.style.height = "auto";
							el.style.height = `${Math.min(el.scrollHeight, 112)}px`;
						},
						onKeyDown: (e) => {
							if (e.key === "Enter" && !e.shiftKey) {
								e.preventDefault();
								e.currentTarget.form?.requestSubmit();
							}
						},
						placeholder: !data.wallet.chat_paywall || data.wallet.has_plan || data.wallet.free_sends_left >= 100 ? "Message" : data.wallet.free_sends_left > 0 ? `Message (${data.wallet.free_sends_left} free left today)` : `Message (${costs.sendMessage} token)`,
						className: "max-h-28 min-w-0 flex-1 resize-none rounded-2xl border border-border bg-surface px-4 py-2 text-sm leading-5"
					}),
					/* @__PURE__ */ jsx("button", {
						type: "submit",
						disabled: send.isPending || !text.trim() || isBlocked,
						className: "h-9 rounded-full bg-primary px-4 text-sm text-primary-fg",
						children: "Send"
					})
				]
			}),
			data.wallet.contact ? /* @__PURE__ */ jsx("p", {
				"data-testid": "contact-chat-note",
				className: "pb-2 text-[10px] text-muted",
				children: "Contact chat: messages, gifts and calls are always free."
			}) : data.wallet.demo ? /* @__PURE__ */ jsx("p", {
				"data-testid": "demo-chat-note",
				className: "pb-2 text-[10px] text-muted",
				children: "Demo profile: chatting and 3D gifts are free. Calls are only for real members."
			}) : /* @__PURE__ */ jsxs("p", {
				"data-testid": "price-note",
				className: "pb-2 text-[10px] text-muted",
				children: [
					data.wallet.free_sends_per_day,
					" messages a day free, then ",
					ECONOMY.sendMessageCredits,
					" token · gifts from ",
					ECONOMY.sendGiftCredits,
					" · voice ",
					ECONOMY.audioCreditsPerMinute,
					"/min · video ",
					ECONOMY.videoCreditsPerMinute,
					"/min (first ",
					ECONOMY.videoFreeSeconds,
					"s free).",
					" ",
					/* @__PURE__ */ jsx("span", {
						"data-testid": "early-prices-note",
						children: EARLY_PRICES_NOTE
					})
				]
			})
		]
	});
}
/** Warms the 3D viewer chunk + models once the gift picker is opened. */
function PrefetchGift3D() {
	useEffect(() => prefetchGift3D(), []);
	return null;
}
var SplitComponent = () => /* @__PURE__ */ jsx(AppGate, { children: /* @__PURE__ */ jsx(Thread, {}) });
//#endregion
export { SplitComponent as component, stackOffsets as i, tokenXY as n, ludoXY as r, chats_$id_exports as t };
