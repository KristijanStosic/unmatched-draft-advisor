#!/usr/bin/env python3
"""Makes small copies of the big pictures, so lists and pickers do not download megabytes.

  card-back-images/<slug>.jpg -> card-back-thumbs/<slug>.jpg   (320 px wide)
  avatars/<slug>.jpg          -> avatars-sm/<slug>.jpg         (128 px square)
  maps/<file>.jpg             -> maps-sm/<file>.jpg            (200 px wide)

It also writes src/data/thumbs.json (which small copies exist); the app uses the original picture for anything not listed.
Run it again after adding a hero or a map:   python scripts/make_thumbs.py     (needs Pillow: pip install pillow)
Only missing or older copies are made, so running it again is quick."""
import json, os, sys
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PUB = os.path.join(ROOT, "public")
SETS = [("cardBack", "card-back-images", "card-back-thumbs", 320, 76), ("avatars", "avatars", "avatars-sm", 128, 82), ("maps", "maps", "maps-sm", 200, 78)]

def make(src, dst, width, quality):
    with Image.open(src) as im:
        im = im.convert("RGB")
        if im.width > width:
            im = im.resize((width, max(1, round(im.height * width / im.width))), Image.LANCZOS)
        im.save(dst, "JPEG", quality=quality, optimize=True, progressive=True)

manifest = {}
for key, src_dir, dst_dir, width, quality in SETS:
    s, d = os.path.join(PUB, src_dir), os.path.join(PUB, dst_dir)
    if not os.path.isdir(s):
        manifest[key] = []
        continue
    os.makedirs(d, exist_ok=True)
    names = sorted(f for f in os.listdir(s) if f.lower().endswith((".jpg", ".jpeg")))
    for f in names:
        out = os.path.join(d, f)
        if not os.path.exists(out) or os.path.getmtime(out) < os.path.getmtime(os.path.join(s, f)):
            make(os.path.join(s, f), out, width, quality)
    for f in os.listdir(d):  # a copy whose original is gone is removed
        if f not in names: os.remove(os.path.join(d, f))
    manifest[key] = [os.path.splitext(f)[0] if key != "maps" else f for f in names]
    print(f"{src_dir}: {len(names)} -> {dst_dir}", file=sys.stderr)

with open(os.path.join(ROOT, "src", "data", "thumbs.json"), "w", encoding="utf-8") as fh:
    json.dump(manifest, fh, indent=1)
    fh.write("\n")
