"""Colour-grade, re-material, centre and export one 3D gift (Blender headless).

Usage (normally via scripts/assets/build-gifts.mjs):
  blender -b --factory-startup --python scripts/assets/gift_grade.py -- \
      <gift-id> <src.glb> <photo.png> <out.glb> <compare.png> <thumb.webp> <crop|center> [key=value ...]

The Tripo source models carry one baked colour texture and a flat
metallic=0 / roughness=0.9 material, which looks faded and chalky next to the
reference photos. Per gift (config in GIFTS) we:
  1. grade the colour texture (gamma / contrast / saturation, hue-targeted tweaks),
  2. derive a metallic-roughness texture from colour masks (gold / rose-gold
     parts become polished metal; gems become glossy with a faint emissive glow),
  3. centre the model on X/Z, put its lowest point at Y=0, scale its largest
     side to 1 and rotate it to face +Z (the viewer's camera),
  4. export a GLB, render before | after | photo for a visual check, and write
     a square WebP thumbnail cropped from the photo.
"""
import sys, os, math
import bpy
import numpy as np
from mathutils import Vector, Matrix

argv = sys.argv[sys.argv.index('--') + 1:]
GIFT, SRC, PHOTO, OUT, COMPARE, THUMB, CROP = argv[:7]

# Hue in degrees 0..360 (ranges may wrap), s/v 0..1.
# boosts: per-hue-range tweaks (sat multiplier, val multiplier, hue shift in degrees)
GIFTS = {
    'rose-bouquet': dict(
        rot_z=0, sat=1.12, contrast=1.1, gamma=1.0, coat=1.0, coat_rough=0.08,
        boosts=[
            dict(h=(330, 25), smin=0.45, sat=1.15, val=0.97, shift=-13),  # petals: deeper crimson-pink
            dict(h=(30, 65), smin=0.3, sat=0.75, val=0.95, shift=-7),     # bow: softer, warmer gold
        ],
        metal=[dict(h=(28, 65), smin=0.3, vmin=0.3, metallic=1.0, rough=0.2)],
        base_rough=0.28, gems=None,
    ),
    'heart-balloon': dict(
        rot_z=0, sat=1.1, contrast=1.08, gamma=1.0, coat=1.0, coat_rough=0.06,
        boosts=[dict(h=(315, 25), smin=0.3, sat=1.12, val=0.92, shift=0)],  # raspberry-crimson, less magenta
        metal=[], base_rough=0.22, gems=None,
    ),
    'diamond-ring': dict(
        rot_z=-55, sat=1.2, contrast=1.1, gamma=1.0,  # 3/4 view like the photo
        boosts=[],
        metal=[dict(h=(340, 50), smin=0.15, vmin=0.2, metallic=1.0, rough=0.12)],
        base_rough=0.2,
        gems=dict(smax=0.12, vmin=0.7, rough=0.0, emit=0.9),
    ),
    'royal-crown': dict(
        rot_z=0, sat=1.2, contrast=1.15, gamma=1.0, min_island=0.012,
        double_sided=True,  # BUG-078: thin filigree showed gaps from behind while spinning
        boosts=[dict(h=(30, 60), smin=0.3, sat=1.15, val=1.08)],
        metal=[dict(h=(20, 65), smin=0.25, vmin=0.15, metallic=1.0, rough=0.14)],
        base_rough=0.2,
        gems=dict(smax=0.12, vmin=0.72, rough=0.0, emit=0.9),
    ),
}
C = GIFTS[GIFT]
for kv in argv[7:]:  # optional numeric overrides, e.g. sat=1.2 rot_z=90
    k, v = kv.split('=')
    C[k] = float(v)


def hue_mask(h, lo, hi):
    return (h >= lo) & (h <= hi) if lo <= hi else (h >= lo) | (h <= hi)


def rgb_to_hsv(rgb):
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    mx = rgb.max(-1); mn = rgb.min(-1); d = mx - mn
    h = np.zeros_like(mx)
    m = d > 1e-6
    rm = m & (mx == r); gm = m & (mx == g) & ~rm; bm = m & ~rm & ~gm
    h[rm] = ((g - b)[rm] / d[rm]) % 6
    h[gm] = (b - r)[gm] / d[gm] + 2
    h[bm] = (r - g)[bm] / d[bm] + 4
    s = np.where(mx > 1e-6, d / np.maximum(mx, 1e-6), 0)
    return h * 60.0, s, mx


def hsv_to_rgb(h, s, v):
    c = v * s
    hp = h / 60.0
    x = c * (1 - np.abs(hp % 2 - 1))
    z = np.zeros_like(h)
    i = np.floor(hp).astype(int) % 6
    r = np.choose(i, [c, x, z, z, x, c]); g = np.choose(i, [x, c, c, x, z, z]); b = np.choose(i, [z, z, x, c, c, x])
    m = v - c
    return np.stack([r + m, g + m, b + m], -1)


