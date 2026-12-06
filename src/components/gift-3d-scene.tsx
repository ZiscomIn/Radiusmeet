// Lazy chunk for <Gift3DPopup>: the only module that imports three.js.
import { useEffect, useRef } from "react";
import {
  Box3,
  Group,
  PerspectiveCamera,
  PMREMGenerator,
  Scene,
  SRGBColorSpace,
  NeutralToneMapping,
  DirectionalLight,
  Mesh,
  type MeshStandardMaterial,
  Vector3,
  WebGLRenderer,
  type Object3D,
} from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";

export default function Gift3DScene({ url, durationMs, onError, onReady }: { url: string; durationMs: number; onError: () => void; onReady?: () => void }) {
  const host = useRef<HTMLDivElement>(null);
  const onErrorRef = useRef(onError);
  onErrorRef.current = onError;
  const onReadyRef = useRef(onReady);
  onReadyRef.current = onReady;

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    let renderer: WebGLRenderer;
    try {
      renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: "low-power", preserveDrawingBuffer: true });
    } catch {
      onErrorRef.current();
      return;
    }
    const size = el.clientWidth || 288;
    // Software WebGL (no GPU): render at 1x so the page stays responsive.
    const gl = renderer.getContext();
    const dbg = gl.getExtension("WEBGL_debug_renderer_info");
    const soft = /swiftshader|llvmpipe|software/i.test(String(dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : ""));
    renderer.setPixelRatio(soft ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(size, size);
    renderer.outputColorSpace = SRGBColorSpace;
    // Neutral keeps the hues and saturation of the graded textures (ACES washed them out).
    renderer.toneMapping = NeutralToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.domElement.dataset.testid = "gift3d-canvas";
    el.appendChild(renderer.domElement);

    const scene = new Scene();
    const pmrem = new PMREMGenerator(renderer);
    const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = env;
    // key + warm rim + moving sparkle light: crisp highlights on metal, petals and gems
    // (skipped on software WebGL, where every light costs a lot of CPU)
    const glint = new DirectionalLight(0xffffff, 1.4);
    if (!soft) {
      const key = new DirectionalLight(0xffffff, 2.2); key.position.set(2, 3, 3); scene.add(key);
      const rim = new DirectionalLight(0xffe2b0, 1.6); rim.position.set(-3, 1.5, -2); scene.add(rim);
      scene.add(glint);
    }
    const camera = new PerspectiveCamera(30, 1, 0.01, 50);
    const pivot = new Group();
    scene.add(pivot);

    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    let raf = 0;
    let disposed = false;
    let model: Object3D | null = null;
    let startAt = performance.now();

    const loader = new GLTFLoader();
    loader.setMeshoptDecoder(MeshoptDecoder);
    loader.load(
      url,
      (gltf) => {
        if (disposed) return;
        model = gltf.scene;
        model.traverse((o) => {
          if (!(o as Mesh).isMesh) return;
          const mats = ([] as MeshStandardMaterial[]).concat((o as Mesh).material as MeshStandardMaterial);
          for (const m of mats) {
            if ("envMapIntensity" in m) m.envMapIntensity = 1.6;
            if (soft && "clearcoat" in m) (m as unknown as { clearcoat: number }).clearcoat = 0;
          }
        });
        // Centre on the pivot and frame it (assets are normalised, but be safe).
        const box = new Box3().setFromObject(model);
        const c = box.getCenter(new Vector3());
        const s = box.getSize(new Vector3());
        model.position.sub(c);
        pivot.add(model);
        const radius = Math.max(s.x, s.y, s.z) * 0.62;
        const dist = radius / Math.tan((camera.fov * Math.PI) / 360);
        camera.position.set(0, dist * 0.2, dist);
        camera.lookAt(0, 0, 0);
        el.dataset.loaded = "1";
        startAt = performance.now();
        onReadyRef.current?.();
      },
      undefined,
      () => onErrorRef.current(),
    );

    const tick = (now: number) => {
      const t = (now - startAt) / 1000;
      if (model) {
        // pop in (ease-out-back over 0.5 s), then a gentle spin and bob
        const p = Math.min(1, t / 0.5);
        const k = 1.70158;
        const pop = 1 + (k + 1) * Math.pow(p - 1, 3) + k * Math.pow(p - 1, 2);
        pivot.scale.setScalar(reduced ? 1 : Math.max(0.01, pop));
        // slow turntable: one full turn every ~8 s, facing the camera at the middle of the show
        pivot.rotation.y = reduced ? 0 : (t - durationMs / 2000) * 0.8;
        glint.position.set(Math.sin(t * 1.7) * 3, 2, Math.cos(t * 1.7) * 3);
        pivot.position.y = reduced ? 0 : Math.sin(t * 2.2) * 0.03;
      }
      renderer.render(scene, camera);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      scene.traverse((o) => {
        const m = o as unknown as { geometry?: { dispose(): void }; material?: { dispose(): void } | { dispose(): void }[] };
        m.geometry?.dispose();
        const mats = Array.isArray(m.material) ? m.material : m.material ? [m.material] : [];
        for (const mat of mats) {
          for (const v of Object.values(mat)) if (v && typeof v === "object" && "isTexture" in v) (v as { dispose(): void }).dispose();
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

  return <div ref={host} className="h-full w-full" data-testid="gift3d-host" />;
}
