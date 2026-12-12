"""Turns the phone photos of the doctor's certificates into flat, upright, 4K "scans".

For each photo:
1. Corners: Apple Vision finds the paper (scripts/doc-corners.swift; the results are kept below as starting
   points). Each edge is then snapped to the strongest paper-to-border transition along its length, fitted as a
   straight line, and the four lines are intersected, so the crop sits exactly on the paper edge.
2. Shape: the true width:height of the paper is recovered from the perspective (Zhang & He, "Whiteboard
   scanning and image enhancement"), then snapped to US Letter or A4 when it is within 3%.
3. Flatten: perspective-corrected and rotated upright, at 1.5x the photo's own resolution.
4. Clean: chroma noise and JPEG blocks removed, uneven light and laminate glare evened out, paper white-balanced,
   white and black points set.
5. 4K: enlarged with Lanczos to 3840 px on the long side and sharpened for that scale.

Usage: python3 scripts/certificates.py
"""
from pathlib import Path
import numpy as np
from PIL import Image, ImageOps, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
IN = ROOT.parent / "Final design" / "Pictures" / "certificates"
OUT = ROOT.parent / "Final design" / "assets" / "img"
LONG = 3840

# Vision's paper corners in the photo, reordered to the certificate's own top-left, top-right, bottom-right,
# bottom-left (the two laminated ones lie sideways, their top towards the right of the photo).
CERTS = {
    "cert-nutrition": {"src": "certificate 1.jpeg", "corners": [(847, 209), (839, 1185), (80, 1213), (73, 168)],
                       "margin": -.004},                                 # shave the laminate hairline
    # not a standard paper size: 1.34:1 makes its round gold rosettes exactly round
    # its print sits a fraction of a degree askew on the paper: square it to the printed frame line instead
    "cert-bach": {"src": "certificate 2.jpeg", "corners": [(860, 125), (845, 1151), (78, 1169), (77, 77)], "ratio": 1.34,
                  "align": "line"},
    # framed, with a stained, shadowed margin: crop to the outer edge of its tricolour border, keep an even strip of paper
    "cert-registration": {"src": "certificate 3.jpeg", "corners": [(105, 122), (864, 120), (898, 1153), (76, 1152)],
                          "edge": "band", "snap": False, "margin": .01},
}
PAPERS = {"US Letter": 11 / 8.5, "A4": 2 ** .5}


def sample(img, xs, ys):
    """Bilinear samples of a 2-D array at float coordinates."""
    h, w = img.shape
    xs = np.clip(xs, 0, w - 1.001); ys = np.clip(ys, 0, h - 1.001)
    x0, y0 = xs.astype(int), ys.astype(int); fx, fy = xs - x0, ys - y0
    return (img[y0, x0] * (1 - fx) * (1 - fy) + img[y0, x0 + 1] * fx * (1 - fy)
            + img[y0 + 1, x0] * (1 - fx) * fy + img[y0 + 1, x0 + 1] * fx * fy)


def refine(lum, quad, reach=12, sign=-1, line=None):
    """Snap each edge to the strongest step along its normal (sign -1: bright paper to darker border going
    outwards; +1: a dark printed border to bright paper going outwards), fit lines, and intersect them.
    line=(near, far): instead find the thin dark printed line that far inside the given edges."""
    q = np.array(quad, float); centre = q.mean(0); lines = []
    offs = np.arange(-line[1], -line[0] + .01, .25) if line else np.arange(-reach, reach + .01, .25)
    for i in range(4):
        a, b = q[i], q[(i + 1) % 4]
        d = (b - a) / np.linalg.norm(b - a); n = np.array([d[1], -d[0]])
        if np.dot(n, (a + b) / 2 - centre) < 0: n = -n                       # normal points outwards
        pts = []
        for t in np.linspace(.08, .92, 90):
            p = a + (b - a) * t
            prof = sample(lum, p[0] + n[0] * offs, p[1] + n[1] * offs)
            if line:                                                        # darkest point, if clearly a line
                prof = np.convolve(prof, np.ones(3) / 3, mode="same"); k = int(np.argmin(prof[2:-2])) + 2
                if np.median(prof) - prof[k] > 25: pts.append(p + n * offs[k])
                continue
            prof = np.convolve(prof, np.ones(5) / 5, mode="same")
            g = np.gradient(prof)[4:-4]                                     # going outwards: paper -> border
            k = int(np.argmin(g * -sign))
            if g[k] * sign > 1.2: pts.append(p + n * offs[4 + k])
        pts = np.array(pts)
        for _ in range(3):                                                  # line fit, dropping outliers
            c = pts.mean(0); _, _, vt = np.linalg.svd(pts - c); dirn = vt[0]; nor = np.array([-dirn[1], dirn[0]])
            r = (pts - c) @ nor; pts = pts[np.abs(r) < max(1.0, 2.5 * np.median(np.abs(r)))]
        lines.append((c, dirn))
    corners = []
    for i in range(4):                                                      # corner i = edge (i-1) x edge i
        (c1, d1), (c2, d2) = lines[i - 1], lines[i]
        t = np.linalg.solve(np.array([d1, -d2]).T, c2 - c1)
        corners.append(c1 + d1 * t[0])
    return np.array(corners)


