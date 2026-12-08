// Buckbeak as a cloud of points in 3D, for the Patronus chapter.
//
// Model space: the head points along +x, up is +y, his left wing is +z.
// One unit is roughly a third of his body length. Points are spread mostly
// over the surface of each part (with some inside), so the shape reads as
// a solid creature of light from any angle.
//
// Each point carries:
//   target  where it sits in the rest pose
//   info    [part, seed, size, born]
//           part: 0 body, 1 left wing, 2 right wing, 3 tail
//           seed: 0..1, for twinkle and drift
//           size: relative point size (eyes are bigger)
//           born: seconds after the cast when it leaves the wand
//   rig     [group, bone]  which bone moves it (see GROUP)
//           legs: bone 0 upper leg, 1 lower leg, 2 cannon/shank, 3 hoof/talons;
//           each bone turns about its joint in LEGS, carrying the ones below it
//           tail: bone is the strand's own phase, 0..1

export const PART = { body: 0, leftWing: 1, rightWing: 2, tail: 3 } as const;

/** Bone groups the shader animates. Legs are 1-4, in the order of LEGS. */
export const GROUP = { body: 0, head: 5, tail: 6 } as const;

/** Where the wings join the body; the shader flaps them about this point. */
export const SHOULDER = { x: 0.2, y: 0.28, z: 0.18 };

/** Where the tail joins the body; it swings about here. */
export const TAIL_ROOT = { x: -0.7, y: 0.13 };

/** Where the neck bends; the head nods about here. */
export const NECK = { x: 0.48, y: 0.18 };

type V = [number, number, number];

// Each leg's joints, hip/shoulder down to the fetlock/ankle, in the rest pose
// (legs a little tucked, as in flight). Front legs are an eagle's, hind a horse's.
const frontJoints = (z: number): V[] => [[0.42, -0.15, z], [0.52, -0.4, z], [0.64, -0.52, z], [0.7, -0.66, z]];
const hindJoints = (z: number): V[] => [[-0.45, -0.1, z], [-0.56, -0.38, z], [-0.74, -0.5, z], [-0.82, -0.68, z]];

/** Front left, front right, hind left, hind right. */
export const LEGS: V[][] = [frontJoints(0.12), frontJoints(-0.12), hindJoints(0.13), hindJoints(-0.13)];

