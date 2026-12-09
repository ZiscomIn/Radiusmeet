// Task 54b: lazy chunk for the 3D snakes and ladders board (the only snakes module that imports three.js).
// Model: public/games3d/snakes.glb (built by scripts/3d/build-snakes.mjs from the game logic): node "board"
// (1 square = 1 unit, top at y = 0, grid centre at the origin, square 1 at the front-left), pawns "p0" "p1",
// and "die" (1 on +Y, 6 -Y, 2 +X, 5 -X, 3 -Z, 4 +Z). Moves are played by useSnakesWalk (dice, box by box
// walk, ladder / snake slide); this scene only draws them. Renders only while something moves.
import { useEffect, useRef } from "react";
import {
  DirectionalLight,
  Euler,
  Group,
  HemisphereLight,
  NeutralToneMapping,
  PerspectiveCamera,
  PMREMGenerator,
  Scene,
  SRGBColorSpace,
  WebGLRenderer,
  type Material,
  type Mesh,
  type MeshStandardMaterial,
  type Object3D,
} from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { tokenXY, type SnakesWalk } from "@/components/boardgames/use-snakes-walk";

export const SNAKES_GLB = "/games3d/snakes.glb";

/** Die rotation that puts face k on top. */
const FACE_UP: Record<number, [number, number, number]> = {
  1: [0, 0, 0],
  6: [Math.PI, 0, 0],
  2: [0, 0, Math.PI / 2],
  5: [0, 0, -Math.PI / 2],
  3: [Math.PI / 2, 0, 0],
  4: [-Math.PI / 2, 0, 0],
};

type Props = { walk: SnakesWalk; onError: () => void; onReady?: () => void };