def aspect(quad, w, h):
    """Width:height of the real rectangle behind a projected quad (principal point at the image centre)."""
    m1, m2, m4, m3 = [np.array([x - w / 2, y - h / 2, 1.0]) for x, y in quad]   # TL, TR, BR, BL
    k2 = np.dot(np.cross(m1, m4), m3) / np.dot(np.cross(m2, m4), m3)
    k3 = np.dot(np.cross(m1, m4), m2) / np.dot(np.cross(m3, m4), m2)
    n2, n3 = k2 * m2 - m1, k3 * m3 - m1
    f2 = -(n2[0] * n3[0] + n2[1] * n3[1]) / (n2[2] * n3[2])
    if f2 <= 0:                                                             # almost square-on: no perspective
        return float(np.hypot(*n2[:2]) / np.hypot(*n3[:2])), None
    A = np.diag([1 / f2, 1 / f2, 1])
    return float(np.sqrt((n2 @ A @ n2) / (n3 @ A @ n3))), float(np.sqrt(f2))


def coeffs(dst, src):
    """Perspective coefficients mapping output points to photo points, for Image.transform."""
    a = []
    for (x, y), (u, v) in zip(dst, src):
        a += [[x, y, 1, 0, 0, 0, -u * x, -u * y], [0, 0, 0, x, y, 1, -v * x, -v * y]]
    return np.linalg.solve(np.array(a, float), np.array(src, float).reshape(8)).tolist()


def blur(a, r):
    """Gaussian-ish blur (three box passes) of a float array, any number of channels."""
    k = max(1, int(round(r * 1.15))); out = a.astype(np.float32)
    for axis in (0, 1):
        for _ in range(3):
            pad = [(0, 0)] * out.ndim; pad[axis] = (k + 1, k)
            c = np.cumsum(np.pad(out, pad, mode="edge"), axis=axis, dtype=np.float64)
            n = c.shape[axis]
            out = ((np.take(c, range(2 * k + 1, n), axis=axis) - np.take(c, range(0, n - 2 * k - 1), axis=axis)) / (2 * k + 1)).astype(np.float32)
    return out


