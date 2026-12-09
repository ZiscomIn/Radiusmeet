# Task 54b: 3D snakes and ladders board, in the style of assets-src/3d/models2/snakes and ladders.glb.
# The Tripo source is a tilted, rectangular, fragmented mesh with garbled numbers and its own snake /
# ladder layout, so the board is built here: 10x10 equal squares numbered 1-100, and the snakes and
# ladders of src/lib/boardgames/snakes.ts (passed in as JSON) with the same curve as snakes-path.ts.
#   blender -b --factory-startup --python scripts/3d/snakes_build.py -- <layout.json> <out.glb> <work dir> <preview.png> <topdown.png>
# Units: 1 square = 1, board top at z = 0, centre of the grid at the origin.
# Nodes: board (frame + numbered top + ladders + snakes), p0, p1 (player pawns), die (1 up, 6 down,
# 2 +X, 5 -X, 3 +Y, 4 -Y in Blender axes).
import bpy, bmesh, sys, math, json, os
import numpy as np
from mathutils import Vector, Matrix

a = sys.argv[sys.argv.index('--') + 1:]
LAYOUT, OUT, WORK, PREVIEW, TOPDOWN = a[:5]
lay = json.load(open(LAYOUT))
LADDERS = {int(k): v for k, v in lay['ladders'].items()}
SNAKES = {int(k): v for k, v in lay['snakes'].items()}
TEX = os.path.join(WORK, 'snakes-top.png')

def cell(n):
    if n <= 0: return (0.5, 10.5)
    i = n - 1; row = i // 10; col = i % 10 if row % 2 == 0 else 9 - i % 10
    return (col + 0.5, 9 - row + 0.5)
def snake_pt(h, t_, t):  # same as snakePoint() in snakes-path.ts (grid units)
    hx, hy = cell(h); tx, ty = cell(t_); dx, dy = tx - hx, ty - hy
    L = math.hypot(dx, dy) or 1; waves = max(1, round(L / 2.2)); amp = min(0.42, 0.14 + 0.05 * L)
    w = amp * math.sin(math.pi * waves * t)
    return (hx + dx * t - dy / L * w, hy + dy * t + dx / L * w)
def B(p, z=0.0): return Vector((p[0] - 5, 5 - p[1], z))  # grid -> Blender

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
def smooth(o):
    for p in o.data.polygons: p.use_smooth = True

# ---------------------------------------------------------------- 1. numbered top texture (flat render)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
COLS = ['#e53935', '#fbf3e0', '#3fae49', '#1e88e5', '#fdd835']  # red, cream, green, blue, yellow (source art)
grout = mat('grout', '#5b3a1e', emit=True)
bm = bmesh.new(); bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=5.0); o = mesh_obj('grout', bm, [grout])
tile_m = [mat('t%d' % i, c, emit=True) for i, c in enumerate(COLS)]
ink = mat('ink', '#1d1d1f', emit=True); white = mat('white', '#ffffff', emit=True)
for n in range(1, 101):
    i = n - 1; row = i // 10; col = i % 10 if row % 2 == 0 else 9 - i % 10
    ci = 0 if n == 100 else (row * 2 + col) % 5  # no two neighbours share a colour
    x, y = cell(n)
    bm = bmesh.new(); bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=0.47, matrix=Matrix.Translation(B((x, y), 0.001)))
    mesh_obj('tile', bm, [tile_m[ci]])
    cu = bpy.data.curves.new('n', 'FONT'); cu.body = str(n); cu.size = 0.42 if n < 100 else 0.36
    cu.align_x = 'CENTER'; cu.align_y = 'CENTER'
    to = link(bpy.data.objects.new('num', cu)); to.location = B((x, y + 0.02), 0.002)
    to.data.materials.append(white if ci in (0, 3) else ink)
cam = link(bpy.data.objects.new('c', bpy.data.cameras.new('c'))); sc.camera = cam
cam.data.type = 'ORTHO'; cam.data.ortho_scale = 10.0; cam.location = (0, 0, 5)
sc.render.engine = 'BLENDER_EEVEE'; sc.render.resolution_x = sc.render.resolution_y = 1024
sc.view_settings.view_transform = 'Standard'; sc.render.filepath = TEX
bpy.ops.render.render(write_still=True)
print('TEX', TEX)

# ---------------------------------------------------------------- 2. model
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene

# small wood-grain texture (numpy) for the frame and ladders
def wood_img(name, base, path):
    N = 256; yy, xx = np.mgrid[0:N, 0:N].astype(np.float32)
    rng = np.random.default_rng(7)
    g = np.sin(yy / 3.1 + 2.2 * np.sin(xx / 41.0) + rng.normal(0, 0.15, (N, N))) * 0.5 + 0.5
    g = 0.82 + 0.18 * g ** 3
    c = np.array(srgb(base), np.float32)
    px = np.ones((N, N, 4), np.float32); px[..., :3] = c * g[..., None]
    img = bpy.data.images.new(name, N, N); img.pixels[:] = px.ravel(); img.filepath_raw = path; img.file_format = 'PNG'; img.save()
    return bpy.data.images.load(path)
def tex_mat(name, img, rough):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree
    t = nt.nodes.new('ShaderNodeTexImage'); t.image = img; b = nt.nodes['Principled BSDF']
    nt.links.new(t.outputs[0], b.inputs['Base Color']); b.inputs['Roughness'].default_value = rough; return m
WOOD = tex_mat('wood', wood_img('wood', '#9a5a2c', os.path.join(WORK, 'snakes-wood.png')), 0.5)
TOP = tex_mat('board_top', bpy.data.images.load(TEX), 0.4)
LAD = mat('ladder', '#d39a55', 0.55)

parts = []
# frame: a slab under the grid + a raised rim with rounded edges
bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1.0)
for v in bm.verts: v.co = Vector((v.co.x * 11.0, v.co.y * 11.0, v.co.z * 0.3 - 0.16))
fr = mesh_obj('frame', bm, [WOOD])
for (cx, cy, sx, sy) in ((0, -5.27, 11.0, 0.54), (0, 5.27, 11.0, 0.54), (-5.27, 0, 0.54, 11.0), (5.27, 0, 0.54, 11.0)):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts: v.co = Vector((v.co.x * sx + cx, v.co.y * sy + cy, v.co.z * 0.2 + 0.0))
    parts.append(mesh_obj('rim', bm, [WOOD]))
fr = join([fr] + parts, 'frame'); parts = []
bev = fr.modifiers.new('b', 'BEVEL'); bev.width = 0.06; bev.segments = 2
bpy.context.view_layer.objects.active = fr; bpy.ops.object.modifier_apply(modifier='b')
bpy.ops.object.select_all(action='DESELECT'); fr.select_set(True)
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.cube_project(cube_size=3.0); bpy.ops.object.mode_set(mode='OBJECT')
# top plane: exactly the 10x10 grid, texture 0..1
bm = bmesh.new(); vs = [bm.verts.new((x, y, 0.0)) for x, y in ((-5, -5), (5, -5), (5, 5), (-5, 5))]
f = bm.faces.new(vs); uv = bm.loops.layers.uv.new('UVMap')
for l in f.loops: l[uv].uv = ((l.vert.co.x + 5) / 10, (l.vert.co.y + 5) / 10)
top = mesh_obj('top', bm, [TOP])

def tube(bm, pts, radii, sides=8, matidx=None):
    """Tube along pts (Vectors) with per-point radius; optional per-ring material index list."""
    rings = []
    for i, p in enumerate(pts):
        d = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
        u = d.cross(Vector((0, 0, 1)));
        if u.length < 1e-4: u = Vector((1, 0, 0))
        u.normalize(); w = u.cross(d).normalized()
        rings.append([bm.verts.new(p + (u * math.cos(2 * math.pi * k / sides) + w * math.sin(2 * math.pi * k / sides)) * radii[i]) for k in range(sides)])
    for i in range(len(rings) - 1):
        for k in range(sides):
            f = bm.faces.new((rings[i][k], rings[i][(k + 1) % sides], rings[i + 1][(k + 1) % sides], rings[i + 1][k]))
            f.smooth = True
            if matidx: f.material_index = matidx[i]
    for r in (rings[0], rings[-1][::-1]):
        f = bm.faces.new(r); f.smooth = True
        if matidx: f.material_index = matidx[0]