export function buildBuckbeak(density = 1) {
  // Seeded so every visit gets the same creature.
  let s = 7;
  const rnd = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };

  const target: number[] = [];
  const info: number[] = [];
  const rig: number[] = [];
  // The bone the next points belong to.
  let group: number = GROUP.body;
  let bone = 0;

  const n = (count: number) => Math.max(4, Math.round(count * density));

  const push = (p: V, part: number, size = 1) => {
    target.push(p[0], p[1], p[2]);
    const late = part === PART.leftWing || part === PART.rightWing ? 0.5 : 0;
    info.push(part, rnd(), size * (0.7 + rnd() * 0.6), late + rnd() * 1.4);
    rig.push(group, bone);
  };

  // A random direction, and a radius that mostly hugs the surface.
  const dir = (): V => {
    const u = rnd() * 2 - 1;
    const a = rnd() * Math.PI * 2;
    const r = Math.sqrt(1 - u * u);
    return [r * Math.cos(a), u, r * Math.sin(a)];
  };
  const shell = () => (rnd() < 0.85 ? 0.9 + rnd() * 0.1 : Math.cbrt(rnd()));

  const ellipsoid = (count: number, c: V, r: V, part = 0, size = 1) => {
    for (let i = 0; i < n(count); i++) {
      const d = dir();
      const k = shell();
      push([c[0] + d[0] * r[0] * k, c[1] + d[1] * r[1] * k, c[2] + d[2] * r[2] * k], part, size);
    }
  };

  const sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const len = (a: V) => Math.hypot(a[0], a[1], a[2]);
  const lerp = (a: V, b: V, t: number): V => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const norm = (a: V): V => {
    const l = len(a) || 1;
    return [a[0] / l, a[1] / l, a[2] / l];
  };

  // A tapering tube through a chain of points (legs, neck, beak, wing bones).
  // With asBones, segment i of the chain is bone i.
  const limb = (count: number, pts: V[], radii: number[], part = 0, size = 1, asBones = false) => {
    const lengths = pts.slice(1).map((p, i) => len(sub(p, pts[i])));
    const total = lengths.reduce((a, b) => a + b, 0);
    lengths.forEach((l, i) => {
      if (asBones) bone = i;
      const a = pts[i];
      const b = pts[i + 1];
      const axis = norm(sub(b, a));
      const helper: V = Math.abs(axis[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
      const u = norm(cross(axis, helper));
      const v = cross(axis, u);
      const m = Math.round(n(count) * (l / total));
      for (let j = 0; j < m; j++) {
        const t = rnd();
        const c = lerp(a, b, t);
        const r = (radii[i] + (radii[i + 1] - radii[i]) * t) * shell();
        const ang = rnd() * Math.PI * 2;
        push(
          [
            c[0] + (u[0] * Math.cos(ang) + v[0] * Math.sin(ang)) * r,
            c[1] + (u[1] * Math.cos(ang) + v[1] * Math.sin(ang)) * r,
            c[2] + (u[2] * Math.cos(ang) + v[2] * Math.sin(ang)) * r,
          ],
          part,
          size,
        );
      }
    });
  };

  // A feather: a bright shaft with a vane that is widest a third of the way out.
  const feather = (count: number, base: V, tip: V, width: number, side: V, part: number, droop = 0) => {
    for (let i = 0; i < n(count); i++) {
      const t = rnd();
      const c = lerp(base, tip, t);
      c[1] -= droop * t * t;
      const vane = rnd() < 0.3 ? 0 : (rnd() * 2 - 1) * width * Math.sin(Math.PI * Math.min(1, t * 1.15));
      push([c[0] + side[0] * vane, c[1] + side[1] * vane + (rnd() - 0.5) * 0.012, c[2] + side[2] * vane], part);
    }
  };

  // ---- Body: horse barrel, feathered chest, haunches ----
  group = GROUP.body;
  bone = 0;
  ellipsoid(1400, [0, 0, 0], [0.55, 0.25, 0.23]);
  ellipsoid(700, [0.38, 0.02, 0], [0.27, 0.28, 0.24]);
  ellipsoid(800, [-0.42, 0.03, 0], [0.3, 0.29, 0.25]);

  // ---- Neck with a ruff of feathers, eagle head, beak, eyes, crest ----
  group = GROUP.head;
  limb(600, [[0.45, 0.12, 0], [0.62, 0.4, 0], [0.72, 0.62, 0]], [0.2, 0.15, 0.12]);
  for (let i = 0; i < 16; i++) {
    const t = i / 15;
    const root = lerp([0.5, 0.25, 0], [0.7, 0.62, 0], t);
    const a = rnd() * Math.PI * 2;
    const out: V = [root[0] - 0.12, root[1] + Math.cos(a) * 0.12, Math.sin(a) * 0.16];
    feather(14, root, out, 0.015, [0, 1, 0], PART.body);
  }
  ellipsoid(500, [0.82, 0.7, 0], [0.17, 0.13, 0.115]);
  limb(260, [[0.95, 0.71, 0], [1.06, 0.7, 0], [1.13, 0.65, 0], [1.15, 0.57, 0]], [0.07, 0.05, 0.03, 0.008]);
  limb(60, [[0.95, 0.64, 0], [1.05, 0.62, 0]], [0.05, 0.015]);
  for (const z of [0.088, -0.088]) ellipsoid(45, [0.9, 0.745, z], [0.022, 0.022, 0.015], PART.body, 1.9);
  for (let i = 0; i < 7; i++) {
    const z = (i - 3) * 0.025;
    feather(26, [0.74 - i * 0.005, 0.8, z], [0.52 - rnd() * 0.06, 0.9 + rnd() * 0.06, z * 2.2], 0.02, [0, 0, 1], PART.body);
  }

  // ---- Legs, each on its own bones ----
  LEGS.forEach((j, leg) => {
    group = leg + 1;
    const front = leg < 2;
    const z = j[0][2];
    if (front) {
      // An eagle's scaled leg, with three talons.
      limb(220, j, [0.08, 0.05, 0.035, 0.03], PART.body, 1, true);
      bone = 3;
      for (const dz of [-0.035, 0, 0.035]) {
        limb(22, [j[3], [0.79, -0.7, z + dz], [0.83, -0.66, z + dz * 1.2]], [0.016, 0.012, 0.004]);
      }
    } else {
      // A horse's leg, with a hoof below the fetlock.
      limb(300, j, [0.12, 0.07, 0.05, 0.045], PART.body, 1, true);
      bone = 3;
      ellipsoid(40, [-0.84, -0.72, z], [0.05, 0.035, 0.045]);
    }
  });

  // ---- Tail: a short dock, then a long fall of hair that fans out ----
  group = GROUP.tail;
  bone = 0.5;
  limb(70, [[TAIL_ROOT.x, TAIL_ROOT.y, 0], [-0.86, 0.1, 0]], [0.055, 0.035], PART.tail);
  for (let i = 0; i < 44; i++) {
    bone = rnd(); // each strand keeps its own phase, so the hair moves loosely
    const r = rnd();
    const dz = (rnd() - 0.5) * 0.22;
    const dy = (rnd() - 0.5) * 0.14;
    const a = lerp([TAIL_ROOT.x, TAIL_ROOT.y, 0], [-0.86, 0.1, 0], rnd());
    const b: V = [-1.02 - r * 0.06, 0.02 + dy, dz];
    const c: V = [-1.14 - r * 0.2, -0.44 - r * 0.16 + dy, dz * 2.4];
    for (let k = 0; k < n(34); k++) {
      const t = rnd();
      // A smooth curve: out from the dock, then falling away.
      const p = lerp(lerp(a, b, t), lerp(b, c, t), t);
      const loose = 0.012 + t * 0.03;
      push([p[0] + (rnd() - 0.5) * loose, p[1] + (rnd() - 0.5) * loose, p[2] + (rnd() - 0.5) * loose], PART.tail);
    }
  }

  // ---- Wings: built for the left side, mirrored for the right ----
  group = GROUP.body;
  bone = 0;
  for (const side of [1, -1]) {
    const part = side === 1 ? PART.leftWing : PART.rightWing;
    const m = (p: V): V => [p[0], p[1], p[2] * side];
    const S = m([SHOULDER.x, SHOULDER.y, SHOULDER.z]);
    const E = m([0.05, 0.36, 0.6]);
    const W = m([0.22, 0.4, 1.0]);
    const T = m([0.02, 0.42, 1.45]);

    // Leading edge: arm, forearm, hand.
    limb(350, [S, E, W, T], [0.06, 0.045, 0.03, 0.01], part);

    // Primaries fan out from the hand, longest at the tip.
    for (let i = 0; i < 10; i++) {
      const t = i / 9;
      const base = lerp(W, T, t);
      const d = norm([-1 + t * 0.65, 0, (0.15 + t * 0.85) * side]);
      const length = 0.55 + t * 0.2;
      const tip: V = [base[0] + d[0] * length, base[1] - 0.02, base[2] + d[2] * length];
      feather(70, base, tip, 0.045, norm(cross(d, [0, 1, 0])), part, 0.05);
    }

    // Secondaries hang back from the forearm and arm.
    for (let i = 0; i < 12; i++) {
      const t = i / 11;
      const base = t < 0.5 ? lerp(S, E, t * 2) : lerp(E, W, (t - 0.5) * 2);
      const length = 0.42 + rnd() * 0.08;
      const tip: V = [base[0] - length, base[1] - 0.03, base[2] + 0.04 * side];
      feather(55, base, tip, 0.05, [0, 0, 1], part, 0.04);
    }

    // Coverts: soft rows filling in behind the leading edge.
    for (let i = 0; i < n(700); i++) {
      const t = rnd();
      const edge = t < 0.33 ? lerp(S, E, t * 3) : t < 0.75 ? lerp(E, W, (t - 0.33) / 0.42) : lerp(W, T, (t - 0.75) / 0.25);
      const back = rnd() * (0.25 - Math.max(0, t - 0.75) * 0.6);
      push([edge[0] - back, edge[1] - back * 0.08 + (rnd() - 0.5) * 0.02, edge[2]], part);
    }
  }

  return {
    target: new Float32Array(target),
    info: new Float32Array(info),
    rig: new Float32Array(rig),
    count: target.length / 3,
  };
}
