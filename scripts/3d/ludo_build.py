# Task 54b: 3D ludo board, in the style of assets-src/3d/models2/ludo.glb (wood frame, red / green /
# yellow / blue corners, white track, glossy pawns). The Tripo source is ONE fused mesh (board + all 16
# pawns melted together, uneven squares), so the board is rebuilt here on an exact 15x15 grid with the
# track of src/lib/boardgames/ludo-path.ts, and one clean pawn per player is modelled after the source.
#   blender -b --factory-startup --python scripts/3d/ludo_build.py -- <layout.json> <out.glb> <work dir> <preview.png> <topdown.png>
# Units: 1 square = 1, board top at z = 0, board centre at the origin; grid (x right, y down) -> Blender.
# Nodes: board, p0 (red pawn), p1 (yellow pawn), die (1 up, 6 down, 2 +X, 5 -X, 3 +Y, 4 -Y in Blender axes).
import bpy, bmesh, sys, math, json, os
import numpy as np
from mathutils import Vector, Matrix

a = sys.argv[sys.argv.index('--') + 1:]
LAYOUT, OUT, WORK, PREVIEW, TOPDOWN = a[:5]
lay = json.load(open(LAYOUT))
TRACK = lay['track']; SAFE = lay['safe']
TEX = os.path.join(WORK, 'ludo-top.png')
def B(x, y, z=0.0): return Vector((x - 7.5, 7.5 - y, z))

def srgb(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(((x + 0.055) / 1.055) ** 2.4 if x > 0.04045 else x / 12.92 for x in c)
def mat(name, hexcol, rough=0.45, metal=0.0, emit=False):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree
    if emit:
        for n in list(nt.nodes):
            if n.type != 'OUTPUT_MATERIAL': nt.nodes.remove(n)
        e = nt.nodes.new('ShaderNodeEmission'); e.inputs[0].default_value = (*srgb(hexcol), 1)
        nt.links.new(e.outputs[0], nt.nodes['Material Output'].inputs[0]); return m
    b = nt.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*srgb(hexcol), 1)
    b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    return m
def link(o): bpy.context.scene.collection.objects.link(o); return o
def mesh_obj(name, bm, mats):
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    for m in mats: me.materials.append(m)
    return link(bpy.data.objects.new(name, me))
def join(objs, name):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]; bpy.ops.object.join(); objs[0].name = name; return objs[0]
def rect(x0, y0, x1, y1, m, z):
    bm = bmesh.new(); vs = [bm.verts.new(B(x, y, z)) for x, y in ((x0, y1), (x1, y1), (x1, y0), (x0, y0))]
    bm.faces.new(vs); return mesh_obj('r', bm, [m])
def poly(pts, m, z):
    bm = bmesh.new(); vs = [bm.verts.new(B(x, y, z)) for x, y in pts]
    f = bm.faces.new(vs)
    if f.normal.z < 0: f.normal_flip()
    return mesh_obj('p', bm, [m])
def rrect(x0, y0, x1, y1, r, m, z, seg=6):
    pts = []
    for (cx, cy, a0) in ((x1 - r, y0 + r, -90), (x1 - r, y1 - r, 0), (x0 + r, y1 - r, 90), (x0 + r, y0 + r, 180)):
        for k in range(seg + 1):
            t = math.radians(a0 + 90 * k / seg); pts.append((cx + r * math.cos(t), cy + r * math.sin(t)))
    return poly(pts, m, z)
def disc(x, y, r, m, z, seg=28): return poly([(x + r * math.cos(2 * math.pi * k / seg), y + r * math.sin(2 * math.pi * k / seg)) for k in range(seg)], m, z)

# ---------------------------------------------------------------- 1. top texture (flat render)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
RED, GRN, YEL, BLU = '#e53935', '#2e9e3e', '#f9c818', '#1e74d8'
M = {k: mat(k, v, emit=True) for k, v in dict(grout='#c9ccd2', white='#fbfbf8', red=RED, grn=GRN, yel=YEL, blu=BLU,
     redl='#fbe3e2', grnl='#e3f3e5', yell='#fdf5d6', blul='#e1ecfa', star='#9aa0a8').items()}
