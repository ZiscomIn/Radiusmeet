# Close side render of the king + queen tops (white and black) of a chess glb, to check the cross/crown shapes.
#   blender -b --factory-startup --python scripts/3d/chess_tops.py -- <glb> <out.png>
import bpy, sys, math
a = sys.argv[sys.argv.index('--') + 1:]
GLB, OUT = a[:2]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=GLB)
sc = bpy.context.scene
objs = {o.name: o for o in sc.objects}
for o in sc.objects: o.hide_render = True
for i, k in enumerate(('wK', 'bK', 'wQ', 'bQ')):
    o = objs[k]; c = o.copy(); sc.collection.objects.link(c); c.hide_render = False
    c.location = (i * 1.0 - 1.5, 0, 0)
    print('DIM', k, len(o.data.vertices), [round(d, 3) for d in o.dimensions])
sc.render.engine = 'BLENDER_EEVEE'; sc.render.resolution_x = 1400; sc.render.resolution_y = 600
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
w.node_tree.nodes['Background'].inputs[0].default_value = (0.5, 0.55, 0.6, 1)
sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN')); sun.data.energy = 3.5; sun.rotation_euler = (0.9, 0.2, 0.5); sc.collection.objects.link(sun)
sc.view_settings.view_transform = 'AgX'
cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); sc.collection.objects.link(cam); sc.camera = cam
cam.data.type = 'ORTHO'; cam.data.ortho_scale = 4.6; cam.location = (0, -10, 1.0); cam.rotation_euler = (math.radians(88), 0, 0)
sc.render.filepath = OUT; bpy.ops.render.render(write_still=True)
