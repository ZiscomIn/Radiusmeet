import { useEffect, useRef } from "react";
import { jsx } from "react/jsx-runtime";
import { CircleGeometry, DirectionalLight, Group, HemisphereLight, Mesh, MeshBasicMaterial, NeutralToneMapping, PMREMGenerator, PerspectiveCamera, PlaneGeometry, Raycaster, RingGeometry, SRGBColorSpace, Scene, Vector2, Vector3, WebGLRenderer } from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
//#region src/components/boardgames/chess-3d-scene.tsx
var CHESS_GLB = "/games3d/chess.glb";
var sqX = (sq) => sq % 8 - 3.5;
var sqZ = (sq) => Math.floor(sq / 8) - 3.5;
var keyOf = (p) => (p === p.toUpperCase() ? "w" : "b") + p.toUpperCase();
function Chess3DScene({ view, onTap, onError, onReady }) {
	const host = useRef(null);
	const cb = useRef({
		onTap,
		onError,
		onReady
	});
	cb.current = {
		onTap,
		onError,
		onReady
	};
	const api = useRef(null);
	const viewRef = useRef(view);
	viewRef.current = view;
	useEffect(() => {
		const el = host.current;
		if (!el) return;
		let renderer;
		try {
			renderer = new WebGLRenderer({
				antialias: true,
				alpha: true,
				powerPreference: "low-power",
				preserveDrawingBuffer: true
			});
		} catch {
			cb.current.onError();
			return;
		}
		const gl = renderer.getContext();
		const dbg = gl.getExtension("WEBGL_debug_renderer_info");
		const soft = /swiftshader|llvmpipe|software/i.test(String(dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : ""));
		renderer.setPixelRatio(soft ? 1 : Math.min(window.devicePixelRatio || 1, 2));
		renderer.outputColorSpace = SRGBColorSpace;
		renderer.toneMapping = NeutralToneMapping;
		renderer.toneMappingExposure = 1.05;
		renderer.domElement.dataset.testid = "ch3d-canvas";
		renderer.domElement.style.touchAction = "manipulation";
		el.appendChild(renderer.domElement);
		renderer.domElement.addEventListener("webglcontextlost", () => {
			if (!disposed) cb.current.onError();
		});
		const scene = new Scene();
		const pmrem = soft ? null : new PMREMGenerator(renderer);
		const env = pmrem ? pmrem.fromScene(new RoomEnvironment(), .04).texture : null;
		if (env) scene.environment = env;
		else scene.add(new HemisphereLight(16777215, 5588019, 2.2));
		const key = new DirectionalLight(16777215, 1.6);
		key.position.set(3, 8, 5);
		scene.add(key);
		const camera = new PerspectiveCamera(34, 1, .1, 100);
		const root = new Group();
		scene.add(root);
		const piecesG = new Group();
		const marksG = new Group();
		root.add(piecesG, marksG);
		const resize = () => {
			const w = el.clientWidth || 320;
			const h = el.clientHeight || w;
			renderer.setSize(w, h);
			camera.aspect = w / h;
			const dist = 15.5 / Math.min(1, camera.aspect);
			const elev = 52 * Math.PI / 180;
			camera.position.set(0, Math.sin(elev) * dist, Math.cos(elev) * dist);
			camera.lookAt(0, .3, .35);
			camera.updateProjectionMatrix();
			kick();
		};
		const markMat = (color, opacity) => new MeshBasicMaterial({
			color,
			transparent: true,
			opacity,
			depthWrite: false
		});
		const sqGeo = new PlaneGeometry(1, 1);
		const dotGeo = new CircleGeometry(.17, 24);
		const ringGeo = new RingGeometry(.4, .48, 32);
		const mats = {
			sel: markMat(16106818, .55),
			last: markMat(16769126, .3),
			check: markMat(16722474, .6),
			dot: markMat(1052688, .38),
			ring: markMat(1052688, .42)
		};
		const addMark = (geo, mat, sq, y) => {
			const m = new Mesh(geo, mat);
			m.rotation.x = -Math.PI / 2;
			m.position.set(sqX(sq), y, sqZ(sq));
			m.renderOrder = 1;
			marksG.add(m);
		};
		let protos = null;
		let live = [];
		let anims = [];
		let raf = 0;
		let disposed = false;
		const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
		const place = (piece, sq) => {
			const o = protos[keyOf(piece)].clone();
			o.position.set(sqX(sq), 0, sqZ(sq));
			if (piece.toUpperCase() === "N") o.rotation.y = piece === "N" ? Math.PI / 2 : -Math.PI / 2;
			o.traverse((c) => c.userData.sq = sq);
			piecesG.add(o);
			return o;
		};
		const setSq = (o, sq) => o.traverse((c) => c.userData.sq = sq);
		let shown = null;
		const sync = (v) => {
			if (!protos) return;
			root.rotation.y = v.side === 1 ? Math.PI : 0;
			if (shown == null) {
				for (let i = 0; i < 64; i++) if (v.board[i] !== ".") live.push({
					obj: place(v.board[i], i),
					piece: v.board[i],
					sq: i
				});
			} else if (shown !== v.board) {
				const now = performance.now();
				const keep = [];
				const gone = [];
				for (const p of live) (v.board[p.sq] === p.piece ? keep : gone).push(p);
				const kept = new Set(keep.map((p) => p.sq));
				const arrivals = [...v.board].map((c, i) => ({
					c,
					i
				})).filter(({ c, i }) => c !== "." && !kept.has(i));
				const next = [...keep];
				for (const a of arrivals) {
					let best = -1, bd = 1e9;
					gone.forEach((g, gi) => {
						if (g.piece !== a.c) return;
						const d = Math.hypot(sqX(g.sq) - sqX(a.i), sqZ(g.sq) - sqZ(a.i));
						if (d < bd) {
							bd = d;
							best = gi;
						}
					});
					if (best < 0 && v.last && v.last[1] === a.i) best = gone.findIndex((g) => g.sq === v.last[0]);
					if (best >= 0) {
						const g = gone.splice(best, 1)[0];
						let obj = g.obj;
						if (g.piece !== a.c) {
							piecesG.remove(obj);
							obj = place(a.c, g.sq);
						}
						const isKnight = a.c.toUpperCase() === "N";
						anims.push({
							obj,
							from: obj.position.clone(),
							to: new Vector3(sqX(a.i), 0, sqZ(a.i)),
							hop: isKnight ? 1.1 : .35,
							t0: now,
							dur: reduced ? 1 : 420
						});
						setSq(obj, a.i);
						next.push({
							obj,
							piece: a.c,
							sq: a.i
						});
					} else next.push({
						obj: place(a.c, a.i),
						piece: a.c,
						sq: a.i
					});
				}
				for (const g of gone) {
					anims.push({
						obj: g.obj,
						from: g.obj.position.clone(),
						to: g.obj.position.clone().setY(-.01),
						hop: 0,
						t0: now + (reduced ? 0 : 280),
						dur: reduced ? 1 : 300,
						fade: true
					});
					setSq(g.obj, -1);
				}
				live = next;
			}
			shown = v.board;
			while (marksG.children.length) marksG.remove(marksG.children[0]);
			if (v.last) for (const sq of v.last) addMark(sqGeo, mats.last, sq, .004);
			if (v.checkSq >= 0) addMark(sqGeo, mats.check, v.checkSq, .006);
			if (v.sel != null) addMark(sqGeo, mats.sel, v.sel, .008);
			for (const t of v.targets) addMark(v.board[t] !== "." ? ringGeo : dotGeo, v.board[t] !== "." ? mats.ring : mats.dot, t, .01);
			el.dataset.board = v.board;
			kick();
		};
		const frame = (now) => {
			raf = 0;
			let busy = false;
			anims = anims.filter((a) => {
				const p = Math.max(0, Math.min(1, (now - a.t0) / a.dur));
				const e = p < .5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
				if (a.fade) {
					a.obj.scale.setScalar(Math.max(.001, 1 - e));
					a.obj.position.y = -.3 * e;
					if (p >= 1) piecesG.remove(a.obj);
				} else {
					a.obj.position.lerpVectors(a.from, a.to, e);
					a.obj.position.y = Math.sin(Math.PI * e) * a.hop;
				}
				if (p < 1) busy = true;
				return p < 1;
			});
			renderer.render(scene, camera);
			el.dataset.animating = busy ? "1" : "0";
			if (busy) kick();
		};
		function kick() {
			if (!raf && !disposed) raf = requestAnimationFrame(frame);
		}
		const ray = new Raycaster();
		const ndc = new Vector2();
		const planeSq = () => {
			const o = ray.ray.origin, d = ray.ray.direction;
			if (Math.abs(d.y) < 1e-6) return -1;
			const t = -o.y / d.y;
			const p = new Vector3().copy(o).addScaledVector(d, t);
			root.worldToLocal(p);
			const c = Math.floor(p.x + 4), r = Math.floor(p.z + 4);
			return c >= 0 && c < 8 && r >= 0 && r < 8 ? r * 8 + c : -1;
		};
		let down = null;
		const onDown = (e) => {
			down = {
				x: e.clientX,
				y: e.clientY
			};
		};
		const onUp = (e) => {
			if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 12) {
				down = null;
				return;
			}
			down = null;
			const r = renderer.domElement.getBoundingClientRect();
			ndc.set((e.clientX - r.left) / r.width * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
			ray.setFromCamera(ndc, camera);
			const hit = ray.intersectObjects(piecesG.children, true).find((h) => (h.object.userData.sq ?? -1) >= 0);
			const pSq = hit ? hit.object.userData.sq : -1;
			const bSq = planeSq();
			const v = viewRef.current;
			const mine = (sq) => sq >= 0 && v.board[sq] !== "." && v.board[sq] === v.board[sq].toUpperCase() === (v.side === 0);
			const useful = (sq) => sq >= 0 && (v.targets.includes(sq) || mine(sq));
			const sq = useful(pSq) ? pSq : useful(bSq) ? bSq : pSq >= 0 ? pSq : bSq;
			if (sq >= 0) cb.current.onTap(sq);
		};
		renderer.domElement.addEventListener("pointerdown", onDown);
		renderer.domElement.addEventListener("pointerup", onUp);
		el.__sqPoint = (sq) => {
			const p = root.localToWorld(new Vector3(sqX(sq), 0, sqZ(sq))).project(camera);
			const r = renderer.domElement.getBoundingClientRect();
			return {
				x: r.left + (p.x + 1) / 2 * r.width,
				y: r.top + (1 - p.y) / 2 * r.height
			};
		};
		el.__drawn = () => {
			const a = Array(64).fill(".");
			for (const p of live) {
				const c = Math.floor(p.obj.position.x + 4), r = Math.floor(p.obj.position.z + 4);
				if (c >= 0 && c < 8 && r >= 0 && r < 8) a[r * 8 + c] = a[r * 8 + c] === "." ? p.piece : "#";
			}
			const extra = piecesG.children.filter((o) => !live.some((p) => p.obj === o)).length;
			return a.join("") + (extra ? `+${extra}` : "");
		};
		const ro = new ResizeObserver(resize);
		ro.observe(el);
		resize();
		const loader = new GLTFLoader();
		loader.setMeshoptDecoder(MeshoptDecoder);
		loader.load(CHESS_GLB, (gltf) => {
			if (disposed) return;
			const g = gltf.scene;
			const found = {};
			g.traverse((o) => {
				if ((/^[wb][PNBRQK]$/.test(o.name) || o.name === "board") && !found[o.name]) found[o.name] = o;
				if (o.isMesh) for (const m of [].concat(o.material)) m.envMapIntensity = .9;
			});
			if (!found.board || Object.keys(found).length < 13) {
				cb.current.onError();
				return;
			}
			root.add(found.board);
			protos = {};
			for (const k of Object.keys(found)) if (k !== "board") {
				const w = new Group();
				w.add(found[k]);
				protos[k] = w;
			}
			el.dataset.loaded = "1";
			sync(viewRef.current);
			cb.current.onReady?.();
		}, void 0, () => cb.current.onError());
		api.current = { update: sync };
		return () => {
			disposed = true;
			api.current = null;
			if (raf) cancelAnimationFrame(raf);
			ro.disconnect();
			renderer.domElement.removeEventListener("pointerdown", onDown);
			renderer.domElement.removeEventListener("pointerup", onUp);
			const seen = /* @__PURE__ */ new Set();
			const all = [scene, ...protos ? Object.values(protos) : []];
			for (const r of all) r.traverse((o) => {
				const m = o;
				if (m.geometry && !seen.has(m.geometry)) {
					seen.add(m.geometry);
					m.geometry.dispose();
				}
				for (const mat of Array.isArray(m.material) ? m.material : m.material ? [m.material] : []) {
					if (seen.has(mat)) continue;
					seen.add(mat);
					for (const v of Object.values(mat)) if (v && typeof v === "object" && "isTexture" in v) v.dispose();
					mat.dispose();
				}
			});
			for (const g of [
				sqGeo,
				dotGeo,
				ringGeo
			]) g.dispose();
			for (const m of Object.values(mats)) m.dispose();
			env?.dispose();
			pmrem?.dispose();
			renderer.dispose();
			renderer.forceContextLoss();
			renderer.domElement.remove();
		};
	}, []);
	useEffect(() => {
		api.current?.update(view);
	}, [view]);
	return /* @__PURE__ */ jsx("div", {
		ref: host,
		className: "h-full w-full",
		"data-testid": "ch3d-host"
	});
}
//#endregion
export { CHESS_GLB, Chess3DScene as default };