rect(0, 0, 15, 15, M['grout'], 0)
g = 0.045  # half grout
for r in range(15):
    for c in range(15):
        if (r < 6 or r > 8) and (c < 6 or c > 8): continue
        if 6 <= r <= 8 and 6 <= c <= 8: continue
        col = 'white'
        if r == 7 and 1 <= c <= 5: col = 'red'
        if r == 7 and 9 <= c <= 13: col = 'yel'
        if c == 7 and 1 <= r <= 5: col = 'grn'
        if c == 7 and 9 <= r <= 13: col = 'blu'
        rect(c + g, r + g, c + 1 - g, r + 1 - g, M[col], 0.001)
for i, colk in ((0, 'red'), (13, 'grn'), (26, 'yel'), (39, 'blu')):
    rr, cc = TRACK[i]; rect(cc + g, rr + g, cc + 1 - g, rr + 1 - g, M[colk], 0.002)
for i in SAFE:
    if i in (0, 13, 26, 39): continue
    rr, cc = TRACK[i]; x, y = cc + 0.5, rr + 0.5
    poly([(x + (0.36 if k % 2 == 0 else 0.15) * math.sin(math.pi * k / 5), y - (0.36 if k % 2 == 0 else 0.15) * math.cos(math.pi * k / 5)) for k in range(10)], M['star'], 0.003)
# arrows into each colour's home column
for (x, y, ang, colk) in ((0.5, 7.5, 0, 'red'), (7.5, 0.5, 90, 'grn'), (14.5, 7.5, 180, 'yel'), (7.5, 14.5, 270, 'blu')):
    t = math.radians(ang); ca, sa = math.cos(t), math.sin(t)
    shape = [(-0.32, -0.07), (0.05, -0.07), (0.05, -0.2), (0.34, 0), (0.05, 0.2), (0.05, 0.07), (-0.32, 0.07)]
    poly([(x + px * ca - py * sa, y + px * sa + py * ca) for px, py in shape], M[colk], 0.003)
# corners: colour square, light inner tray, 4 round spots
for (x0, y0, ck, lk) in ((0, 0, 'red', 'redl'), (9, 0, 'grn', 'grnl'), (9, 9, 'yel', 'yell'), (0, 9, 'blu', 'blul')):
    rect(x0 + g, y0 + g, x0 + 6 - g, y0 + 6 - g, M[ck], 0.001)
    rrect(x0 + 0.85, y0 + 0.85, x0 + 5.15, y0 + 5.15, 0.35, M[lk], 0.002)
    for dx, dy in ((-0.9, -0.9), (0.9, -0.9), (-0.9, 0.9), (0.9, 0.9)):
        disc(x0 + 3 + dx, y0 + 3 + dy, 0.5, M[ck], 0.003); disc(x0 + 3 + dx, y0 + 3 + dy, 0.4, M[lk], 0.004)
# centre: four triangles
C = (7.5, 7.5)
for pts, ck in ((((6, 6), (6, 9)), 'red'), (((6, 6), (9, 6)), 'grn'), (((9, 6), (9, 9)), 'yel'), (((6, 9), (9, 9)), 'blu')):
    poly([pts[0], pts[1], C], M[ck], 0.001)
cam = link(bpy.data.objects.new('c', bpy.data.cameras.new('c'))); sc.camera = cam
cam.data.type = 'ORTHO'; cam.data.ortho_scale = 15.0; cam.location = (0, 0, 5)
sc.render.engine = 'BLENDER_EEVEE'; sc.render.resolution_x = sc.render.resolution_y = 1024
sc.view_settings.view_transform = 'Standard'; sc.render.filepath = TEX
bpy.ops.render.render(write_still=True)
print('TEX', TEX)

# ---------------------------------------------------------------- 2. model
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
def wood_img(name, base, path):
    N = 256; yy, xx = np.mgrid[0:N, 0:N].astype(np.float32)
    rng = np.random.default_rng(7)
    gg = np.sin(yy / 3.1 + 2.2 * np.sin(xx / 41.0) + rng.normal(0, 0.15, (N, N))) * 0.5 + 0.5
    gg = 0.82 + 0.18 * gg ** 3
    c = np.array(srgb(base), np.float32)
    px = np.ones((N, N, 4), np.float32); px[..., :3] = c * gg[..., None]
    img = bpy.data.images.new(name, N, N); img.pixels[:] = px.ravel(); img.filepath_raw = path; img.file_format = 'PNG'; img.save()
    return bpy.data.images.load(path)