# ladders: two rails + rungs, slightly above the board
for a_, b_ in LADDERS.items():
    A = B(cell(a_), 0.075); Bv = B(cell(b_), 0.075); d = Bv - A; L = d.length; dn = d.normalized()
    n = Vector((-dn.y, dn.x, 0)) * 0.21
    A0 = A - dn * 0.12; B0 = Bv + dn * 0.12  # rails a bit past both square centres
    bm = bmesh.new()
    for s in (1, -1):
        tube(bm, [A0 + n * s, B0 + n * s], [0.055, 0.055], sides=6)
    k = 0; t = 0.2
    while t < L + 0.45:
        p = A0 + dn * t; tube(bm, [p - n * 1.05, p + n * 1.05], [0.035, 0.035], sides=5); t += 0.42
    parts.append(mesh_obj('ladder', bm, [LAD]))

# snakes: tapered wavy tube head -> tail, banded, with a head and eyes
SCOL = [('#43a047', '#c0ca33'), ('#8e24aa', '#ce93d8'), ('#fb8c00', '#fdd835'), ('#1e88e5', '#4fc3f7'), ('#e53935', '#ffb300'),
        ('#00acc1', '#80deea'), ('#d81b60', '#f48fb1'), ('#7cb342', '#33691e'), ('#5e35b1', '#b39ddb'), ('#f4511e', '#ffcc80')]