def saturate(rgb, f):
    lum = (rgb * np.array([0.2126, 0.7152, 0.0722])).sum(-1, keepdims=True)
    return lum + (rgb - lum) * f


# ---------- scene ----------
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=SRC)
objs = [o for o in bpy.context.scene.objects if o.type == 'MESH']
assert len(objs) == 1, objs
obj = objs[0]
bpy.ops.object.select_all(action='DESELECT')
obj.select_set(True)
bpy.context.view_layer.objects.active = obj
if obj.parent:
    bpy.ops.object.parent_clear(type='CLEAR_KEEP_TRANSFORM')
if C.get('min_island'):
    # drop small floating fragments (generator artefacts): loose parts under min_island of all verts
    import bmesh
    bm = bmesh.new(); bm.from_mesh(obj.data); bm.verts.ensure_lookup_table()
    total = len(bm.verts)
    par = list(range(total))

    def find(a):
        while par[a] != a:
            par[a] = par[par[a]]; a = par[a]
        return a

    def union(a, b):
        ra, rb = find(a), find(b)
        if ra != rb: par[ra] = rb
    for e in bm.edges:
        union(e.verts[0].index, e.verts[1].index)
    # vertices split along UV seams share a position: treat them as connected
    bykey = {}
    for v in bm.verts:
        k = tuple(round(c, 5) for c in v.co)
        if k in bykey: union(v.index, bykey[k])
        else: bykey[k] = v.index
    comps = {}
    for v in bm.verts:
        comps.setdefault(find(v.index), []).append(v)
    drop = [v for c in comps.values() if len(c) < C['min_island'] * total for v in c]
    print('islands: dropping', len(drop), 'of', total, 'verts')
    bmesh.ops.delete(bm, geom=drop, context='VERTS')
    bm.to_mesh(obj.data); bm.free()
obj.rotation_mode = 'XYZ'
obj.rotation_euler[2] += math.radians(C['rot_z'])
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

# centre on X/Y (Blender ground plane), lowest point at Z=0, largest side = 1
vs = np.array([v.co[:] for v in obj.data.vertices])
mn, mx = vs.min(0), vs.max(0)
s = 1.0 / float((mx - mn).max())
off = Vector((-(mn[0] + mx[0]) / 2, -(mn[1] + mx[1]) / 2, -mn[2]))
obj.data.transform(Matrix.Scale(s, 4) @ Matrix.Translation(off))
obj.data.update()
height = float((mx[2] - mn[2]) * s)

# ---------- render setup ----------
scn = bpy.context.scene
scn.render.engine = 'CYCLES'
scn.cycles.device = 'CPU'
scn.cycles.samples = 40
scn.cycles.use_denoising = True
scn.render.resolution_x = scn.render.resolution_y = 512
scn.render.film_transparent = True
scn.view_settings.view_transform = 'Standard'
world = bpy.data.worlds.new('w'); scn.world = world
world.use_nodes = True
wn = world.node_tree
envt = wn.nodes.new('ShaderNodeTexEnvironment')
studio = os.path.join(os.path.dirname(bpy.app.binary_path), '5.3', 'datafiles', 'studiolights', 'world', 'interior.exr')
envt.image = bpy.data.images.load(studio)
bg = wn.nodes['Background']; bg.inputs['Strength'].default_value = 1.0
wn.links.new(envt.outputs['Color'], bg.inputs['Color'])
key = bpy.data.lights.new('key', 'AREA'); key.energy = 120; key.size = 2
ko = bpy.data.objects.new('key', key); scn.collection.objects.link(ko)
ko.location = (1.5, -2.5, 2.5); ko.rotation_euler = (math.radians(50), 0, math.radians(30))
cam = bpy.data.cameras.new('cam'); cam.lens = 85
co = bpy.data.objects.new('cam', cam); scn.collection.objects.link(co); scn.camera = co
# slight elevation (like the in-app viewer), aimed at the model's middle
el = math.radians(12); dist = 3.0
co.location = (0, -dist * math.cos(el), height / 2 + dist * math.sin(el))
co.rotation_euler = (math.radians(90) - el, 0, 0)


def render(path):
    scn.render.filepath = path
    bpy.ops.render.render(write_still=True)
    r = bpy.data.images.load(path)
    rp = np.array(r.pixels[:], np.float32).reshape(512, 512, 4)
    bgc = np.array([0.97, 0.95, 0.95])
    rp[..., :3] = rp[..., :3] * rp[..., 3:4] + bgc * (1 - rp[..., 3:4]); rp[..., 3] = 1
    return rp


base = os.path.splitext(COMPARE)[0]
before = render(base + '_before.png')

# ---------- material ----------
mat = obj.data.materials[0]
nt = mat.node_tree
bsdf = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
tex = next(n for n in nt.nodes if n.type == 'TEX_IMAGE')
img = tex.image
W, H = img.size
px = np.array(img.pixels[:], dtype=np.float32).reshape(H, W, 4)
rgb = px[..., :3].copy()
h0, s0, v0 = rgb_to_hsv(rgb)

