"""Cut a dark cloud out of a white background.

usage: python -I cloudcut.py IN.jpg OUT.png

Alpha comes from how far each pixel is from white. The light highlights inside
the cloud would come out see-through that way, so a blurred copy of the alpha
fills the interior back in.
"""
import sys
import numpy as np
from PIL import Image, ImageFilter

src, dst = sys.argv[1:3]
px = np.array(Image.open(src).convert("RGB")).astype(np.float32)

WHITE = 245.0  # at or above this counts as background (also drops faint marks)
SOLID = 110.0  # at or below this is fully opaque
brightest = px.max(axis=2)
alpha = np.clip((WHITE - brightest) / (WHITE - SOLID), 0, 1)

# Fill the interior: where the surroundings are mostly cloud, it is cloud.
blur = np.array(
    Image.fromarray((alpha * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(40))
).astype(np.float32) / 255
interior = np.clip((blur - 0.8) / 0.15, 0, 1)
alpha = np.maximum(alpha, interior)
alpha[alpha < 0.03] = 0

# Keep each pixel's own colour. Un-mixing it from the white made the bright
# cloud tops come out as dark blue veins. Only the faint edge pixels, which
# are mostly white, fade toward the cloud's average tone so there is no halo.
tone = px[alpha > 0.95].mean(axis=0)
trust = np.clip((alpha - 0.1) / 0.6, 0, 1)[..., None]
rgb = tone * (1 - trust) + px * trust
# Feather the edge slightly so overlapping clouds blend instead of outlining.
alpha = np.array(
    Image.fromarray((alpha * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(4))
).astype(np.float32) / 255
alpha = alpha ** 1.25
rgb[alpha == 0] = 0

ys, xs = np.nonzero(alpha > 0.02)
pad = 12
y0, y1 = max(ys.min() - pad, 0), min(ys.max() + pad, px.shape[0])
x0, x1 = max(xs.min() - pad, 0), min(xs.max() + pad, px.shape[1])
out = np.dstack([rgb, alpha * 255])[y0:y1, x0:x1].astype(np.uint8)
Image.fromarray(out, "RGBA").save(dst)
print(dst, out.shape[1], "x", out.shape[0])
