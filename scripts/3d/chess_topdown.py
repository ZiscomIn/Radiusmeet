# Top-down orthographic renders of public/games3d/chess.glb (empty board + start position) and
# measurement of the 64 squares in px.  blender -b --factory-startup --python scripts/3d/chess_topdown.py -- <glb> <empty.png> <pieces.png>
import bpy, sys, math
import numpy as np
a = sys.argv[sys.argv.index('--') + 1:]
GLB, EMPTY, FULL = a[:3]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=GLB)
sc = bpy.context.scene
objs = {o.name: o for o in sc.objects}
protos = {k: objs[k] for k in objs if len(k) == 2 and k[0] in 'wb'}
for o in protos.values(): o.hide_render = True
R = 1024  # 1024 px over 10 units -> 102.4 px per square
sc.render.engine = 'BLENDER_EEVEE'; sc.render.resolution_x = R; sc.render.resolution_y = R
sc.view_settings.view_transform = 'Standard'
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
w.node_tree.nodes['Background'].inputs[0].default_value = (1, 1, 1, 1)
cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); sc.collection.objects.link(cam); sc.camera = cam
cam.data.type = 'ORTHO'; cam.data.ortho_scale = 10; cam.location = (0, 0, 20); cam.rotation_euler = (0, 0, 0)
sc.render.filepath = EMPTY; bpy.ops.render.render(write_still=True)
# measure: edges between squares along rank 4/5 boundary rows and file centre
img = bpy.data.images.load(EMPTY); W, H = img.size
px = np.array(img.pixels[:]).reshape(H, W, 4)[::-1, :, :3].mean(axis=2)
ppu = R / 10
def edges(line):
    d = np.abs(np.diff(np.convolve(line, np.ones(5) / 5, 'same')))
    out = []
    for k in range(9):
        c = int(round(W / 2 + (k - 4) * ppu)); s = slice(c - 12, c + 13)
        out.append(c - 12 + int(np.argmax(d[s])))
    return out
for r in (0.5, 3.5, 6.5):  # rows through square centres (row units from top)
    y = int(round(H / 2 + (r - 4) * ppu)); e = edges(px[y]); print('ROW', r, e, np.diff(e).tolist())
for c in (0.5, 3.5, 6.5):
    x = int(round(W / 2 + (c - 4) * ppu)); e = edges(px[:, x]); print('COL', c, e, np.diff(e).tolist())
order = 'RNBQKBNR'
for f in range(8):
    for (k, r) in (('w' + order[f], 0), ('wP', 1), ('bP', 6), ('b' + order[f], 7)):
        c = protos[k].copy(); c.hide_render = False; sc.collection.objects.link(c); c.location = (f - 3.5, r - 3.5, 0)
sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN')); sun.data.energy = 3; sc.collection.objects.link(sun)
sc.render.filepath = FULL; bpy.ops.render.render(write_still=True)