rgb = np.clip(rgb, 0, 1) ** C['gamma']
rgb = (rgb - 0.5) * C['contrast'] + 0.5
rgb = np.clip(saturate(rgb, C['sat']), 0, 1)
for b in C['boosts']:
    m = hue_mask(h0, *b['h']) & (s0 >= b['smin'])
    adj = np.clip(saturate(rgb, b['sat']) * b['val'], 0, 1)
    if b.get('shift'):
        hh, ss, vv = rgb_to_hsv(adj)
        adj = hsv_to_rgb((hh + b['shift']) % 360, ss, vv)
    rgb = np.where(m[..., None], adj, rgb)
rgb = np.clip(rgb, 0, 1)

# metallic / roughness map (glTF packing: G=roughness, B=metallic)
rough = np.full((H, W), C['base_rough'], np.float32)
metal = np.zeros((H, W), np.float32)
for mm in C['metal']:
    m = hue_mask(h0, *mm['h']) & (s0 >= mm['smin']) & (v0 >= mm['vmin'])
    metal[m] = mm['metallic']; rough[m] = mm['rough']
emis = np.zeros((H, W, 3), np.float32)
if C['gems']:
    g = C['gems']
    m = (s0 <= g['smax']) & (v0 >= g['vmin'])
    metal[m] = 0.0; rough[m] = g['rough']
    emis[m] = rgb[m] * g['emit']

px[..., :3] = rgb
img.pixels[:] = px.ravel()
img.update(); img.pack()

mr = bpy.data.images.new('mr', W, H, alpha=False)
mr.colorspace_settings.name = 'Non-Color'
mrpx = np.ones((H, W, 4), np.float32)
mrpx[..., 1] = rough; mrpx[..., 2] = metal
mr.pixels[:] = mrpx.ravel(); mr.pack()
mrn = nt.nodes.new('ShaderNodeTexImage'); mrn.image = mr
sep = nt.nodes.new('ShaderNodeSeparateColor')
nt.links.new(mrn.outputs['Color'], sep.inputs['Color'])
nt.links.new(sep.outputs['Green'], bsdf.inputs['Roughness'])
nt.links.new(sep.outputs['Blue'], bsdf.inputs['Metallic'])
if C['gems']:
    em = bpy.data.images.new('emis', W, H, alpha=False)
    empx = np.ones((H, W, 4), np.float32); empx[..., :3] = emis
    em.pixels[:] = empx.ravel(); em.pack()
    emn = nt.nodes.new('ShaderNodeTexImage'); emn.image = em
    nt.links.new(emn.outputs['Color'], bsdf.inputs['Emission Color'])
    bsdf.inputs['Emission Strength'].default_value = 1.0
if C.get('coat'):  # glossy lacquer layer (exported as KHR_materials_clearcoat)
    bsdf.inputs['Coat Weight'].default_value = C['coat']
    bsdf.inputs['Coat Roughness'].default_value = C['coat_rough']

if C.get('double_sided'):
    # render both sides (exported as glTF doubleSided); source normals are already consistent
    # (recalc on the UV-seam-split mesh flips whole islands, so it is not used)
    mat.use_backface_culling = False

os.makedirs(os.path.dirname(OUT), exist_ok=True)
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', use_selection=True,
                          export_image_format='JPEG', export_jpeg_quality=92,
                          export_yup=True, export_apply=True)

after = render(base + '_after.png')

# before | after | photo (photo resized to 512 tall)
p = bpy.data.images.load(PHOTO)
p.scale(int(p.size[0] * 512 / p.size[1]), 512)
pp = np.array(p.pixels[:], np.float32).reshape(512, p.size[0], 4); pp[..., 3] = 1
out = np.concatenate([before, after, pp], 1)
o = bpy.data.images.new('cmp', out.shape[1], 512, alpha=False)
o.pixels[:] = out.ravel(); o.filepath_raw = COMPARE; o.file_format = 'PNG'; o.save()

# ---------- thumbnail: square crop of the photo, 256 px WebP ----------
t = bpy.data.images.load(PHOTO)
tw, th = t.size
tp = np.array(t.pixels[:], np.float32).reshape(th, tw, 4)  # rows are bottom-up
if CROP == 'center':
    side = min(tw, th); x0 = (tw - side) // 2; y0 = (th - side) // 2
else:
    fx, fy, fs = (float(v) for v in CROP.split(','))
    side = int(fs * min(tw, th)); x0 = int(fx * tw); y0 = int(fy * th)
top = th - y0 - side
crop = tp[top:top + side, x0:x0 + side].copy(); crop[..., 3] = 1
c = bpy.data.images.new('thumb', side, side, alpha=False)
c.pixels[:] = crop.ravel()
c.scale(256, 256)
scn.render.image_settings.file_format = 'WEBP'
scn.render.image_settings.quality = 90
scn.render.image_settings.color_mode = 'RGB'
c.save_render(THUMB, scene=scn)
print('DONE', GIFT, OUT, COMPARE, THUMB)