def tex_mat(name, img, rough):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree
    t = nt.nodes.new('ShaderNodeTexImage'); t.image = img; b = nt.nodes['Principled BSDF']
    nt.links.new(t.outputs[0], b.inputs['Base Color']); b.inputs['Roughness'].default_value = rough; return m
WOOD = tex_mat('wood', wood_img('wood', '#a0592a', os.path.join(WORK, 'ludo-wood.png')), 0.45)
TOP = tex_mat('board_top', bpy.data.images.load(TEX), 0.3)

H = 7.5; R = 0.6  # half board, rim width
bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1.0)
for v in bm.verts: v.co = Vector((v.co.x * (2 * H + 2 * R), v.co.y * (2 * H + 2 * R), v.co.z * 0.34 - 0.19))
fr = mesh_obj('frame', bm, [WOOD]); parts = []
for (cx, cy, sx, sy) in ((0, -H - R / 2, 2 * H + 2 * R, R), (0, H + R / 2, 2 * H + 2 * R, R), (-H - R / 2, 0, R, 2 * H), (H + R / 2, 0, R, 2 * H)):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts: v.co = Vector((v.co.x * sx + cx, v.co.y * sy + cy, v.co.z * 0.22 + 0.01))
    parts.append(mesh_obj('rim', bm, [WOOD]))
fr = join([fr] + parts, 'frame')
bev = fr.modifiers.new('b', 'BEVEL'); bev.width = 0.07; bev.segments = 3
bpy.context.view_layer.objects.active = fr; bpy.ops.object.modifier_apply(modifier='b')
bpy.ops.object.select_all(action='DESELECT'); fr.select_set(True)
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.cube_project(cube_size=4.0); bpy.ops.object.mode_set(mode='OBJECT')
bm = bmesh.new(); vs = [bm.verts.new((x, y, 0.0)) for x, y in ((-H, -H), (H, -H), (H, H), (-H, H))]
f = bm.faces.new(vs); uv = bm.loops.layers.uv.new('UVMap')
for l in f.loops: l[uv].uv = ((l.vert.co.x + H) / (2 * H), (l.vert.co.y + H) / (2 * H))
top = mesh_obj('top', bm, [TOP])
# raised tray rims around the four yards (like the source)
TRAYC = [('#c62828'), ('#1f7a2c'), ('#d4a40c'), ('#1659a8')]
for (x0, y0), hc in zip(((0, 0), (9, 0), (9, 9), (0, 9)), TRAYC):
    bm = bmesh.new()
    for (cx, cy, sx, sy) in ((3, 0.85, 4.3, 0.12), (3, 5.15, 4.3, 0.12), (0.85, 3, 0.12, 4.3), (5.15, 3, 0.12, 4.3)):
        r_ = bmesh.ops.create_cube(bm, size=1.0)
        for v in r_['verts']: v.co = Vector((v.co.x * sx, v.co.y * sy, v.co.z * 0.08)) + B(x0 + cx, y0 + cy, 0.04)
    parts2 = mesh_obj('tray', bm, [mat('tray', hc, 0.3)])
    fr = join([fr, parts2], 'frame')
board = join([fr, top], 'board')

def pawn(name, hexcol):
    # glossy pawn after the source: wide base, waist, collar, round head (height ~0.78, base radius 0.33)
    prof = [(0.33, 0.0), (0.34, 0.04), (0.32, 0.09), (0.25, 0.13), (0.19, 0.2), (0.15, 0.32), (0.13, 0.42),
            (0.2, 0.46), (0.2, 0.5), (0.12, 0.53)]
    bm = bmesh.new(); seg = 28
    rings = [[bm.verts.new((r * math.cos(2 * math.pi * k / seg), r * math.sin(2 * math.pi * k / seg), z)) for k in range(seg)] for r, z in prof]
    c0 = bm.verts.new((0, 0, 0))
    for k in range(seg): bm.faces.new((c0, rings[0][(k + 1) % seg], rings[0][k]))
    for i in range(len(rings) - 1):
        for k in range(seg): bm.faces.new((rings[i][k], rings[i][(k + 1) % seg], rings[i + 1][(k + 1) % seg], rings[i + 1][k]))
    bm.faces.new(rings[-1][::-1])
    s = bmesh.ops.create_uvsphere(bm, u_segments=24, v_segments=14, radius=0.17)
    for v in s['verts']: v.co.z += 0.64
    for f_ in bm.faces: f_.smooth = True
    return mesh_obj(name, bm, [mat(name, hexcol, 0.15)])
