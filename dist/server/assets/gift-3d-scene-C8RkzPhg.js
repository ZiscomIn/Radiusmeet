import { useEffect, useRef } from "react";
import { jsx } from "react/jsx-runtime";
import { Box3, DirectionalLight, Group, NeutralToneMapping, PMREMGenerator, PerspectiveCamera, SRGBColorSpace, Scene, Vector3, WebGLRenderer } from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
//#region src/components/gift-3d-scene.tsx
function Gift3DScene({ url, durationMs, onError, onReady }) {
	const host = useRef(null);
	const onErrorRef = useRef(onError);
	onErrorRef.current = onError;
	const onReadyRef = useRef(onReady);
	onReadyRef.current = onReady;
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
			onErrorRef.current();
			return;
		}
		const size = el.clientWidth || 288;
		const gl = renderer.getContext();
		const dbg = gl.getExtension("WEBGL_debug_renderer_info");
		const soft = /swiftshader|llvmpipe|software/i.test(String(dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : ""));
		renderer.setPixelRatio(soft ? 1 : Math.min(window.devicePixelRatio || 1, 2));
		renderer.setSize(size, size);
		renderer.outputColorSpace = SRGBColorSpace;
		renderer.toneMapping = NeutralToneMapping;
		renderer.toneMappingExposure = 1.15;
		renderer.domElement.dataset.testid = "gift3d-canvas";
		el.appendChild(renderer.domElement);
		const scene = new Scene();
		const pmrem = new PMREMGenerator(renderer);
		const env = pmrem.fromScene(new RoomEnvironment(), .04).texture;
		scene.environment = env;
		const glint = new DirectionalLight(16777215, 1.4);
		if (!soft) {
			const key = new DirectionalLight(16777215, 2.2);
			key.position.set(2, 3, 3);
			scene.add(key);
			const rim = new DirectionalLight(16769712, 1.6);
			rim.position.set(-3, 1.5, -2);
			scene.add(rim);
			scene.add(glint);
		}
		const camera = new PerspectiveCamera(30, 1, .01, 50);
		const pivot = new Group();
		scene.add(pivot);
		const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
		let raf = 0;
		let disposed = false;
		let model = null;
		let startAt = performance.now();
		const loader = new GLTFLoader();
		loader.setMeshoptDecoder(MeshoptDecoder);
		loader.load(url, (gltf) => {
			if (disposed) return;
			model = gltf.scene;
			model.traverse((o) => {
				if (!o.isMesh) return;
				const mats = [].concat(o.material);
				for (const m of mats) {
					if ("envMapIntensity" in m) m.envMapIntensity = 1.6;
					if (soft && "clearcoat" in m) m.clearcoat = 0;
				}
			});
			const box = new Box3().setFromObject(model);
			const c = box.getCenter(new Vector3());
			const s = box.getSize(new Vector3());
			model.position.sub(c);
			pivot.add(model);
			const dist = Math.max(s.x, s.y, s.z) * .62 / Math.tan(camera.fov * Math.PI / 360);
			camera.position.set(0, dist * .2, dist);
			camera.lookAt(0, 0, 0);
			el.dataset.loaded = "1";
			startAt = performance.now();
			onReadyRef.current?.();
		}, void 0, () => onErrorRef.current());
		const tick = (now) => {
			const t = (now - startAt) / 1e3;
			if (model) {
				const p = Math.min(1, t / .5);
				const pop = 1 + 2.70158 * Math.pow(p - 1, 3) + 1.70158 * Math.pow(p - 1, 2);
				pivot.scale.setScalar(reduced ? 1 : Math.max(.01, pop));
				pivot.rotation.y = reduced ? 0 : (t - durationMs / 2e3) * .8;
				glint.position.set(Math.sin(t * 1.7) * 3, 2, Math.cos(t * 1.7) * 3);
				pivot.position.y = reduced ? 0 : Math.sin(t * 2.2) * .03;
			}
			renderer.render(scene, camera);
			raf = requestAnimationFrame(tick);
		};
		raf = requestAnimationFrame(tick);
		return () => {
			disposed = true;
			cancelAnimationFrame(raf);
			scene.traverse((o) => {
				const m = o;
				m.geometry?.dispose();
				const mats = Array.isArray(m.material) ? m.material : m.material ? [m.material] : [];
				for (const mat of mats) {
					for (const v of Object.values(mat)) if (v && typeof v === "object" && "isTexture" in v) v.dispose();
					mat.dispose();
				}
			});
			env.dispose();
			pmrem.dispose();
			renderer.dispose();
			renderer.forceContextLoss();
			renderer.domElement.remove();
		};
	}, [url, durationMs]);
	return /* @__PURE__ */ jsx("div", {
		ref: host,
		className: "h-full w-full",
		"data-testid": "gift3d-host"
	});
}
//#endregion
export { Gift3DScene as default };