def clean(im):
    """Denoise colour, even out the light, neutralise the paper, set levels."""
    ycc = np.asarray(im.convert("YCbCr")).astype(np.float32)
    ycc[..., 1:] = blur(ycc[..., 1:], 2.2)                                  # chroma noise and JPEG blocks
    ycc[..., 0] = .35 * blur(ycc[..., 0], .8) + .65 * ycc[..., 0]           # a touch of luma smoothing
    a = np.asarray(Image.fromarray(np.clip(ycc, 0, 255).astype(np.uint8), "YCbCr").convert("RGB")).astype(np.float32) / 255

    # uneven light / glare: compare the local paper level with the whole sheet's, at very low frequency
    y = a @ np.array([.299, .587, .114], np.float32)
    small = Image.fromarray((y * 255).astype(np.uint8)).resize((y.shape[1] // 8, y.shape[0] // 8), Image.BILINEAR)
    small = np.asarray(small.filter(ImageFilter.MaxFilter(9))).astype(np.float32) / 255   # paper, not ink
    level = blur(small, max(small.shape) / 10)
    level = np.asarray(Image.fromarray(level).resize((y.shape[1], y.shape[0]), Image.BICUBIC))
    a = a * np.clip(np.median(level) / np.maximum(level, 1e-3), .85, 1.25)[..., None]

    # white balance from the bright, near-neutral paper
    mx, mn = a.max(2), a.min(2)
    paper = (mx > np.percentile(mx, 65)) & ((mx - mn) / np.maximum(mx, 1e-3) < .14)
    if paper.sum() > 1000:
        ref = a[paper].mean(0); a = a * (ref.mean() / ref) ** .85

    # levels: paper to near white, the darkest ink to deep (not crushed) black
    y = a @ np.array([.299, .587, .114], np.float32)
    lo, hi = np.percentile(y, .4), np.percentile(y, 99.2)
    a = (a - lo) / max(hi - lo, 1e-3) * (.975 - .045) + .045
    a = np.clip(a, 0, 1) ** 1.04                                            # slightly richer mid-tones
    return Image.fromarray((a * 255 + .5).astype(np.uint8))


report = []
for name, c in CERTS.items():
    im = ImageOps.exif_transpose(Image.open(IN / c["src"])).convert("RGB")
    lum = blur(np.asarray(im.convert("L")).astype(np.float32), 1.0)
    quad = refine(lum, c["corners"], sign=1 if c.get("edge") == "band" else -1)
    r, f = aspect(quad, im.width, im.height)                                # width / height of the paper
    paper = c.get("snap", True) and next((p for p, v in PAPERS.items() for vv in (v, 1 / v) if abs(r / vv - 1) < .03), None)
    if paper:
        r = PAPERS[paper] if r > 1 else 1 / PAPERS[paper]
    r = c.get("ratio", r)
    m = c.get("margin", 0)                                    # an even border of paper (negative: trim inwards)
    # flatten at 1.5x the photo's own resolution along the paper's longer side
    side = max(np.linalg.norm(quad[1] - quad[0]), np.linalg.norm(quad[2] - quad[1])) * 1.5
    W, H = (int(side), int(side / r)) if r >= 1 else (int(side * r), int(side))
    e = m * max(W, H); r = (W + 2 * e) / (H + 2 * e)
    box = [(e, e), (W + e, e), (W + e, H + e), (e, H + e)]
    W, H = int(W + 2 * e), int(H + 2 * e)
    if c.get("align") == "line":
        # square the printed frame line, and keep the narrowest paper margin found on each axis, so the crop
        # stays on the paper while the print is perfectly straight
        tmp = coeffs(box, [tuple(p) for p in quad])
        fwd = np.linalg.inv(np.append(tmp, 1).reshape(3, 3))                # photo -> output
        frame = refine(lum, quad, line=(4, 30))
        fo = np.array([(fwd @ [x, y, 1])[:2] / (fwd @ [x, y, 1])[2] for x, y in frame])
        mx = min(fo[0, 0], fo[3, 0], W - fo[1, 0], W - fo[2, 0]); my = min(fo[0, 1], fo[1, 1], H - fo[2, 1], H - fo[3, 1])
        fw, fh = W - 2 * mx, H - 2 * my
        box = [(mx, my), (mx + fw, my), (mx + fw, my + fh), (mx, my + fh)]
        quad = frame
    flat = im.transform((W, H), Image.PERSPECTIVE, coeffs(box, [tuple(p) for p in quad]), Image.BICUBIC)
    flat = clean(flat)
    # 4K: Lanczos up to 3840 on the long side, then sharpen at that scale
    big = (LONG, round(LONG / r)) if r >= 1 else (round(LONG * r), LONG)
    out = flat.resize(big, Image.LANCZOS)
    out = out.filter(ImageFilter.UnsharpMask(radius=3.2, percent=85, threshold=2))
    out = out.filter(ImageFilter.UnsharpMask(radius=1.0, percent=45, threshold=1))
    out.save(OUT / f"{name}-4k.jpg", quality=93, subsampling=0, optimize=True)
    report.append(f"{name}: corners {np.round(quad, 1).tolist()}  ratio {r:.4f} ({paper or 'as measured'})  focal {f and round(f)}  -> {big[0]}x{big[1]}")
print("\n".join(report))
