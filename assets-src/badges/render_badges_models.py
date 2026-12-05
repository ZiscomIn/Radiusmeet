# Task 99b: renders the tier badges from the user's GLB models (assets-src/3d/models2) as turntable frames.
# blender -b -P render_badges_models.py -- <modelsdir> <outdir>   then make_webp.py assembles animated WebP.
import bpy, sys, math, os
from mathutils import Vector
args = sys.argv[sys.argv.index("--") + 1:]
MD, out = args[0], args[1]
FRAMES, RES = 24, 144
TROPHY = "golden_trophy 750coins.glb"
ONLY = args[2].split(",") if len(args) > 2 else None
BADGES = {  # name: (file, tint or None)
    "bronze": (TROPHY, (0.62, 0.30, 0.12)),
    "silver": (TROPHY, (0.80, 0.82, 0.88)),
    "gold": (TROPHY, None),
    "diamond": ("giant_diamond 10,000 coins.glb", None),
    "star": ("royalcrown 1000coins.glb", None),
    "founding": ("Magic Heart.glb", None),
}

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    ids = [e.identifier for e in bpy.types.RenderSettings.bl_rna.properties["engine"].enum_items]
    sc.render.engine = "BLENDER_EEVEE" if "BLENDER_EEVEE" in ids else "BLENDER_EEVEE_NEXT"
    sc.render.resolution_x = sc.render.resolution_y = RES
    sc.render.film_transparent = True
    sc.render.image_settings.file_format = "PNG"
    sc.render.image_settings.color_mode = "RGBA"
    try: sc.view_settings.view_transform = "Standard"
    except Exception: pass
    w = bpy.data.worlds.new("w"); sc.world = w; w.use_nodes = True
    w.node_tree.nodes["Background"].inputs[0].default_value = (1.0, 0.95, 0.88, 1)
    w.node_tree.nodes["Background"].inputs[1].default_value = 0.9
    cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam")); sc.collection.objects.link(cam)
    cam.location = (0, -6.0, 0.9); cam.rotation_euler = (math.radians(82), 0, 0); cam.data.lens = 50; sc.camera = cam
    for loc, e, col in (((3, -4, 4), 1200, (1, 0.95, 0.85)), ((-4, -3, 1), 500, (0.8, 0.88, 1)), ((0, 4, 3), 900, (1, 1, 1))):
        l = bpy.data.objects.new("l", bpy.data.lights.new("l", "POINT")); l.data.energy = e; l.data.color = col; l.location = loc
        sc.collection.objects.link(l)
    return sc

def tint(objs, col):
    for o in objs:
        for slot in getattr(o, "material_slots", []):
            m = slot.material
            if not m or not m.use_nodes: continue
            m = m.copy(); slot.material = m
            for n in m.node_tree.nodes:
                if n.type == "BSDF_PRINCIPLED":
                    bc = n.inputs["Base Color"]
                    for lk in list(bc.links): m.node_tree.links.remove(lk)
                    bc.default_value = (*col, 1)
                    n.inputs["Metallic"].default_value = 1.0
                    n.inputs["Roughness"].default_value = 0.28

for name, (fn, col) in BADGES.items():
    if ONLY and name not in ONLY: continue
    sc = reset()
    bpy.ops.import_scene.gltf(filepath=os.path.join(MD, fn))
    objs = [o for o in sc.objects if o.type == "MESH"]
    bpy.context.view_layer.update()
    if name == "diamond":  # the model's flat ground slab looks broken: keep only the gem
        for o in list(objs):
            bb = [o.matrix_world @ Vector(c) for c in o.bound_box]
            h = max(p.z for p in bb) - min(p.z for p in bb); wd = max(p.x for p in bb) - min(p.x for p in bb)
            if len(objs) > 1 and wd > 0 and h < 0.25 * wd:
                objs.remove(o); bpy.data.objects.remove(o)
        # the slab is joined into the same mesh: cut away everything in the lower part
        import bmesh
        allz = [(o.matrix_world @ v.co).z for o in objs for v in o.data.vertices]
        cut = min(allz) + 0.42 * (max(allz) - min(allz))
        for o in objs:
            bm = bmesh.new(); bm.from_mesh(o.data)
            bmesh.ops.delete(bm, geom=[v for v in bm.verts if (o.matrix_world @ v.co).z < cut], context="VERTS")
            bm.to_mesh(o.data); bm.free(); o.data.update()
        bpy.context.view_layer.update()
    pts = [o.matrix_world @ Vector(c) for o in objs for c in o.bound_box]
    mn = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
    mx = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
    size = max(mx - mn); ctr = (mn + mx) / 2
    root = bpy.data.objects.new("root", None); sc.collection.objects.link(root)
    piv = bpy.data.objects.new("piv", None); sc.collection.objects.link(piv); piv.parent = root
    for o in sc.objects:
        if o.parent is None and o not in (root, piv) and o.type not in ("CAMERA", "LIGHT"):
            o.parent = piv
    s = 2.6 / size; piv.scale = (s, s, s); piv.location = -ctr * s
    if col: tint(objs, col)
    for f in range(FRAMES):
        root.rotation_euler = (0, 0, 2 * math.pi * f / FRAMES)
        sc.frame_set(f + 1)
        sc.render.filepath = os.path.join(out, name, f"{f:02d}.png")
        bpy.ops.render.render(write_still=True)
print("DONE")
