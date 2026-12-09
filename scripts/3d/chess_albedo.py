# Flat (albedo) top-down render of chess_game.glb, 1 px = 1 mm, to measure the square grid.
import bpy, sys
a = sys.argv[sys.argv.index('--') + 1:]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=a[0])
m = bpy.data.materials[0]; nt = m.node_tree
tex = [n for n in nt.nodes if n.type == 'TEX_IMAGE'][0]
em = nt.nodes.new('ShaderNodeEmission'); out = [n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL'][0]
nt.links.new(tex.outputs[0], em.inputs[0]); nt.links.new(em.outputs[0], out.inputs[0])
sc = bpy.context.scene; sc.view_settings.view_transform = 'Standard'
sc.render.engine = 'BLENDER_EEVEE'; sc.render.resolution_x = sc.render.resolution_y = int(a[2]) if len(a) > 2 else 1000
cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); sc.collection.objects.link(cam); sc.camera = cam
cam.data.type = 'ORTHO'; cam.data.ortho_scale = 1.0; cam.location = (0, 0, 3)
sc.render.filepath = a[1]; bpy.ops.render.render(write_still=True)
