# Usage: python3 mkthumbs.py <site_root>
# Writes images/thumbs/<rel>.webp (grid, max 800px) and images/large/<rel>.webp (lightbox, max 1800px)
import os, sys
from PIL import Image, ImageOps
root = sys.argv[1]
img = os.path.join(root, 'images')
skip = {'house', 'thumbnails', 'thumbs', 'large'}
n = 0
for dp, dns, fns in os.walk(img):
    rel_dir = os.path.relpath(dp, img)
    if rel_dir.split(os.sep)[0] in skip:
        dns[:] = []
        continue
    for fn in fns:
        if not fn.lower().endswith(('.jpg', '.jpeg', '.png')):
            continue
        src = os.path.join(dp, fn)
        rel = os.path.normpath(os.path.join(rel_dir, fn))
        for sub, size, q in (('thumbs', 800, 72), ('large', 1800, 80)):
            out = os.path.join(img, sub, os.path.splitext(rel)[0] + '.webp')
            if os.path.exists(out) and os.path.getmtime(out) >= os.path.getmtime(src):
                continue
            os.makedirs(os.path.dirname(out), exist_ok=True)
            im = ImageOps.exif_transpose(Image.open(src))
            im = im.convert('RGBA' if im.mode in ('RGBA', 'LA', 'P') else 'RGB')
            im.thumbnail((size, size), Image.LANCZOS)
            im.save(out, 'WEBP', quality=q, method=4)
            n += 1
print('written', n)
