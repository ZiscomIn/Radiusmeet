// Task 54b: lazy chunk for the 3D ludo board (the only ludo module that imports three.js).
// Model: public/games3d/ludo.glb (built by scripts/3d/build-ludo.mjs on the track of ludo-path.ts): node
// "board" (1 square = 1 unit, top at y = 0, centre at the origin, red corner at the back-left), pawns
// "p0" (red) "p1" (yellow) cloned 4 times each, and "die". Moves are played by useLudoWalk (die, then
// box-by-box walk); this scene only draws them and turns taps on a glowing pawn into onPick(i).
import { useEffect, useRef } from "react";
import {
  Color,
  DirectionalLight,
  Euler,
  Group,
  HemisphereLight,
  NeutralToneMapping,
  PerspectiveCamera,
  PMREMGenerator,
  Raycaster,
  Scene,
  SRGBColorSpace,
  Vector2,
  Vector3,
  WebGLRenderer,
  type Material,
  type Mesh,
  type MeshStandardMaterial,
  type Object3D,
} from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { ludoXY, stackOffsets, type LudoWalk } from "@/components/boardgames/use-ludo-walk";

export const LUDO_GLB = "/games3d/ludo.glb";

const FACE_UP: Record<number, [number, number, number]> = {
  1: [0, 0, 0],
  6: [Math.PI, 0, 0],
  2: [0, 0, Math.PI / 2],
  5: [0, 0, -Math.PI / 2],
  3: [Math.PI / 2, 0, 0],
  4: [-Math.PI / 2, 0, 0],
};

type Props = { walk: LudoWalk; side: 0 | 1; movable: number[]; onPick: (i: number) => void; onError: () => void };

