# Splits chess_game.glb into loose parts and prints them; renders a top + angled view.
import bpy, sys
from mathutils import Vector
a = sys.argv[sys.argv.index('--') + 1:]
src, out = a[0], a[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
o = [x for x in bpy.context.scene.objects if x.type == 'MESH'][0]
bpy.context.view_layer.objects.active = o; o.select_set(True)
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.separate(type='LOOSE'); bpy.ops.object.mode_set(mode='OBJECT')
parts = [x for x in bpy.context.scene.objects if x.type == 'MESH']
print('PARTS', len(parts))
for p in sorted(parts, key=lambda p: -len(p.data.vertices))[:60]:
    bb = [p.matrix_world @ Vector(c) for c in p.bound_box]
    mn = [round(min(v[i] for v in bb), 3) for i in range(3)]; mx = [round(max(v[i] for v in bb), 3) for i in range(3)]
    print('P', len(p.data.vertices), mn, mx)
sc = bpy.context.scene
sc.render.engine = 'BLENDER_EEVEE'; sc.render.resolution_x = sc.render.resolution_y = 900
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[1].default_value = 1.5
cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); sc.collection.objects.link(cam); sc.camera = cam
cam.data.type = 'ORTHO'; cam.data.ortho_scale = 1.05; cam.location = (0, 0, 3)
sc.render.filepath = out + '_top.png'; bpy.ops.render.render(write_still=True)
cam.data.type = 'PERSP'; cam.location = (0, -1.3, 1.1); cam.rotation_euler = (0.87, 0, 0)
sc.render.filepath = out + '_angle.png'; bpy.ops.render.render(write_still=True)
