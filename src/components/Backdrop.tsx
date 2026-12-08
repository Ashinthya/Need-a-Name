"use client";

// The painted background behind each scene. All three scenes stay mounted so
// their images are already loaded by the time the clouds part; only the active
// one is visible. Scenes change while the cloud curtain covers the screen,
// except gate -> hall, where the camera walks up to the doors, they slide
// open and we go through them into the Great Hall (throughDoors below).
//
//   opening  sky + castle cut-out, with mouse parallax and drifting fog
//   gate     the castle doors: stone frame in front, the two door leaves
//            behind it as their own layers (they slide apart into the wall),
//            torches flickering
//   hall     the Great Hall, as rendered in Blender (the live 3D hall fades in over it)
//   map, pensieve, mirror, patronus   no painting; the chapter draws its own
//   letter   a Gryffindor desk by the window, candles flickering
//
// Plain <img> on purpose: these are pre-compressed WebP layers whose size and
// position come from CSS and GSAP, so next/image adds nothing here.
/* eslint-disable @next/next/no-img-element */

import { useEffect, useImperativeHandle, useRef, type Ref } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";

gsap.registerPlugin(useGSAP);

export type Scene = "opening" | "gate" | "hall" | "map" | "pensieve" | "mirror" | "patronus" | "letter";

export type BackdropHandle = {
  /** Three slow knocks from inside the doors. */
  knock: () => Promise<void>;
  /** The doors part a crack: candlelight, and someone standing in it. */
  crack: () => Promise<void>;
  /** The crack, in viewport pixels (where things come out of it). */
  crackPoint: () => { x: number; y: number } | null;
  /** Walk up to the gate, open the doors and pass through into the Great Hall. */
  throughDoors: () => Promise<void>;
};

// The doorway in the gate painting, as % of the painting (from split-gate.py).
// The two leaves split it down the middle.
const doorway = { left: 34.177, top: 21.403, width: 31.923, height: 61.792 };
const leftLeafShare = (15.941 / doorway.width) * 100;

// How the doors open: "slide" glides each leaf sideways into the wall behind
// the stone; "swing" turns them inward on their hinges.
const DOOR_OPENING: "slide" | "swing" = "slide";

// Flame positions, as % of the painting (the cover box keeps them pinned).
const torches = [
  { left: 12.6, top: 34.5, size: 26 },
  { left: 87.9, top: 34.5, size: 26 },
];
const candles = [
  { left: 17.2, top: 55, size: 14 },
  { left: 21.8, top: 61.5, size: 11 },
  { left: 42, top: 57.5, size: 11 },
  { left: 45.2, top: 57, size: 10 },
  { left: 51, top: 57, size: 13 },
  { left: 19.2, top: 42, size: 8 },
  { left: 96.8, top: 36.5, size: 9 },
];

// Centred on the flame with margins rather than a CSS translate, because GSAP
// owns the transform while it flickers. Margin % is of the container width,
// and so is the glow's size, so this stays exact.
function glowStyle({ left, top, size }: { left: number; top: number; size: number }) {
  return {
    left: `${left}%`,
    top: `${top}%`,
    width: `${size}%`,
    marginLeft: `${-size / 2}%`,
    marginTop: `${-size / 2}%`,
  };
}

