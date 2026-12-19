import { i as stackOffsets, r as ludoXY } from "./chats._id-BPN06jCd.js";
import { useEffect, useRef } from "react";
import { jsx } from "react/jsx-runtime";
import { Color, DirectionalLight, Euler, Group, HemisphereLight, NeutralToneMapping, PMREMGenerator, PerspectiveCamera, Raycaster, SRGBColorSpace, Scene, Vector2, Vector3, WebGLRenderer } from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
//#region src/components/boardgames/ludo-3d-scene.tsx
var LUDO_GLB = "/games3d/ludo.glb";
var FACE_UP = {
	1: [
		0,
		0,
		0
	],
	6: [
		Math.PI,
		0,
		0
	],
	2: [
		0,
		0,
		Math.PI / 2
	],
	5: [
		0,
		0,
		-Math.PI / 2
	],
	3: [
		Math.PI / 2,
		0,
		0
	],
	4: [
		-Math.PI / 2,
		0,
		0
	]
};
function Ludo3DScene({ walk, side, movable, onPick, onError }) {
	const host = useRef(null);
	const cb = useRef({
		onError,
		onPick
	});
	cb.current = {
		onError,
		onPick
	};
	const view = useRef({
		walk,
		movable,
		side
	});
	view.current = {
		walk,
		movable,
		side
	};
	const kickRef = useRef(() => {});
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
		let disposed = false;
		const gl = renderer.getContext();
		const dbg = gl.getExtension("WEBGL_debug_renderer_info");
		const soft = /swiftshader|llvmpipe|software/i.test(String(dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : ""));
		renderer.setPixelRatio(soft ? 1 : Math.min(window.devicePixelRatio || 1, 2));
		renderer.outputColorSpace = SRGBColorSpace;
		renderer.toneMapping = NeutralToneMapping;
		renderer.toneMappingExposure = 1.05;
		renderer.domElement.dataset.testid = "lu3d-canvas";
		el.appendChild(renderer.domElement);
		renderer.domElement.addEventListener("webglcontextlost", () => {
			if (!disposed) cb.current.onError();
		});
		const scene = new Scene();
		const pmrem = soft ? null : new PMREMGenerator(renderer);
		const env = pmrem ? pmrem.fromScene(new RoomEnvironment(), .04).texture : null;
		if (env) scene.environment = env;
		else scene.add(new HemisphereLight(16777215, 5588019, 2.2));
		const key = new DirectionalLight(16777215, 1.5);
		key.position.set(3, 10, 6);
		scene.add(key);
		const root = new Group();
		scene.add(root);
		const camera = new PerspectiveCamera(34, 1, .1, 100);
		const resize = () => {
			const w = el.clientWidth || 320;
			const h = el.clientHeight || w;
			renderer.setSize(w, h);
			camera.aspect = w / h;
			const dist = 27 / Math.min(1, camera.aspect);
			const elev = 62 * Math.PI / 180;
			camera.position.set(0, Math.sin(elev) * dist, Math.cos(elev) * dist);
			camera.lookAt(0, 0, .5);
			camera.updateProjectionMatrix();
			kick();
		};
		let pawns = null;
		let glow = [];
		let die = null;
		let raf = 0;
		const spin = new Euler();
		let spinFor = -1;
		const toLocal = (x, y) => [x - 7.5, y - 7.5];
		const place = (now) => {
			const { walk: w, movable: mv, side: me } = view.current;
			if (!pawns || !die) return false;
			let busy = false;
			const offs = stackOffsets(w);
			const pulse = .35 + .35 * Math.sin(now / 180);
			const canPick = !w.busy && mv.length > 0;
			for (const who of [0, 1]) for (let i = 0; i < 4; i++) {
				const o = pawns[who][i];
				const p = ludoXY(w, who, i, now);
				const off = offs.get(`${who}-${i}`) ?? [0, 0];
				const [lx, lz] = toLocal(p.x + off[0], p.y + off[1]);
				o.position.set(lx, p.lift * .8, lz);
				const sc = w.shown[who][i] === 56 && !(w.step?.who === who && w.step.i === i) ? .8 : 1.2;
				o.scale.setScalar(sc);
				const lit = canPick && who === me && mv.includes(i);
				for (const m of glow[who * 4 + i] ?? []) m.emissiveIntensity = lit ? pulse : 0;
				if (lit) busy = true;
				if (w.step?.who === who && w.step.i === i && now - w.step.t0 < w.step.dur) busy = true;
			}
			const d = w.dice;
			if (d) {
				const p = Math.min(1, (now - d.t0) / d.dur);
				die.visible = true;
				if (spinFor !== d.t0) {
					spinFor = d.t0;
					spin.set((2 + Math.floor(Math.random() * 2)) * Math.PI * 2, Math.random() * Math.PI * 2, (1 + Math.floor(Math.random() * 2)) * Math.PI * 2);
				}
				const f = Math.min(1, p / .65);
				const e = 1 - Math.pow(1 - f, 3);
				const [rx, ry, rz] = FACE_UP[d.roll];
				die.rotation.set(rx + spin.x * (1 - e), ry + spin.y * (1 - e), rz + spin.z * (1 - e));
				const bounce = f < 1 ? Math.abs(Math.cos(f * Math.PI * 2.5)) * (1 - f) * 4 : 0;
				const s = p < .9 ? 2.2 : 2.2 * Math.max(.001, 1 - (p - .9) / .1);
				die.scale.setScalar(s);
				die.position.set(0, .3 * s + bounce, 0);
				el.dataset.die = p >= .65 ? String(d.roll) : "";
				if (p < 1) busy = true;
			} else {
				die.visible = false;
				el.dataset.die = "";
			}
			return busy;
		};
		const frame = (now) => {
			raf = 0;
			const busy = place(now);
			renderer.render(scene, camera);
			el.dataset.animating = view.current.walk.busy || busy && Boolean(view.current.walk.step || view.current.walk.dice) ? "1" : "0";
			if (busy) kick();
		};
		function kick() {
			if (!raf && !disposed) raf = requestAnimationFrame(frame);
		}
		kickRef.current = kick;
		const ray = new Raycaster();
		const ndc = new Vector2();
		let down = null;
		const onDown = (e) => {
			down = {
				x: e.clientX,
				y: e.clientY
			};
		};
		const onUp = (e) => {
			if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 12 || !pawns) {
				down = null;
				return;
			}
			down = null;
			const { movable: mv, side: me, walk: w } = view.current;
			if (w.busy || !mv.length) return;
			const r = renderer.domElement.getBoundingClientRect();
			ndc.set((e.clientX - r.left) / r.width * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
			ray.setFromCamera(ndc, camera);
			const hit = ray.intersectObjects(pawns[me], true)[0];
			let pick = -1;
			if (hit) {
				let o = hit.object;
				while (o && o.userData.i === void 0) o = o.parent;
				if (o && mv.includes(o.userData.i)) pick = o.userData.i;
			}
			if (pick < 0) {
				const o = ray.ray.origin, d = ray.ray.direction;
				if (Math.abs(d.y) > 1e-6) {
					const p = new Vector3().copy(o).addScaledVector(d, -o.y / d.y);
					let best = 1.3;
					for (const i of mv) {
						const q = pawns[me][i].getWorldPosition(new Vector3());
						const dist = Math.hypot(q.x - p.x, q.z - p.z);
						if (dist < best) best = dist, pick = i;
					}
				}
			}
			if (pick >= 0) cb.current.onPick(pick);
		};
		renderer.domElement.addEventListener("pointerdown", onDown);
		renderer.domElement.addEventListener("pointerup", onUp);
		const hooks = el;
		hooks.__pawnPoint = (who, i) => {
			const p = pawns[who][i].getWorldPosition(new Vector3());
			p.y += .4;
			p.project(camera);
			const r = renderer.domElement.getBoundingClientRect();
			return {
				x: r.left + (p.x + 1) / 2 * r.width,
				y: r.top + (1 - p.y) / 2 * r.height
			};
		};
		hooks.__drawn = () => {
			const w = view.current.walk;
			return (pawns ?? []).map((row, who) => row.map((o, i) => {
				const q = o.position;
				const want = ludoXY({
					...w,
					step: null
				}, who, i, 0);
				const off = stackOffsets({
					...w,
					step: null
				}).get(`${who}-${i}`) ?? [0, 0];
				const [lx, lz] = toLocal(want.x + off[0], want.y + off[1]);
				return Math.hypot(q.x - lx, q.z - lz) < .05 && q.y < .01 ? String(w.shown[who][i]) : "-";
			}).join(",")).join("|");
		};
		const ro = new ResizeObserver(resize);
		ro.observe(el);
		resize();
		const loader = new GLTFLoader();
		loader.setMeshoptDecoder(MeshoptDecoder);
		loader.load(LUDO_GLB, (gltf) => {
			if (disposed) return;
			const found = {};
			gltf.scene.traverse((o) => {
				if ([
					"board",
					"p0",
					"p1",
					"die"
				].includes(o.name) && !found[o.name]) found[o.name] = o;
				if (o.isMesh) for (const m of [].concat(o.material)) m.envMapIntensity = .9;
			});
			if (Object.keys(found).length < 4) {
				cb.current.onError();
				return;
			}
			root.add(found.board);
			const made = [[], []];
			glow = [];
			for (const who of [0, 1]) for (let i = 0; i < 4; i++) {
				const g = new Group();
				const c = found[`p${who}`].clone(true);
				const mats = [];
				c.traverse((o) => {
					if (!o.isMesh) return;
					const m = o.material.clone();
					m.emissive = new Color(16777215);
					m.emissiveIntensity = 0;
					o.material = m;
					mats.push(m);
				});
				glow[who * 4 + i] = mats;
				g.add(c);
				g.userData.i = i;
				root.add(g);
				made[who].push(g);
			}
			pawns = made;
			const dg = new Group();
			dg.add(found.die);
			scene.add(dg);
			die = dg;
			die.visible = false;
			el.dataset.loaded = "1";
			kick();
		}, void 0, () => cb.current.onError());
		return () => {
			disposed = true;
			if (raf) cancelAnimationFrame(raf);
			ro.disconnect();
			renderer.domElement.removeEventListener("pointerdown", onDown);
			renderer.domElement.removeEventListener("pointerup", onUp);
			const seen = /* @__PURE__ */ new Set();
			scene.traverse((o) => {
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
			env?.dispose();
			pmrem?.dispose();
			renderer.dispose();
			renderer.forceContextLoss();
			renderer.domElement.remove();
		};
	}, []);
	useEffect(() => {
		kickRef.current();
	}, [walk, movable]);
	return /* @__PURE__ */ jsx("div", {
		ref: host,
		className: "h-full w-full",
		"data-testid": "lu3d-host"
	});
}
//#endregion
export { LUDO_GLB, Ludo3DScene as default };
