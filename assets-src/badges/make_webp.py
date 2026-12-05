# Assembles the rendered frames into looping animated WebP files: make_webp.py <framesdir> <outdir>
import sys, os, glob
from PIL import Image
src, out = sys.argv[1], sys.argv[2]
os.makedirs(out, exist_ok=True)
for d in sorted(os.listdir(src)):
    frames = [Image.open(p).convert("RGBA") for p in sorted(glob.glob(os.path.join(src, d, "*.png")))]
    if not frames: continue
    path = os.path.join(out, f"{d}.webp")
    frames[0].save(path, save_all=True, append_images=frames[1:], duration=70, loop=0, quality=80, method=4)
    print(d, os.path.getsize(path))
