# Task 99 / idea 43: renders looping rotating badge coins (headless Blender).
# blender -b -P render_badges.py -- <outdir>   then make_webp.py assembles animated WebP.
import bpy, sys, math, os
out = sys.argv[sys.argv.index("--") + 1]
FRAMES = 24
BADGES = {
    "bronze":   ((0.72, 0.42, 0.20), "B", "coin"),
    "silver":   ((0.82, 0.84, 0.88), "S", "coin"),
    "gold":     ((1.00, 0.76, 0.25), "G", "coin"),
    "diamond":  ((0.55, 0.85, 1.00), "", "gem"),
    "star":     ((1.00, 0.80, 0.20), "", "star"),
    "founding": ((0.35, 0.80, 0.45), "F", "coin"),
}

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = "BLENDER_EEVEE" if "BLENDER_EEVEE" in [e.identifier for e in bpy.types.RenderSettings.bl_rna.properties["engine"].enum_items] else "BLENDER_EEVEE_NEXT"
    sc.render.resolution_x = sc.render.resolution_y = 160
    sc.render.film_transparent = True
    sc.render.image_settings.file_format = "PNG"
    sc.render.image_settings.color_mode = "RGBA"
    w = bpy.data.worlds.new("w"); sc.world = w; w.use_nodes = True
    w.node_tree.nodes["Background"].inputs[0].default_value = (0.6, 0.6, 0.7, 1)
    w.node_tree.nodes["Background"].inputs[1].default_value = 0.25
    cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam")); sc.collection.objects.link(cam)
    cam.location = (0, -5.2, 0); cam.rotation_euler = (math.pi / 2, 0, 0); cam.data.lens = 60; sc.camera = cam
    for loc, e in (((3, -4, 4), 900), ((-4, -3, -1), 300)):
        l = bpy.data.objects.new("l", bpy.data.lights.new("l", "POINT")); l.data.energy = e; l.location = loc
        sc.collection.objects.link(l)
    return sc

def metal(col, rough=0.32):
    m = bpy.data.materials.new("m"); m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*col, 1); b.inputs["Metallic"].default_value = 1.0
    b.inputs["Roughness"].default_value = rough
    return m

for name, (col, letter, shape) in BADGES.items():
    sc = reset()
    root = bpy.data.objects.new("root", None); sc.collection.objects.link(root)
    mat = metal(col)
    if shape == "coin":
        bpy.ops.mesh.primitive_cylinder_add(vertices=64, radius=1.0, depth=0.16, rotation=(math.pi / 2, 0, 0))
        c = bpy.context.object; c.data.materials.append(mat); c.parent = root
        bpy.ops.object.shade_smooth()
        bpy.ops.mesh.primitive_torus_add(major_radius=0.86, minor_radius=0.05, rotation=(math.pi / 2, 0, 0))
        t = bpy.context.object; t.data.materials.append(mat); t.parent = root
        for side in (-1, 1):
            bpy.ops.object.text_add(location=(0, side * 0.09, 0), rotation=(math.pi / 2, 0, 0 if side < 0 else math.pi))
            tx = bpy.context.object; tx.data.body = letter; tx.data.align_x = "CENTER"; tx.data.align_y = "CENTER"
            tx.data.size = 1.0; tx.data.extrude = 0.03; tx.data.materials.append(metal(tuple(v * 0.35 for v in col), 0.45))
            tx.parent = root
    elif shape == "gem":
        bpy.ops.mesh.primitive_cone_add(vertices=8, radius1=1.0, depth=0.9, location=(0, 0, -0.35), rotation=(math.pi, 0, 0))
        a = bpy.context.object
        bpy.ops.mesh.primitive_cone_add(vertices=8, radius1=1.0, radius2=0.6, depth=0.4, location=(0, 0, 0.3))
        b = bpy.context.object
        g = bpy.data.materials.new("g"); g.use_nodes = True
        p = g.node_tree.nodes["Principled BSDF"]; p.inputs["Base Color"].default_value = (*col, 1)
        p.inputs["Roughness"].default_value = 0.05; p.inputs["Metallic"].default_value = 0.6
        for o in (a, b): o.data.materials.append(g); o.parent = root
    else:  # star
        import bmesh
        me = bpy.data.meshes.new("star"); bm = bmesh.new(); pts = []
        for i in range(10):
            r = 1.0 if i % 2 == 0 else 0.45; ang = math.pi / 2 + i * math.pi / 5
            pts.append(bm.verts.new((r * math.cos(ang), 0, r * math.sin(ang))))
        f = bm.faces.new(pts)
        ext = bmesh.ops.extrude_face_region(bm, geom=[f])
        bmesh.ops.translate(bm, vec=(0, 0.25, 0), verts=[v for v in ext["geom"] if isinstance(v, bmesh.types.BMVert)])
        bm.to_mesh(me); bm.free()
        s = bpy.data.objects.new("star", me); sc.collection.objects.link(s); s.location.y = -0.125
        s.data.materials.append(mat); s.parent = root
    sc.frame_start, sc.frame_end = 1, FRAMES
    for f in range(FRAMES):
        root.rotation_euler = (0, 0, 2 * math.pi * f / FRAMES)
        sc.frame_set(f + 1)
        sc.render.filepath = os.path.join(out, name, f"{f:02d}.png")
        bpy.ops.render.render(write_still=True)
print("DONE")
