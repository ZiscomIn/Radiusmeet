# Lists the objects in chess_game.glb (name, verts, world bbox, materials).
import bpy, sys
from mathutils import Vector
src = sys.argv[sys.argv.index('--') + 1]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
for o in bpy.context.scene.objects:
    if o.type != 'MESH':
        print('OBJ', o.type, o.name, o.parent.name if o.parent else None); continue
    bb = [o.matrix_world @ Vector(c) for c in o.bound_box]
    mn = [round(min(v[i] for v in bb), 3) for i in range(3)]; mx = [round(max(v[i] for v in bb), 3) for i in range(3)]
    print('MESH', o.name, len(o.data.vertices), mn, mx, [m.name for m in o.data.materials])
for m in bpy.data.materials: print('MAT', m.name)
for i in bpy.data.images: print('IMG', i.name, tuple(i.size))