p0 = pawn('p0', '#e0281f'); p1 = pawn('p1', '#f2c010')

bm = bmesh.new(); bmesh.ops.create_cube(bm, size=0.6)
die = mesh_obj('die', bm, [mat('die', '#fbfbf7', 0.25), mat('pip', '#141414', 0.4)])
bv = die.modifiers.new('b', 'BEVEL'); bv.width = 0.09; bv.segments = 4
bpy.context.view_layer.objects.active = die; bpy.ops.object.modifier_apply(modifier='b')
for p_ in die.data.polygons: p_.use_smooth = True
PIPS = {1: [(0, 0)], 2: [(-1, -1), (1, 1)], 3: [(-1, -1), (0, 0), (1, 1)], 4: [(-1, -1), (-1, 1), (1, -1), (1, 1)],
        5: [(-1, -1), (-1, 1), (0, 0), (1, -1), (1, 1)], 6: [(-1, -1), (-1, 0), (-1, 1), (1, -1), (1, 0), (1, 1)]}
FACE = {1: (Vector((0, 0, 1)), Vector((1, 0, 0))), 6: (Vector((0, 0, -1)), Vector((1, 0, 0))), 2: (Vector((1, 0, 0)), Vector((0, 1, 0))),
        5: (Vector((-1, 0, 0)), Vector((0, 1, 0))), 3: (Vector((0, 1, 0)), Vector((1, 0, 0))), 4: (Vector((0, -1, 0)), Vector((1, 0, 0)))}
bm = bmesh.new(); bm.from_mesh(die.data)
for kk, cells in PIPS.items():
    nrm, u = FACE[kk]; w = nrm.cross(u)
    for (i, j) in cells:
        s = bmesh.ops.create_uvsphere(bm, u_segments=10, v_segments=6, radius=0.062)
        c = nrm * 0.285 + u * (i * 0.15) + w * (j * 0.15)
        for v in s['verts']:
            loc = v.co; v.co = c + u * loc.x + w * loc.y + nrm * loc.z * 0.35
        for f_ in {f_ for v in s['verts'] for f_ in v.link_faces}: f_.material_index = 1; f_.smooth = True
bm.to_mesh(die.data); bm.free()

bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', use_selection=False, export_yup=True)
print('EXPORTED', OUT)

# ---------------------------------------------------------------- 3. preview renders (start position + a few pieces out)
def place(o, x, y):
    c = o.copy(); link(c); c.location = B(x, y); c.scale = (1.25, 1.25, 1.25); return c
for k, (dx, dy) in enumerate(((-0.9, -0.9), (0.9, -0.9), (-0.9, 0.9), (0.9, 0.9))):
    if k < 3: place(p0, 3 + dx, 3 + dy)
    if k < 3: place(p1, 12 + dx, 12 + dy)
r_, c_ = TRACK[4]; place(p0, c_ + 0.5, r_ + 0.5)
r_, c_ = TRACK[30]; place(p1, c_ + 0.5, r_ + 0.5)
for o in (p0, p1): o.hide_render = True
die.location = (0, 0, 0.36); die.rotation_euler = (0.0, 0.0, 0.5); die.scale = (1.4, 1.4, 1.4)
sc.render.engine = 'BLENDER_EEVEE'; sc.render.resolution_x = 1200; sc.render.resolution_y = 1000
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
w.node_tree.nodes['Background'].inputs[0].default_value = (0.32, 0.33, 0.36, 1); w.node_tree.nodes['Background'].inputs[1].default_value = 1.0
sun = link(bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN'))); sun.data.energy = 3.5; sun.rotation_euler = (0.6, 0.3, 0.4)
sc.view_settings.view_transform = 'AgX'
cam = link(bpy.data.objects.new('c', bpy.data.cameras.new('c'))); sc.camera = cam
cam.location = (0, -21, 19.5); cam.rotation_euler = (math.radians(46), 0, 0); cam.data.lens = 40
sc.render.filepath = PREVIEW; bpy.ops.render.render(write_still=True)
cam.data.type = 'ORTHO'; cam.data.ortho_scale = 17.6; cam.location = (0, 0, 20); cam.rotation_euler = (0, 0, 0)
sc.render.resolution_x = sc.render.resolution_y = 1100
sc.render.filepath = TOPDOWN; bpy.ops.render.render(write_still=True)
print('DONE')
