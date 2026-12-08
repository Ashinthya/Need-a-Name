"""Split the gate painting into a frame (doorway cut out) and two door leaves.

usage: python -I split-gate.py bg-gate.jpg OUT_DIR

Prints each door's box as % of the painting, for Backdrop.tsx.
"""
import sys
import numpy as np
from PIL import Image, ImageFilter

src, out = sys.argv[1:3]
im = Image.open(src).convert("RGB")
W, H = im.size

# Doorway outline in source pixels, read off the painting: straight sides up
# to the spring line, then a full rounded arch to the apex.
CX, LEFT, RIGHT = 1267, 874, 1660
SPRING, APEX, BOTTOM = 700, 373, 1400
RX, RY, P = (RIGHT - LEFT) / 2, SPRING - APEX, 2.5

SS = 2  # supersample for smooth edges
ys, xs = np.mgrid[0 : H * SS, 0 : W * SS].astype(np.float32) / SS


def doorway(grow):
    dx = np.abs(xs - CX)
    dy = np.clip(SPRING - ys, 0, None)
    half = (RX + grow) * np.clip(1 - (dy / (RY + grow)) ** P, 0, 1) ** (1 / P)
    return (dx <= half) & (ys <= BOTTOM + grow) & (ys >= APEX - grow)


def to_alpha(mask):
    a = Image.fromarray((mask * 255).astype(np.uint8)).resize((W, H), Image.LANCZOS)
    return a.filter(ImageFilter.GaussianBlur(0.8))


rgb = np.array(im)
# Frame: everything except the doorway.
hole = to_alpha(doorway(0))
frame = np.dstack([rgb, 255 - np.array(hole)])
Image.fromarray(frame, "RGBA").save(f"{out}/gate-frame.png")

# Doors: slightly bigger than the hole, so no gap shows round the edge (the
# extra is hidden behind the frame while they are shut).
GROW = 10
leaf = np.array(to_alpha(doorway(GROW)))
top, bottom = int(APEX - GROW), int(BOTTOM + GROW) + 1
for name, x0, x1 in (("left", int(LEFT - GROW), CX), ("right", CX, int(RIGHT + GROW) + 1)):
    a = leaf[top:bottom, x0:x1]
    door = np.dstack([rgb[top:bottom, x0:x1], a])
    Image.fromarray(door, "RGBA").save(f"{out}/door-{name}.png")
    print(
        f"{name}: left {x0 / W * 100:.3f}%  top {top / H * 100:.3f}%  "
        f"width {(x1 - x0) / W * 100:.3f}%  height {(bottom - top) / H * 100:.3f}%"
    )