// Dust shaken loose as the doors open, added to the doors timeline from `at`
// seconds. Particles are made here and live in `layer` (laid over the doorway,
// so they move with the camera); the caller clears them afterwards.
//   grit   falls from the arch, first near the seam, then wider as it parts
//   puffs  soft clouds rolling out along the floor where the doors scrape
//   motes  specks drifting up through the firelight
function addDust(tl: gsap.core.Timeline, layer: HTMLElement, at: number) {
  const W = layer.offsetWidth;
  const H = layer.offsetHeight;
  const rnd = gsap.utils.random;

  function particle(className: string, size: number, x: number, y: number) {
    const el = document.createElement("span");
    el.className = className;
    el.style.width = el.style.height = `${size}px`;
    layer.appendChild(el);
    gsap.set(el, { xPercent: -50, yPercent: -50, x, y, opacity: 0 });
    return el;
  }

  const GRIT = 55;
  for (let i = 0; i < GRIT; i++) {
    const progress = i / GRIT;
    const spread = 0.06 + 0.36 * progress;
    const el = particle("dust-grit", W * rnd(0.004, 0.011), W * (0.5 + rnd(-spread, spread)), H * rnd(0, 0.08));
    const start = at + 0.05 + progress * 1.9 + rnd(0, 0.15);
    const duration = rnd(1.8, 3.4);
    const peak = rnd(0.55, 0.9);
    tl.to(el, { y: `+=${H * rnd(0.35, 0.95)}`, duration, ease: "power1.in" }, start);
    tl.to(el, { x: `+=${W * rnd(-0.05, 0.05)}`, duration, ease: "sine.inOut" }, start);
    tl.to(el, { opacity: peak, duration: 0.25 }, start);
    tl.to(el, { opacity: 0, duration: duration * 0.45, ease: "power1.in" }, start + duration * 0.55);
  }

  const PUFFS = 16;
  for (let i = 0; i < PUFFS; i++) {
    const side = i % 2 ? 1 : -1;
    const el = particle("dust-puff", W * rnd(0.18, 0.36), W * (0.5 + side * rnd(0, 0.06)), H * rnd(0.9, 0.99));
    const start = at + 0.2 + rnd(0, 1.3);
    const duration = rnd(2.2, 3.2);
    tl.fromTo(
      el,
      { scale: 0.4 },
      {
        scale: rnd(1.3, 1.8),
        x: W * (0.5 + side * rnd(0.25, 0.65)),
        y: `-=${H * rnd(0.02, 0.12)}`,
        duration,
        ease: "power2.out",
      },
      start,
    );
    tl.to(el, { opacity: rnd(0.4, 0.65), duration: duration * 0.3, ease: "sine.out" }, start);
    tl.to(el, { opacity: 0, duration: duration * 0.6, ease: "sine.in" }, start + duration * 0.4);
  }

  const MOTES = 34;
  for (let i = 0; i < MOTES; i++) {
    const el = particle("dust-mote", W * rnd(0.003, 0.007), W * rnd(0.15, 0.85), H * rnd(0.2, 0.9));
    const start = at + 0.7 + rnd(0, 1.8);
    const duration = rnd(2, 3.5);
    tl.to(el, { y: `-=${H * rnd(0.05, 0.18)}`, x: `+=${W * rnd(-0.04, 0.04)}`, duration, ease: "sine.inOut" }, start);
    tl.to(el, { opacity: rnd(0.5, 1), duration: duration * 0.35 }, start);
    tl.to(el, { opacity: 0, duration: duration * 0.4 }, start + duration * 0.6);
  }
}