export default function Snakes3DScene({ walk, onError, onReady }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const cb = useRef({ onError, onReady });
  cb.current = { onError, onReady };
  const walkRef = useRef(walk);
  walkRef.current = walk;
  const kickRef = useRef<() => void>(() => {});

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    let renderer: WebGLRenderer;
    try {
      renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: "low-power", preserveDrawingBuffer: true });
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
    renderer.domElement.dataset.testid = "sn3d-canvas";
    el.appendChild(renderer.domElement);
    renderer.domElement.addEventListener("webglcontextlost", () => {
      if (!disposed) cb.current.onError();
    });

    const scene = new Scene();
    const pmrem = soft ? null : new PMREMGenerator(renderer);
    const env = pmrem ? pmrem.fromScene(new RoomEnvironment(), 0.04).texture : null;
    if (env) scene.environment = env;
    else scene.add(new HemisphereLight(0xffffff, 0x554433, 2.2));
    const key = new DirectionalLight(0xffffff, 1.5);
    key.position.set(3, 10, 6);
    scene.add(key);
    const camera = new PerspectiveCamera(34, 1, 0.1, 100);

    const resize = () => {
      const w = el.clientWidth || 320;
      const h = el.clientHeight || w;
      renderer.setSize(w, h);
      camera.aspect = w / h;
      const dist = 19.5 / Math.min(1, camera.aspect);
      const elev = (60 * Math.PI) / 180;
      camera.position.set(0, Math.sin(elev) * dist, Math.cos(elev) * dist);
      camera.lookAt(0, 0, 0.45);
      camera.updateProjectionMatrix();
      kick();
    };

    let pawns: [Object3D, Object3D] | null = null;
    let die: Object3D | null = null;
    let raf = 0;
    const spin = new Euler();
    let spinFor = -1;

    const place = (now: number) => {
      const w = walkRef.current;
      if (!pawns || !die) return false;
      let busy = false;
      for (const who of [0, 1] as const) {
        const o = pawns[who];
        const moving = w.step?.who === who;
        o.visible = w.shown[who] > 0 || moving;
        const p = tokenXY(w, who, now);
        const off = p.y > 10 ? 0.1 : 0; // start spot sits on the frame
        o.position.set(p.x - 5 + (who === 0 ? -0.2 : 0.2), off + p.lift * 0.75, p.y - 5);
        if (moving && now - w.step!.t0 < w.step!.dur) busy = true;
      }
      const d = w.dice;
      if (d) {
        const p = Math.min(1, (now - d.t0) / d.dur);
        die.visible = true;
        if (spinFor !== d.t0) {
          spinFor = d.t0;
          spin.set((2 + Math.floor(Math.random() * 2)) * Math.PI * 2, Math.random() * Math.PI * 2, (1 + Math.floor(Math.random() * 2)) * Math.PI * 2);
        }
        // fall + tumble (0..0.65), rest (..0.9), shrink away
        const f = Math.min(1, p / 0.65);
        const e = 1 - Math.pow(1 - f, 3);
        const [rx, ry, rz] = FACE_UP[d.roll];
        die.rotation.set(rx + spin.x * (1 - e), ry + spin.y * (1 - e), rz + spin.z * (1 - e));
        const bounce = f < 1 ? Math.abs(Math.cos(f * Math.PI * 2.5)) * (1 - f) * 3.5 : 0;
        const s = p < 0.9 ? 1.6 : 1.6 * Math.max(0.001, 1 - (p - 0.9) / 0.1);
        die.scale.setScalar(s);
        die.position.set(0, 0.3 * s + bounce, 0.6);
        el.dataset.die = p >= 0.65 ? String(d.roll) : "";
        if (p < 1) busy = true;
      } else {
        die.visible = false;
        el.dataset.die = "";
      }
      return busy;
    };

    const frame = (now: number) => {
      raf = 0;
      const busy = place(now);
      renderer.render(scene, camera);
      el.dataset.animating = busy ? "1" : "0";
      if (busy) kick();
    };
    function kick() {
      if (!raf && !disposed) raf = requestAnimationFrame(frame);
    }
    kickRef.current = kick;

    // Test hook: the square each pawn stands on right now (from its drawn position), "-" while between squares.
    (el as unknown as { __drawn: () => string }).__drawn = () =>
      (pawns ?? []).map((o, who) => {
        if (!o.visible) return "0";
        const gx = o.position.x + 5 - (who === 0 ? -0.2 : 0.2), gy = o.position.z + 5;
        const c = Math.floor(gx), r = 9 - Math.floor(gy);
        if (Math.abs(gx - c - 0.5) > 0.05 || Math.abs(gy - Math.floor(gy) - 0.5) > 0.05 || r < 0 || r > 9) return "-";
        return String(r * 10 + (r % 2 === 0 ? c + 1 : 10 - c));
      }).join(",");

    const ro = new ResizeObserver(resize);
    ro.observe(el);
    resize();

    const loader = new GLTFLoader();
    loader.setMeshoptDecoder(MeshoptDecoder);
    loader.load(
      SNAKES_GLB,
      (gltf) => {
        if (disposed) return;
        const found: Record<string, Object3D> = {};
        gltf.scene.traverse((o) => {
          if (["board", "p0", "p1", "die"].includes(o.name) && !found[o.name]) found[o.name] = o;
          if ((o as Mesh).isMesh) for (const m of ([] as MeshStandardMaterial[]).concat((o as Mesh).material as MeshStandardMaterial)) m.envMapIntensity = 0.9;
        });
        if (Object.keys(found).length < 4) {
          cb.current.onError();
          return;
        }
        // nodes keep their own transforms (meshopt quantization); wrap the movable ones in groups
        scene.add(found.board);
        const wrap = (o: Object3D) => {
          const g = new Group();
          g.add(o);
          scene.add(g);
          return g;
        };
        pawns = [wrap(found.p0), wrap(found.p1)];
        for (const p of pawns) p.scale.setScalar(1.45);
        die = wrap(found.die);
        die.visible = false;
        el.dataset.loaded = "1";
        kick();
        cb.current.onReady?.();
      },
      undefined,
      () => cb.current.onError(),
    );

    return () => {
      disposed = true;
      if (raf) cancelAnimationFrame(raf);
      ro.disconnect();
      const seen = new Set<unknown>();
      scene.traverse((o) => {
        const m = o as unknown as { geometry?: { dispose(): void }; material?: Material | Material[] };
        if (m.geometry && !seen.has(m.geometry)) {
          seen.add(m.geometry);
          m.geometry.dispose();
        }
        for (const mat of Array.isArray(m.material) ? m.material : m.material ? [m.material] : []) {
          if (seen.has(mat)) continue;
          seen.add(mat);
          for (const v of Object.values(mat)) if (v && typeof v === "object" && "isTexture" in v) (v as { dispose(): void }).dispose();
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
  }, [walk]);

  return <div ref={host} className="h-full w-full" data-testid="sn3d-host" />;
}