EYE = mat('eye', '#ffffff', 0.3); PUP = mat('pupil', '#111111', 0.3); TONG = mat('tongue', '#d50000', 0.5)
for si, (h, t_) in enumerate(sorted(SNAKES.items())):
    c1, c2 = SCOL[si % len(SCOL)]
    M1 = mat('snake%d' % si, c1, 0.35); M2 = mat('snakeb%d' % si, c2, 0.35)
    N = 64; pts = []; rad = []; mi = []
    for i in range(N + 1):
        t = i / N; r = 0.05 + 0.11 * (1 - t) ** 0.7
        pts.append(B(snake_pt(h, t_, t), r + 0.01)); rad.append(r); mi.append(1 if (i // 4) % 2 else 0)
    bm = bmesh.new(); tube(bm, pts, rad, sides=10, matidx=mi)
    # head: a flattened sphere at the head square, pointing away from the body
    hd = (pts[0] - pts[3]); hd.z = 0; hd.normalize(); side = Vector((-hd.y, hd.x, 0))
    hc = pts[0] + hd * 0.12; hc.z = 0.15
    r = bmesh.ops.create_uvsphere(bm, u_segments=14, v_segments=8, radius=1.0)
    rot = Matrix((side, hd, (0, 0, 1))).transposed()
    for v in r['verts']:
        v.co = rot @ Vector((v.co.x * 0.2, v.co.y * 0.27, v.co.z * 0.13)) + hc
    for f in {f for v in r['verts'] for f in v.link_faces}: f.smooth = True; f.material_index = 0
    for s in (1, -1):
        for (rr, off, mid) in ((0.07, 0.0, 2), (0.038, 0.03, 3)):
            e = bmesh.ops.create_uvsphere(bm, u_segments=10, v_segments=6, radius=rr)
            ec = hc + side * 0.11 * s + hd * (0.08 + off) + Vector((0, 0, 0.09 + off * 0.6))
            for v in e['verts']: v.co += ec
            for f in {f for v in e['verts'] for f in v.link_faces}: f.smooth = True; f.material_index = mid
    # tongue
    tp = hc + hd * 0.27; tq = tp + hd * 0.14
    tube(bm, [Vector((tp.x, tp.y, 0.12)), Vector((tq.x, tq.y, 0.12))], [0.018, 0.012], sides=4, matidx=[4, 4])
    parts.append(mesh_obj('snake', bm, [M1, M2, EYE, PUP, TONG]))

board = join([fr, top] + parts, 'board')

# pawns (lathe) + die
def pawn(name, hexcol):
    prof = [(0.0, 0.0), (0.30, 0.0), (0.31, 0.04), (0.29, 0.08), (0.22, 0.11), (0.17, 0.2), (0.13, 0.36), (0.12, 0.42),
            (0.19, 0.45), (0.19, 0.48), (0.11, 0.5)]
    bm = bmesh.new(); seg = 28
    rings = [[bm.verts.new((r * math.cos(2 * math.pi * k / seg), r * math.sin(2 * math.pi * k / seg), z)) for k in range(seg)] for r, z in prof[1:]]
    c0 = bm.verts.new((0, 0, 0))
    for k in range(seg): bm.faces.new((c0, rings[0][(k + 1) % seg], rings[0][k]))
    for i in range(len(rings) - 1):
        for k in range(seg): bm.faces.new((rings[i][k], rings[i][(k + 1) % seg], rings[i + 1][(k + 1) % seg], rings[i + 1][k]))
    bm.faces.new(rings[-1][::-1])
    s = bmesh.ops.create_uvsphere(bm, u_segments=24, v_segments=14, radius=0.16)
    for v in s['verts']: v.co.z += 0.62
    for f in bm.faces: f.smooth = True
    return mesh_obj(name, bm, [mat(name, hexcol, 0.22)])
p0 = pawn('p0', '#e2482f'); p1 = pawn('p1', '#c8701a')

bm = bmesh.new(); bmesh.ops.create_cube(bm, size=0.6)
die = mesh_obj('die', bm, [mat('die', '#fbfbf7', 0.25), mat('pip', '#141414', 0.4)])
bv = die.modifiers.new('b', 'BEVEL'); bv.width = 0.09; bv.segments = 4
bpy.context.view_layer.objects.active = die; bpy.ops.object.modifier_apply(modifier='b'); smooth(die)
PIPS = {1: [(0, 0)], 2: [(-1, -1), (1, 1)], 3: [(-1, -1), (0, 0), (1, 1)], 4: [(-1, -1), (-1, 1), (1, -1), (1, 1)],
        5: [(-1, -1), (-1, 1), (0, 0), (1, -1), (1, 1)], 6: [(-1, -1), (-1, 0), (-1, 1), (1, -1), (1, 0), (1, 1)]}
FACE = {1: (Vector((0, 0, 1)), Vector((1, 0, 0))), 6: (Vector((0, 0, -1)), Vector((1, 0, 0))), 2: (Vector((1, 0, 0)), Vector((0, 1, 0))),
        5: (Vector((-1, 0, 0)), Vector((0, 1, 0))), 3: (Vector((0, 1, 0)), Vector((1, 0, 0))), 4: (Vector((0, -1, 0)), Vector((1, 0, 0)))}
bm = bmesh.new(); bm.from_mesh(die.data)
for k, cells in PIPS.items():
    nrm, u = FACE[k]; w = nrm.cross(u)
    for (i, j) in cells:
        s = bmesh.ops.create_uvsphere(bm, u_segments=10, v_segments=6, radius=0.062)
        c = nrm * 0.285 + u * (i * 0.15) + w * (j * 0.15)
        for v in s['verts']:
            loc = v.co; v.co = c + u * loc.dot(Vector((1, 0, 0))) * 1 + w * loc.dot(Vector((0, 1, 0))) + nrm * loc.z * 0.35
        for f in {f for v in s['verts'] for f in v.link_faces}: f.material_index = 1; f.smooth = True
bm.to_mesh(die.data); bm.free()

bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', use_selection=False, export_yup=True)
print('EXPORTED', OUT)

# ---------------------------------------------------------------- 3. preview renders
def place(o, n, dx=0.0):
    c = o.copy(); link(c); x, y = cell(n); c.location = B((x + dx, y)); return c
place(p0, 36, -0.18); place(p1, 36, 0.18)
for o in (p0, p1): o.hide_render = True
die.location = (6.4, -4.2, 0.3); die.rotation_euler = (0.2, 0.15, 0.5)
sc.render.engine = 'BLENDER_EEVEE'; sc.render.resolution_x = 1200; sc.render.resolution_y = 1000
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
w.node_tree.nodes['Background'].inputs[0].default_value = (0.32, 0.33, 0.36, 1); w.node_tree.nodes['Background'].inputs[1].default_value = 1.0
sun = link(bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN'))); sun.data.energy = 3.5; sun.rotation_euler = (0.6, 0.3, 0.4)
sc.view_settings.view_transform = 'AgX'
cam = link(bpy.data.objects.new('c', bpy.data.cameras.new('c'))); sc.camera = cam
cam.location = (0, -15.5, 14.5); cam.rotation_euler = (math.radians(46), 0, 0); cam.data.lens = 40
sc.render.filepath = PREVIEW; bpy.ops.render.render(write_still=True)
cam.data.type = 'ORTHO'; cam.data.ortho_scale = 12.6; cam.location = (0, 0, 20); cam.rotation_euler = (0, 0, 0)
sc.render.resolution_x = sc.render.resolution_y = 1100
sc.render.filepath = TOPDOWN; bpy.ops.render.render(write_still=True)
print('DONE')
