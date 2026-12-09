# Task 54b: splits assets-src/3d/models2/chess_game.glb (one fused Tripo mesh) into
# a board + 12 pieces (one per type and colour) in ONE glb, units: 1 square = 1.
#   blender -b --factory-startup --python scripts/3d/chess_build.py -- <src.glb> <albedo.png> <out.glb> <preview.png>
# albedo.png = flat top render from chess_albedo.py (1000 px, 1 px = 1 mm). Its clean squares
# (ranks 5-6) and frame wood are re-tiled into a crisp 8x8 top texture (the original squares
# were uneven and the labels garbled). Node names: board, wP wN wB wR wQ wK bP bN bB bR bQ bK.
import bpy, bmesh, sys, math
import numpy as np
from mathutils import Vector

a = sys.argv[sys.argv.index('--') + 1:]
SRC, ALB, OUT, PREVIEW = a[:4]
AREA_HALF, CX, CY = 0.430, 0.001, 0.004  # playing area (measured on the albedo render)
CELL = 2 * AREA_HALF / 8
ZTOP = 0.058  # new board top
ZB = ZTOP + 0.014  # pieces are cut here; a turned plinth replaces the fused base
PICK = {'wP': 'e2', 'wN': 'b1', 'wB': 'c1', 'wR': 'a1', 'wQ': 'd1', 'wK': 'e1',
        'bP': 'e7', 'bN': 'b8', 'bB': 'c8', 'bR': 'a8', 'bQ': 'd8', 'bK': 'e8'}

def cell_center(name):
    f = ord(name[0]) - 97; r = int(name[1])
    return CX - AREA_HALF + (f + 0.5) * CELL, CY - AREA_HALF + (r - 0.5) * CELL

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=SRC)
src = [o for o in bpy.context.scene.objects if o.type == 'MESH'][0]
bpy.context.view_layer.objects.active = src
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
mat = src.data.materials[0]

def copy_obj(name):
    o = src.copy(); o.data = src.data.copy(); o.name = name
    bpy.context.scene.collection.objects.link(o); return o

def edit(o, fn):
    bm = bmesh.new(); bm.from_mesh(o.data); fn(bm); bm.to_mesh(o.data); bm.free(); o.data.update()

# ---- pieces
pieces = []
BASE = {}
for k, col, rough in (('w', (0.62, 0.47, 0.27, 1), 0.55), ('b', (0.012, 0.012, 0.014, 1), 0.5)):
    bmat = bpy.data.materials.new('plinth_' + k); bmat.use_nodes = True
    pb = bmat.node_tree.nodes['Principled BSDF']; pb.inputs['Base Color'].default_value = col; pb.inputs['Roughness'].default_value = rough
    BASE[k] = bmat