export default function Backdrop({ scene, ref }: { scene: Scene; ref?: Ref<BackdropHandle> }) {
  const root = useRef<HTMLDivElement>(null);
  const doorsTimeline = useRef<gsap.core.Timeline | null>(null);
  useEffect(() => () => void doorsTimeline.current?.kill(), []);

  const still = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function knock() {
    return new Promise<void>((resolve) => {
      const q = gsap.utils.selector(root);
      const leaves = q(".door");
      const camera = q('[data-scene="gate"] .scene-camera')[0];
      const dust = q(".dust")[0] as HTMLElement | undefined;
      if (!leaves.length || still()) return resolve();
      const tl = gsap.timeline({ onComplete: resolve });
      // Each blow shudders the leaves towards us, jolts the view a hair and
      // shakes a little grit down from the arch.
      [0, 0.62, 1.24].forEach((at) => {
        tl.fromTo(leaves, { scale: 1 }, { scale: 1.014, duration: 0.07, yoyo: true, repeat: 1, ease: "power2.out" }, at);
        if (camera) tl.to(camera, { y: "+=2", duration: 0.05, yoyo: true, repeat: 1, ease: "power1.out" }, at);
        if (dust) {
          const W = dust.offsetWidth;
          const H = dust.offsetHeight;
          for (let i = 0; i < 6; i++) {
            const el = document.createElement("span");
            el.className = "dust-grit";
            el.style.width = el.style.height = `${W * gsap.utils.random(0.004, 0.009)}px`;
            dust.appendChild(el);
            gsap.set(el, { xPercent: -50, yPercent: -50, x: W * gsap.utils.random(0.42, 0.58), y: H * 0.02, opacity: 0 });
            const d = gsap.utils.random(1.2, 2);
            tl.to(el, { opacity: 0.8, duration: 0.1 }, at + 0.05);
            tl.to(el, { y: `+=${H * gsap.utils.random(0.3, 0.6)}`, duration: d, ease: "power1.in" }, at + 0.05);
            tl.to(el, { opacity: 0, duration: d * 0.4, onComplete: () => el.remove() }, at + 0.05 + d * 0.6);
          }
        }
      });
      tl.to({}, { duration: 0.5 });
    });
  }

  function crack() {
    return new Promise<void>((resolve) => {
      const q = gsap.utils.selector(root);
      const tl = gsap.timeline({ onComplete: resolve });
      if (still()) tl.timeScale(3);
      tl.to(q(".door-left"), { xPercent: -6, duration: 1.8, ease: "power2.inOut" }, 0);
      tl.to(q(".door-right"), { xPercent: 6, duration: 1.8, ease: "power2.inOut" }, 0.08);
      tl.to(q(".doorway-glow"), { opacity: 0.55, duration: 1.6, ease: "sine.out" }, 0.2);
      tl.to(q(".crack-figure"), { opacity: 1, duration: 1.2, ease: "sine.inOut" }, 0.9);
      // Spectacles catch the light, once.
      tl.to(q(".crack-glint"), { opacity: 1, duration: 0.14, stagger: 0.05, ease: "power2.out" }, 1.7);
      tl.to(q(".crack-glint"), { opacity: 0.15, duration: 0.9, ease: "sine.inOut" }, 1.95);
    });
  }

  function crackPoint() {
    const doors = root.current?.querySelector(".doors");
    if (!doors) return null;
    const r = doors.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height * 0.45 };
  }

  function throughDoors() {
    return new Promise<void>((resolve) => {
      const q = gsap.utils.selector(root);
      const gateScene = q('[data-scene="gate"]');
      const camera = q('[data-scene="gate"] .scene-camera')[0];
      const doors = q(".doors")[0];
      const hallScene = q('[data-scene="hall"]');
      const hallCamera = q('[data-scene="hall"] .scene-camera');
      if (!camera || !doors) return resolve();

      // Take the camera over from its slow breathing.
      gsap.killTweensOf(camera);
      const s0 = Number(gsap.getProperty(camera, "scale")) || 1;
      const x0 = Number(gsap.getProperty(camera, "x")) || 0;
      const y0 = Number(gsap.getProperty(camera, "y")) || 0;

      // Where the doorway is relative to the screen centre, unscaled, so the
      // camera can be aimed straight at it while it moves in.
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const r = doors.getBoundingClientRect();
      const dx = (r.left + r.width / 2 - vw / 2 - x0) / s0;
      const dy = (r.top + r.height * 0.55 - vh / 2 - y0) / s0;
      const doorHeight = r.height / s0;
      const near = Math.max(s0 * 1.3, (0.95 * vh) / doorHeight); // doors fill the view
      const through = (3.4 * vh) / doorHeight; // the doorway is past the camera

      const dust = q(".dust")[0];
      const tl = gsap.timeline({
        onComplete: () => {
          dust?.replaceChildren();
          resolve();
        },
      });
      doorsTimeline.current = tl;

      // The Great Hall waits behind the gate, seen far off through the doorway.
      tl.set(hallScene, { autoAlpha: 1 }, 0);
      tl.set(hallCamera, { scale: 1.5 }, 0);

      // Walk up to the doors, never quite stopping while they open.
      tl.to(camera, { scale: near, x: -near * dx, y: -near * dy, duration: 3.2, ease: "power1.inOut" }, 0);

      // They open and warm light spills out. Sliding, the heavy leaves start
      // slowly and glide into the wall behind the stone.
      if (DOOR_OPENING === "slide") {
        tl.to(q(".door-left"), { xPercent: -104, filter: "brightness(0.7)", duration: 2.8, ease: "power3.inOut" }, 1.1);
        tl.to(q(".door-right"), { xPercent: 104, filter: "brightness(0.7)", duration: 2.8, ease: "power3.inOut" }, 1.25);
      } else {
        tl.to(q(".door-left"), { rotationY: 84, filter: "brightness(0.45)", duration: 2.8, ease: "power2.inOut" }, 1.1);
        tl.to(q(".door-right"), { rotationY: -84, filter: "brightness(0.45)", duration: 2.8, ease: "power2.inOut" }, 1.2);
      }
      tl.to(q(".doorway-glow"), { opacity: 1, duration: 1.6, ease: "sine.out" }, 1.3);
      // Whoever stood in the crack has stepped back into the light.
      tl.to(q(".crack-figure, .crack-glint"), { opacity: 0, duration: 0.8 }, 0.6);
      if (dust && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) addDust(tl, dust, 1.1);
      // The doors are a little further back than the stone, so they recede more.
      tl.to(doors, { scale: 0.9, duration: 3, ease: "power1.inOut" }, 1.3);

      // Then straight through the doorway.
      tl.to(camera, { scale: through, x: -through * dx, y: -through * dy, duration: 2.6, ease: "power2.in" }, 3.2);
      tl.to(q(".doorway-glow"), { opacity: 0.4, duration: 1.4 }, 3.8);
      // Lands at exactly the 3D camera's first frame, so the live hall can take over.
      tl.to(hallCamera, { scale: 1, duration: 4.2, ease: "power2.inOut" }, 1.4);
      // The stone has slid past the edges by now; let the last of it go.
      tl.to(gateScene, { autoAlpha: 0, duration: 0.5, ease: "power1.in" }, 5.3);

      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) tl.timeScale(3);
    });
  }

  useImperativeHandle(ref, () => ({ knock, crack, crackPoint, throughDoors }));

  useGSAP(
    () => {
      const q = gsap.utils.selector(root);
      const active = q(`[data-scene="${scene}"]`);
      gsap.set(active, { autoAlpha: 1 });

      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      // The hall's still holds its frame; the 3D hall takes the camera from here.
      if (scene === "hall") return;

      // The camera settles in as the clouds part, then keeps breathing slowly.
      // Arriving through the doors, it carries on from where that left it.
      const camera = q(`[data-scene="${scene}"] .scene-camera`);
      const arrived = Number(gsap.getProperty(camera[0], "scale")) !== 1;
      const intro = gsap.timeline();
      if (arrived) intro.to(camera, { scale: 1.02, duration: 4, ease: "power2.out" });
      else intro.fromTo(camera, { scale: 1.14 }, { scale: 1.02, duration: 9, ease: "power2.out" });
      intro.to(camera, { scale: 1.07, duration: 16, ease: "sine.inOut", yoyo: true, repeat: -1 });

      // Every flame flickers on its own random rhythm.
      q(`[data-scene="${scene}"] .flame-glow`).forEach((glow) => {
        gsap.to(glow, {
          opacity: "random(0.55, 1)",
          scale: "random(0.9, 1.12)",
          duration: "random(0.08, 0.3)",
          ease: "sine.inOut",
          repeat: -1,
          repeatRefresh: true,
        });
      });

      if (scene !== "opening") return;

      // Layers further away move less, so the castle stands out from the sky.
      const layers = [
        { el: q(".px-sky"), depth: 10 },
        { el: q(".px-castle"), depth: 26 },
        { el: q(".px-fog"), depth: 44 },
      ].map(({ el, depth }) => ({
        depth,
        x: gsap.quickTo(el, "x", { duration: 1.6, ease: "power3.out" }),
        y: gsap.quickTo(el, "y", { duration: 1.6, ease: "power3.out" }),
      }));

      const onMove = (e: PointerEvent) => {
        const nx = e.clientX / window.innerWidth - 0.5;
        const ny = e.clientY / window.innerHeight - 0.5;
        for (const l of layers) {
          l.x(-nx * l.depth);
          l.y(-ny * l.depth * 0.6);
        }
      };
      window.addEventListener("pointermove", onMove);
      return () => window.removeEventListener("pointermove", onMove);
    },
    { scope: root, dependencies: [scene], revertOnUpdate: true },
  );

  return (
    <div ref={root} aria-hidden className="backdrop">
      <div data-scene="opening" className="scene">
        <div className="scene-camera">
          {/* Parallax moves these wrappers, never the positioned layers inside. */}
          <div className="px-layer px-sky">
            <div className="cover-box">
              <img src="/images/layer-sky.webp" alt="" className="cover-img" />
            </div>
          </div>
          <div className="px-layer px-castle">
            <img src="/images/layer-castle.webp" alt="" className="castle" />
          </div>
          <div className="px-layer px-fog">
            <div className="fog fog-back" />
            <div className="fog fog-front" />
          </div>
        </div>
      </div>

      <div data-scene="gate" className="scene">
        <div className="scene-camera">
          <div className="cover-box">
            <div
              className="doors"
              style={{
                left: `${doorway.left}%`,
                top: `${doorway.top}%`,
                width: `${doorway.width}%`,
                height: `${doorway.height}%`,
              }}
            >
              <div className="doorway-glow" />
              {/* Someone in the crack: a shadow against the candlelight, and
                  the glint of square spectacles. Never more than that. */}
              <div className="crack-figure" />
              <span className="crack-glint" style={{ left: "48.7%" }} />
              <span className="crack-glint" style={{ left: "51.3%" }} />
              <img
                src="/images/door-left.webp"
                alt=""
                className="door door-left"
                style={{ left: 0, width: `${leftLeafShare}%` }}
              />
              <img
                src="/images/door-right.webp"
                alt=""
                className="door door-right"
                style={{ right: 0, width: `${100 - leftLeafShare}%` }}
              />
            </div>
            <img src="/images/gate-frame.webp" alt="" className="cover-img gate-frame" />
            {/* Dust from the doors opening (filled in by addDust). */}
            <div
              className="dust"
              style={{
                left: `${doorway.left}%`,
                top: `${doorway.top}%`,
                width: `${doorway.width}%`,
                height: `${doorway.height}%`,
              }}
            />
            {torches.map((t, i) => (
              <span
                key={i}
                className="flame-glow"
                style={glowStyle(t)}
              />
            ))}
          </div>
        </div>
      </div>

      <div data-scene="hall" className="scene">
        <div className="scene-camera">
          {/* The real hall, rendered in Blender from where the 3D camera starts
              its walk in, so the live scene can take over without a jump. */}
          <picture>
            <source media="(max-aspect-ratio: 4/5)" srcSet="/images/hall-entry-tall.webp" />
            <img src="/images/hall-entry-wide.webp" alt="" className="hall-still" />
          </picture>
        </div>
      </div>

      <div data-scene="letter" className="scene">
        <div className="scene-camera">
          <div className="cover-box">
            <img src="/images/bg-desk.webp" alt="" className="cover-img" />
            {candles.map((c, i) => (
              <span
                key={i}
                className="flame-glow"
                style={glowStyle(c)}
              />
            ))}
          </div>
        </div>
      </div>

      <div className="backdrop-shade" />
    </div>
  );
}
