"""Straightens the doctor's certificate photos into flat, upright scans for the site.

Each photo is perspective-corrected from the certificate's four corners (picked by hand from the photo),
rotated upright, cropped to the paper/frame, white-balanced from the paper, lifted, sharpened and enlarged
with Lanczos. Output: "-4k.jpg" masters next to the other photos, read by `npm run images`.

Usage: python3 scripts/certificates.py
"""
from pathlib import Path
import numpy as np
from PIL import Image, ImageOps, ImageFilter, ImageEnhance

ROOT = Path(__file__).resolve().parent.parent
IN = ROOT.parent / "Final design" / "Pictures" / "certificates"
OUT = ROOT.parent / "Final design" / "assets" / "img"

# corners in the original photo, in the certificate's own order: top-left, top-right, bottom-right, bottom-left
CERTS = {
    # lying sideways on a desk (its top faces right in the photo), laminated
    "cert-nutrition": {"src": "certificate 1.jpeg", "corners": [(858, 195), (862, 1180), (85, 1200), (72, 160)], "size": (2000, 1600)},
    "cert-bach": {"src": "certificate 2.jpeg", "corners": [(862, 116), (858, 1150), (75, 1172), (72, 70)], "size": (2000, 1530)},
    # framed and upright; keep the frame
    "cert-registration": {"src": "certificate 3.jpeg", "corners": [(42, 86), (906, 86), (948, 1192), (34, 1192)], "size": (1600, 2000)},
}


def coeffs(dst, src):
    """Perspective coefficients mapping output (dst) points to input (src) points, for Image.transform."""
    a = []
    for (x, y), (u, v) in zip(dst, src):
        a.append([x, y, 1, 0, 0, 0, -u * x, -u * y])
        a.append([0, 0, 0, x, y, 1, -v * x, -v * y])
    b = np.array(src, dtype=float).reshape(8)
    return np.linalg.solve(np.array(a, dtype=float), b).tolist()


def white_balance(im):
    """Scale channels so the bright, near-neutral pixels (the paper) become neutral white."""
    a = np.asarray(im).astype(np.float32)
    mx, mn = a.max(axis=2), a.min(axis=2)
    paper = (mx > np.percentile(mx, 70)) & ((mx - mn) / np.maximum(mx, 1) < .18)
    if paper.sum() < 500:
        return im
    ref = a[paper].mean(axis=0)
    gain = (ref.mean() / ref) ** .8                       # mostly, not fully, neutral
    lift = 245 / max(ref.mean() * gain.mean(), 1)         # paper towards white, without clipping
    a = np.clip(a * gain * min(lift, 1.25), 0, 255)
    return Image.fromarray(a.astype(np.uint8))


for name, c in CERTS.items():
    im = ImageOps.exif_transpose(Image.open(IN / c["src"])).convert("RGB")
    w, h = c["size"]
    flat = im.transform((w, h), Image.PERSPECTIVE, coeffs([(0, 0), (w, 0), (w, h), (0, h)], c["corners"]), Image.BICUBIC)
    flat = white_balance(flat)
    flat = ImageEnhance.Contrast(flat).enhance(1.06)
    flat = flat.filter(ImageFilter.UnsharpMask(radius=2.2, percent=90, threshold=2))
    flat.save(OUT / f"{name}-4k.jpg", quality=92, subsampling=0, optimize=True)
    print(name, f"{im.width}x{im.height} -> {w}x{h}")