for name, sq in PICK.items():
    o = copy_obj(name); o.data.materials.append(BASE[name[0]]); cx, cy = cell_center(sq); m = CELL * 0.5
    def cut(bm, cx=cx, cy=cy, m=m):
        bm.faces.ensure_lookup_table()
        geom = bm.verts[:] + bm.edges[:] + bm.faces[:]
        r = bmesh.ops.bisect_plane(bm, geom=geom, plane_co=(0, 0, ZB), plane_no=(0, 0, 1), clear_inner=True)
        cutedges = [e for e in r['geom_cut'] if isinstance(e, bmesh.types.BMEdge)]
        bm.faces.ensure_lookup_table()
        bad = [f for f in bm.faces if abs(f.calc_center_median().x - cx) > m or abs(f.calc_center_median().y - cy) > m]
        bmesh.ops.delete(bm, geom=bad, context='FACES')
        bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
        # keep only big islands (drops slivers of the neighbouring pieces)
        seen = set(); islands = []
        for f0 in bm.faces:
            if f0.index in seen: continue
            stack = [f0]; isl = []; seen.add(f0.index)
            while stack:
                f1 = stack.pop(); isl.append(f1)
                for e in f1.edges:
                    for f2 in e.link_faces:
                        if f2.index not in seen: seen.add(f2.index); stack.append(f2)
            islands.append(isl)
        big = max(len(i) for i in islands)
        for isl in islands:
            zs = [f.calc_center_median().z for f in isl]
            if len(isl) < big * 0.04 or (len(isl) < big * 0.3 and min(zs) < ZTOP + 0.004 and max(zs) < ZTOP + 0.03):
                bmesh.ops.delete(bm, geom=isl, context='FACES')
        bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
        # cap the cut base
        # the Tripo bases are fused into the board: cut them off and turn a clean round plinth
        low = [v.co for v in bm.verts if v.co.z < ZB + 0.002] or [v.co for v in bm.verts]
        bx = (min(c.x for c in low) + max(c.x for c in low)) / 2; by = (min(c.y for c in low) + max(c.y for c in low)) / 2
        rad = max(math.hypot(c.x - bx, c.y - by) for c in low)
        nf = set(bm.faces)
        for (z0_, z1_, r0, r1) in ((ZTOP, ZTOP + 0.005, rad * 1.1, rad * 1.1), (ZTOP + 0.005, ZTOP + 0.008, rad * 1.1, rad * 1.02), (ZTOP + 0.008, ZB + 0.001, rad * 1.02, rad * 0.98)):
            c = bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=40, radius1=r0, radius2=r1, depth=z1_ - z0_,
                                      matrix=__import__('mathutils').Matrix.Translation((bx, by, (z0_ + z1_) / 2)))
        for f in bm.faces:
            if f not in nf: f.material_index = 1; f.smooth = True
        z0 = ZTOP
        for v in bm.verts:
            v.co = Vector(((v.co.x - bx) / CELL, (v.co.y - by) / CELL, (v.co.z - z0) / CELL))
    edit(o, cut); pieces.append(o)
    print('PIECE', name, len(o.data.vertices), [round(d, 2) for d in o.dimensions])

# 54b-fix: the white Tripo pieces are lumpy and blotchy. The black set is clean, so each white piece
# is the black piece's mesh (turned 180 degrees to face the other way) in one smooth ivory material
# that also covers the plinth (same shade body + base).
IVORY = bpy.data.materials.new('ivory'); IVORY.use_nodes = True
ib = IVORY.node_tree.nodes['Principled BSDF']; ib.inputs['Base Color'].default_value = (0.80, 0.64, 0.42, 1); ib.inputs['Roughness'].default_value = 0.42
byname = {o.name: o for o in pieces}
for k in list(byname):
    if k[0] != 'w': continue
    old = byname[k]; nm = old.name; old.name = nm + '_old'
    me = byname['b' + k[1]].data.copy(); me.materials.clear(); me.materials.append(IVORY)
    # vc19: smooth shading with sharp edges over 35 degrees: plain smooth shading made the light ivory
    # king cross and queen crown look rounded and squashed next to the black ones
    for poly in me.polygons: poly.material_index = 0; poly.use_smooth = True
    me.set_sharp_from_angle(angle=math.radians(35))
    for v in me.vertices: v.co.x, v.co.y = -v.co.x, -v.co.y
    o = bpy.data.objects.new(nm, me); bpy.context.scene.collection.objects.link(o)
    pieces[pieces.index(old)] = o; bpy.data.objects.remove(old)

# ---- board: original minus its top surface, plus a new textured top plane
board = copy_obj('board')
def strip(bm):
    lim = 0.486
    bad = [f for f in bm.faces if (c := f.calc_center_median()).z > 0.03 and abs(c.x) < lim and abs(c.y) < lim]
    bmesh.ops.delete(bm, geom=bad, context='FACES')
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
    # drop stray bits above the board (piece bottoms fused to the walls)
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z > ZTOP + 0.004], context='VERTS')
    for v in bm.verts:
        v.co = Vector((v.co.x / CELL, v.co.y / CELL, (v.co.z - ZTOP) / CELL))
edit(board, strip)