export default function Ludo3DScene({ walk, side, movable, onPick, onError }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const cb = useRef({ onError, onPick });
  cb.current = { onError, onPick };
  const view = useRef({ walk, movable, side });
  view.current = { walk, movable, side };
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
    renderer.domElement.dataset.testid = "lu3d-canvas";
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
    // Same layout as the 2D board for both players: red corner back-left, yellow front-right.
    const root = new Group();
    scene.add(root);
    const camera = new PerspectiveCamera(34, 1, 0.1, 100);

    const resize = () => {
      const w = el.clientWidth || 320;
      const h = el.clientHeight || w;
      renderer.setSize(w, h);
      camera.aspect = w / h;
      const dist = 27 / Math.min(1, camera.aspect);
      const elev = (62 * Math.PI) / 180;
      camera.position.set(0, Math.sin(elev) * dist, Math.cos(elev) * dist);
      camera.lookAt(0, 0, 0.5);
      camera.updateProjectionMatrix();
      kick();
    };

    let pawns: Group[][] | null = null; // [side][i]
    let glow: MeshStandardMaterial[][] = [];
    let die: Object3D | null = null;
    let raf = 0;
    const spin = new Euler();
    let spinFor = -1;
    const toLocal = (x: number, y: number) => [x - 7.5, y - 7.5] as const;

    const place = (now: number) => {
      const { walk: w, movable: mv, side: me } = view.current;
      if (!pawns || !die) return false;
      let busy = false;
      const offs = stackOffsets(w);
      const pulse = 0.35 + 0.35 * Math.sin(now / 180);
      const canPick = !w.busy && mv.length > 0;
      for (const who of [0, 1] as const)
        for (let i = 0; i < 4; i++) {
          const o = pawns[who][i];
          const p = ludoXY(w, who, i, now);
          const off = offs.get(`${who}-${i}`) ?? [0, 0];
          const [lx, lz] = toLocal(p.x + off[0], p.y + off[1]);
          o.position.set(lx, p.lift * 0.8, lz);
          const sc = w.shown[who][i] === 56 && !(w.step?.who === who && w.step.i === i) ? 0.8 : 1.2;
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
        const f = Math.min(1, p / 0.65);
        const e = 1 - Math.pow(1 - f, 3);
        const [rx, ry, rz] = FACE_UP[d.roll];
        die.rotation.set(rx + spin.x * (1 - e), ry + spin.y * (1 - e), rz + spin.z * (1 - e));
        const bounce = f < 1 ? Math.abs(Math.cos(f * Math.PI * 2.5)) * (1 - f) * 4 : 0;
        const s = p < 0.9 ? 2.2 : 2.2 * Math.max(0.001, 1 - (p - 0.9) / 0.1);
        die.scale.setScalar(s);
        die.position.set(0, 0.3 * s + bounce, 0);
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
      el.dataset.animating = view.current.walk.busy || (busy && Boolean(view.current.walk.step || view.current.walk.dice)) ? "1" : "0";
      if (busy) kick();
    };
    function kick() {
      if (!raf && !disposed) raf = requestAnimationFrame(frame);
    }
    kickRef.current = kick;

    // taps: the pawn under the finger, else the nearest of my glowing pawns to the board point
    const ray = new Raycaster();
    const ndc = new Vector2();
    let down: { x: number; y: number } | null = null;
    const onDown = (e: PointerEvent) => {
      down = { x: e.clientX, y: e.clientY };
    };
    const onUp = (e: PointerEvent) => {
      if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 12 || !pawns) {
        down = null;
        return;
      }
      down = null;
      const { movable: mv, side: me, walk: w } = view.current;
      if (w.busy || !mv.length) return;
      const r = renderer.domElement.getBoundingClientRect();
      ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(ndc, camera);
      const hit = ray.intersectObjects(pawns[me], true)[0];
      let pick = -1;
      if (hit) {
        let o: Object3D | null = hit.object;
        while (o && o.userData.i === undefined) o = o.parent;
        if (o && mv.includes(o.userData.i as number)) pick = o.userData.i as number;
      }
      if (pick < 0) {
        const o = ray.ray.origin, d = ray.ray.direction;
        if (Math.abs(d.y) > 1e-6) {
          const p = new Vector3().copy(o).addScaledVector(d, -o.y / d.y);
          let best = 1.3;
          for (const i of mv) {
            const q = pawns[me][i].getWorldPosition(new Vector3());
            const dist = Math.hypot(q.x - p.x, q.z - p.z);
            if (dist < best) (best = dist), (pick = i);
          }
        }
      }
      if (pick >= 0) cb.current.onPick(pick);
    };
    renderer.domElement.addEventListener("pointerdown", onDown);
    renderer.domElement.addEventListener("pointerup", onUp);
    // Test hooks: screen point of a pawn; the progress each pawn is drawn at ("-" while between squares).
    const hooks = el as unknown as { __pawnPoint: (who: number, i: number) => { x: number; y: number }; __drawn: () => string };
    hooks.__pawnPoint = (who, i) => {
      const p = pawns![who][i].getWorldPosition(new Vector3());
      p.y += 0.4;
      p.project(camera);
      const r = renderer.domElement.getBoundingClientRect();
      return { x: r.left + ((p.x + 1) / 2) * r.width, y: r.top + ((1 - p.y) / 2) * r.height };
    };
    hooks.__drawn = () => {
      const w = view.current.walk;
      return (pawns ?? [])
        .map((row, who) =>
          row
            .map((o, i) => {
              const q = o.position;
              const want = ludoXY({ ...w, step: null }, who as 0 | 1, i, 0);
              const off = stackOffsets({ ...w, step: null }).get(`${who}-${i}`) ?? [0, 0];
              const [lx, lz] = toLocal(want.x + off[0], want.y + off[1]);
              return Math.hypot(q.x - lx, q.z - lz) < 0.05 && q.y < 0.01 ? String(w.shown[who][i]) : "-";
            })
            .join(","),
        )
        .join("|");
    };

    const ro = new ResizeObserver(resize);
    ro.observe(el);
    resize();

    const loader = new GLTFLoader();
    loader.setMeshoptDecoder(MeshoptDecoder);
    loader.load(
      LUDO_GLB,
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
        root.add(found.board);
        const made: Group[][] = [[], []];
        glow = [];
        for (const who of [0, 1] as const)
          for (let i = 0; i < 4; i++) {
            const g = new Group();
            const c = found[`p${who}`].clone(true);
            const mats: MeshStandardMaterial[] = [];
            c.traverse((o) => {
              if (!(o as Mesh).isMesh) return;
              const m = ((o as Mesh).material as MeshStandardMaterial).clone();
              m.emissive = new Color(0xffffff);
              m.emissiveIntensity = 0;
              (o as Mesh).material = m;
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
      },
      undefined,
      () => cb.current.onError(),
    );

    return () => {
      disposed = true;
      if (raf) cancelAnimationFrame(raf);
      ro.disconnect();
      renderer.domElement.removeEventListener("pointerdown", onDown);
      renderer.domElement.removeEventListener("pointerup", onUp);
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
  }, [walk, movable]);

  return <div ref={host} className="h-full w-full" data-testid="lu3d-host" />;
}
