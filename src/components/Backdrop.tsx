"use client";

// The painted background behind each scene. All three scenes stay mounted so
// their images are already loaded by the time the clouds part; only the active
// one is visible. Scenes change while the cloud curtain covers the screen.
//
//   opening  sky + castle cut-out, with mouse parallax and drifting fog
//   gate     the castle doors, torches flickering
//   letter   a Gryffindor desk by the window, candles flickering
//
// Plain <img> on purpose: these are pre-compressed WebP layers whose size and
// position come from CSS and GSAP, so next/image adds nothing here.
/* eslint-disable @next/next/no-img-element */

import { useRef } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";

gsap.registerPlugin(useGSAP);

export type Scene = "opening" | "gate" | "letter";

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

export default function Backdrop({ scene }: { scene: Scene }) {
  const root = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const q = gsap.utils.selector(root);
      const active = q(`[data-scene="${scene}"]`);
      gsap.set(active, { autoAlpha: 1 });

      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

      // The camera settles in as the clouds part, then keeps breathing slowly.
      const camera = q(`[data-scene="${scene}"] .scene-camera`);
      gsap
        .timeline()
        .fromTo(camera, { scale: 1.14 }, { scale: 1.02, duration: 9, ease: "power2.out" })
        .to(camera, { scale: 1.07, duration: 16, ease: "sine.inOut", yoyo: true, repeat: -1 });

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
            <img src="/images/bg-gate.webp" alt="" className="cover-img" />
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