# top texture
img = bpy.data.images.load(ALB); W, H = img.size
px = np.array(img.pixels[:], dtype=np.float32).reshape(H, W, 4)[::-1]  # row 0 = top
def P(wx, wy): return int(round(wx * 1000 + W / 2)), int(round(H / 2 - wy * 1000))
ROWY = {'5': 0.097, '6': 0.19}  # measured row centres on the albedo (rows are uneven)
def crop_sq(sq):
    cx = cell_center(sq)[0]; cy = ROWY[sq[1]]; h = 0.03
    x0, y0 = P(cx - h, cy + h); x1, y1 = P(cx + h, cy - h)
    return px[y0:y1, x0:x1]
def resize(a, w, h):
    ys = (np.arange(h) * a.shape[0] / h).astype(int); xs = (np.arange(w) * a.shape[1] / w).astype(int)
    return a[ys][:, xs]
N = 1024; tex = np.zeros((N, N, 4), np.float32); tex[..., 3] = 1
S = N  # texture spans [-0.5, 0.5]
# frame wood: a clean strip of the left frame between two labels, tiled + rotated per side
fx0, fy0 = P(-0.49, 0.343); fx1, fy1 = P(-0.448, 0.312)
wood = px[fy0:fy1, fx0:fx1]
woodv = resize(wood, 48, 64)
for y in range(0, N, 64):
    for x in range(0, N, 48):
        t = woodv if ((x // 48 + y // 64) % 2 == 0) else woodv[::-1]
        tex[y:y + 64, x:x + 48] = t[:min(64, N - y), :min(48, N - x)]
tex[..., :3] *= 0.95
# 54b-fix: a1 is DARK, h1 and a8 are LIGHT: light <=> (file index 0..7 + rank 1..8) is even.
# (The old lists had it the other way round, so the board showed a dark square at each player's right.)
def is_light(sq): return (ord(sq[0]) - 97 + int(sq[1])) % 2 == 0
lights = [s + r for r in '56' for s in 'abcdefgh' if is_light(s + r)]
darks = [s + r for r in '56' for s in 'abcdefgh' if not is_light(s + r)]
L = [crop_sq(s) for s in lights]; D = [crop_sq(s) for s in darks]
x0 = int(round((0.5 - AREA_HALF) * S)); x0 += (S - 2 * x0) % 8 // 2; cs = (S - 2 * x0) // 8  # integer px per square
print('TEX SQUARE PX', cs, 'margin', x0)
# thin gold inlay around the playing area
g = int(round(x0 - 0.008 * S)); g2 = int(round(x0 - 0.004 * S))
tex[g:S - g, g:S - g, :3] = (0.78, 0.62, 0.36); tex[g2:S - g2, g2:S - g2, :3] = tex[g:g + 1, 0:1, :3] * 0 + (0.30, 0.16, 0.08)
for r in range(8):
    for f in range(8):
        light = (r + f) % 2 == 0  # r=0 is rank 8 (a8 light)
        pool = L if light else D
        t = pool[(r * 3 + f * 5) % len(pool)]
        if (r + f) % 3 == 1: t = t[:, ::-1]
        ya, yb = int(round(x0 + r * cs)), int(round(x0 + (r + 1) * cs)); xa, xb = int(round(x0 + f * cs)), int(round(x0 + (f + 1) * cs))
        tex[ya:yb, xa:xb] = resize(t, xb - xa, yb - ya)
top = bpy.data.images.new('board_top', N, N); top.pixels[:] = tex[::-1].ravel(); top.file_format = 'PNG'
top.filepath_raw = OUT.replace('.glb', '_top.png'); top.save(); top = bpy.data.images.load(top.filepath_raw)
tm = bpy.data.materials.new('board_top'); tm.use_nodes = True
bs = tm.node_tree.nodes['Principled BSDF']; tn = tm.node_tree.nodes.new('ShaderNodeTexImage'); tn.image = top
tm.node_tree.links.new(tn.outputs[0], bs.inputs['Base Color']); bs.inputs['Roughness'].default_value = 0.35
h = 0.492 / CELL
bm = bmesh.new()
vs = [bm.verts.new((x, y, 0)) for x, y in ((-h, -h), (h, -h), (h, h), (-h, h))]
f = bm.faces.new(vs); uv = bm.loops.layers.uv.new(board.data.uv_layers[0].name)
# exact: 1 square unit = cs texture px (integer), so all 64 squares are equal and centred on the piece grid
for l in f.loops: l[uv].uv = (0.5 + l.vert.co.x * cs / S, 0.5 + l.vert.co.y * cs / S)
me = bpy.data.meshes.new('top'); bm.to_mesh(me); bm.free(); me.materials.append(tm)
topo = bpy.data.objects.new('board_top', me); bpy.context.scene.collection.objects.link(topo)
bpy.ops.object.select_all(action='DESELECT'); topo.select_set(True); board.select_set(True)
bpy.context.view_layer.objects.active = board; bpy.ops.object.join()
bpy.data.objects.remove(src)

# ---- 54b-fix: small gold A-H / 1-8 on the frame, all four sides, upright for white (rank 1 at -y)
GOLD = bpy.data.materials.new('gold_letters'); GOLD.use_nodes = True
gb = GOLD.node_tree.nodes['Principled BSDF']; gb.inputs['Base Color'].default_value = (0.86, 0.62, 0.22, 1)
gb.inputs['Metallic'].default_value = 1.0; gb.inputs['Roughness'].default_value = 0.32
FR = (4.0 + h) / 2 + 0.03  # middle of the frame strip (playing area ends at 4.0, frame at h)
labels = []
for i in range(8):
    labels += [('ABCDEFGH'[i], i - 3.5, -FR), ('ABCDEFGH'[i], i - 3.5, FR), (str(i + 1), -FR, i - 3.5), (str(i + 1), FR, i - 3.5)]
for txt, x, y in labels:
    cu = bpy.data.curves.new('lbl', 'FONT'); cu.body = txt; cu.size = 0.3; cu.align_x = 'CENTER'; cu.align_y = 'CENTER'
    to = bpy.data.objects.new('lbl', cu); bpy.context.scene.collection.objects.link(to); to.location = (x, y, 0.004)
    bpy.ops.object.select_all(action='DESELECT'); to.select_set(True); bpy.context.view_layer.objects.active = to
    bpy.ops.object.convert(target='MESH'); to.data.materials.append(GOLD)
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    bpy.ops.object.select_all(action='DESELECT'); to.select_set(True); board.select_set(True)
    bpy.context.view_layer.objects.active = board; bpy.ops.object.join()

# ---- export (every node at the origin; the app clones and places the pieces)
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', use_selection=False, export_yup=True)
print('EXPORTED', OUT)

# ---- preview: start position
sc = bpy.context.scene
order = 'RNBQKBNR'
def place(o, f, r):
    c = o.copy(); sc.collection.objects.link(c); c.location = (f - 3.5, r - 3.5, 0)
    if o.name[1] == 'N' and f >= 4: c.rotation_euler.z = math.pi  # mirror-facing knights look inward
    return c
by = {o.name: o for o in pieces}
for f in range(8):
    place(by['w' + order[f]], f, 0); place(by['wP'], f, 1); place(by['bP'], f, 6); place(by['b' + order[f]], f, 7)
for o in pieces: o.hide_render = True
sc.render.engine = 'BLENDER_EEVEE'; sc.render.resolution_x = 1200; sc.render.resolution_y = 900
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
w.node_tree.nodes['Background'].inputs[0].default_value = (0.32, 0.33, 0.36, 1); w.node_tree.nodes['Background'].inputs[1].default_value = 1.0
sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN')); sun.data.energy = 3.5; sun.rotation_euler = (0.6, 0.3, 0.4); sc.collection.objects.link(sun)
sc.view_settings.view_transform = 'AgX'
cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); sc.collection.objects.link(cam); sc.camera = cam
cam.location = (0, -11.5, 9.5); cam.rotation_euler = (math.radians(50), 0, 0); cam.data.lens = 40
sc.render.filepath = PREVIEW; bpy.ops.render.render(write_still=True)
print('BOARD MATS', [m.name for m in board.data.materials], [p.material_index for p in board.data.polygons][-3:])
