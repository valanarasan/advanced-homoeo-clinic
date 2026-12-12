"""Turns the doctor's office photo into a studio-style portrait: same person, new seamless backdrop.

1. `swift scripts/person-mask.swift "<Doctor image.jpeg>" <mask.png>` cuts her out (Apple Vision).
2. This script cleans the mask edge, removes colour spill from the old background, grades her with a soft
   key light, and places her on a painted studio backdrop (warm grey, light behind the head, vignette,
   a soft shadow and film grain so the backdrop matches the photo's texture).
3. Frames it above the desk and laptop, and writes doctor-portrait (3:4) and doctor-face (square) masters.

Usage: python3 scripts/studio.py <mask.png>
"""
import sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageOps, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT.parent / "Final design" / "Pictures" / "Doctor image.jpeg"
OUT = ROOT.parent / "Final design" / "assets" / "img"
CUT = 2040                                   # rows below this are desk and laptop: the frame ends here
PORTRAIT = (1735 - 20, 590, 1088, 1450)      # x, y, w, h in the original photo (3:4)
FACE = (1745, 760, 1000, 1000)               # square around her head and shoulders

img = ImageOps.exif_transpose(Image.open(SRC)).convert("RGB")
W, H = img.size
rgb = np.asarray(img).astype(np.float32) / 255
mask = Image.open(sys.argv[1]).convert("L").resize(img.size, Image.LANCZOS)


def blur(a, r):
    """Gaussian blur of a float array (single or 3 channels) via PIL."""
    """Three box-blur passes (close to a Gaussian of radius r), along both axes, with cumulative sums."""
    k = max(1, int(round(r * 1.15)))
    out = a.astype(np.float32)
    for axis in (0, 1):
        for _ in range(3):
            pad = [(0, 0)] * out.ndim
            pad[axis] = (k + 1, k)
            c = np.cumsum(np.pad(out, pad, mode="edge"), axis=axis, dtype=np.float64)
            hi = np.take(c, range(2 * k + 1, c.shape[axis]), axis=axis)
            lo = np.take(c, range(0, c.shape[axis] - 2 * k - 1), axis=axis)
            out = ((hi - lo) / (2 * k + 1)).astype(np.float32)
    return out


# ---- alpha: slightly choked and smoothed so no old wall shows at the edge
a = np.asarray(mask).astype(np.float32) / 255
a = np.clip((a - .22) / .7, 0, 1)
near = blur((a > .6).astype(np.float32), 10) > .04                # drop faint bits away from her (the old chair)
a = blur(a * near, 1.6)
a[CUT:] = 0

# ---- colour decontamination: at the edge, pull colour from the solid inside instead of the old wall
solid = (a > .95).astype(np.float32)
inside = blur(rgb * solid[..., None], 14) / np.maximum(blur(solid, 14), 1e-4)[..., None]
edge = np.clip((1 - a) * 1.6, 0, 1)[..., None] * (a > .02)[..., None]
fg = rgb * (1 - edge) + inside * edge

# ---- subject grade: gentle lift, warmth, and a key light from the upper right
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
cx, cy = 2240, 1250                                              # her face
key = np.exp(-(((xx - (cx + 420)) / 1500) ** 2 + ((yy - (cy - 500)) / 1500) ** 2))
fg = fg ** .92                                                   # open the shadows a little
fg = fg * (1 + .10 * key)[..., None]
fg = fg * np.array([1.02, 1.0, .97])                              # a touch warmer, like a soft box
fg = .5 + (fg - .5) * 1.06                                       # small contrast
fg = np.clip(fg, 0, 1)

# ---- studio backdrop: warm grey seamless paper, light behind her head, darker corners
r = np.sqrt(((xx - (cx + 80)) / 1250) ** 2 + ((yy - (cy - 150)) / 1050) ** 2)
glow = np.clip(1 - r, 0, 1) ** 1.6
centre, outer = np.array([.84, .81, .77]), np.array([.42, .41, .40])
bg = outer + (centre - outer) * glow[..., None]
bg = bg * (1 - .05 * ((yy - cy) / H))[..., None]                  # floor of the light falls off downward
rng = np.random.default_rng(7)
mottle = blur(rng.normal(0, 1, (H // 8, W // 8)).astype(np.float32), 6)
mottle = np.asarray(Image.fromarray(mottle, "F").resize((W, H), Image.BICUBIC))
bg = bg * (1 + .035 * mottle / (np.abs(mottle).max() + 1e-6))[..., None]

# soft shadow of her on the backdrop, offset to the lower left (light from the upper right)
sh = np.roll(np.roll(a, 60, 0), -90, 1)
sh = blur(sh, 70) * .28
bg = bg * (1 - sh[..., None])

out = fg * a[..., None] + bg * (1 - a[..., None])
grain = rng.normal(0, .010, (H, W, 1)).astype(np.float32)        # one grain for subject and backdrop
out = np.clip(out + grain, 0, 1)
comp = Image.fromarray((out * 255 + .5).astype(np.uint8))


def save(box, size, name):
    x, y, w, h = box
    im = comp.crop((x, y, x + w, y + h)).resize(size, Image.LANCZOS)
    im = im.filter(ImageFilter.UnsharpMask(radius=2.4, percent=70, threshold=2))
    im.save(OUT / f"{name}-4k.jpg", quality=92, subsampling=0, optimize=True)
    print(name, size)


save(PORTRAIT, (2880, 3840), "doctor-portrait")
save(FACE, (2048, 2048), "doctor-face")
