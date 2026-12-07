"use client";

// Storm clouds roll in from the left and right in three depths (back ones
// first), meet over a matching fog, and hold while the scene underneath is
// swapped. Then the camera pushes through: every cloud swells and flies off
// outward, the front ones fastest, as if we passed right through them. The
// whole curtain also scales up slowly the entire time.
//
// The cloud images are /images/storm-1..5.webp, trimmed and compressed copies of
// public/images/new clouds/1..5.png (kept there as the originals).
//
// Plain <img> on purpose: these are pre-compressed WebP layers whose size and
// position come entirely from CSS and GSAP, so next/image adds nothing here.
/* eslint-disable @next/next/no-img-element */

import { useEffect, useImperativeHandle, useRef, type Ref } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";

gsap.registerPlugin(useGSAP);

// Seconds.
const CLOSE = 2.6;
const HOLD = 0.9;
const OPEN = 2.8;

// Where each cloud sits when the screen is covered: centre as % of the
// viewport, width as a share of max(100vw, 120vh), which image (1-5), and
// depth from 0 (far back) to 1 (right in front of the camera). Listed back to
// front, which is also the paint order.
const clouds = [
  { cx: 22, cy: 28, w: 0.8, img: 1, depth: 0.15 },
  { cx: 78, cy: 24, w: 0.8, img: 2, depth: 0.15 },
  { cx: 20, cy: 76, w: 0.85, img: 3, depth: 0.2 },
  { cx: 80, cy: 74, w: 0.85, img: 5, depth: 0.2 },
  { cx: 12, cy: 50, w: 0.7, img: 2, depth: 0.45 },
  { cx: 88, cy: 52, w: 0.7, img: 3, depth: 0.45 },
  { cx: 36, cy: 52, w: 0.85, img: 4, depth: 0.55 },
  { cx: 64, cy: 48, w: 0.85, img: 1, depth: 0.55 },
  { cx: 30, cy: 12, w: 0.9, img: 5, depth: 0.8 },
  { cx: 70, cy: 10, w: 0.9, img: 3, depth: 0.8 },
  { cx: 36, cy: 92, w: 0.95, img: 1, depth: 0.9 },
  { cx: 66, cy: 90, w: 0.95, img: 4, depth: 0.9 },
];

export type CurtainHandle = {
  /** Cover the screen, run `swap` while covered, then part. `onOpen` fires as the clouds start parting. */
  transition: (swap: () => void, onOpen?: () => void) => Promise<void>;
};

export default function CloudCurtain({ ref }: { ref?: Ref<CurtainHandle> }) {
  const root = useRef<HTMLDivElement>(null);
  const timeline = useRef<gsap.core.Timeline | null>(null);

  // Each cloud's start offset: just past its own side of the screen.
  function offscreen(i: number) {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const c = clouds[i];
    const width = c.w * Math.max(vw, 1.2 * vh);
    const fromLeft = c.cx < 50;
    const distance = (fromLeft ? c.cx : 100 - c.cx) / 100 * vw + width / 2 + 0.05 * vw;
    return { x: fromLeft ? -distance : distance, y: (c.cy < 50 ? -0.06 : 0.06) * vh };
  }

  function toRest() {
    const q = gsap.utils.selector(root);
    gsap.set(q(".curtain-inner"), { scale: 1 });
    gsap.set(q(".curtain-fog"), { opacity: 0 });
    q(".storm").forEach((el, i) => {
      gsap.set(el, { xPercent: -50, yPercent: -50, ...offscreen(i), scale: 1, autoAlpha: 1 });
    });
    // Hidden at rest, so a later resize or phone rotation can never leave a
    // cloud stranded on screen.
    gsap.set(root.current, { pointerEvents: "none", autoAlpha: 0 });
  }

  function transition(swap: () => void, onOpen?: () => void) {
    return new Promise<void>((resolve) => {
      timeline.current?.kill();
      toRest();

      const q = gsap.utils.selector(root);
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const storms = q(".storm");
      const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

      const tl = gsap.timeline({
        onComplete: () => {
          toRest();
          resolve();
        },
      });
      timeline.current = tl;

      // Nothing underneath can be clicked mid-transition.
      tl.set(root.current, { pointerEvents: "auto", autoAlpha: 1 }, 0);

      // Slow camera push through the clouds for the whole sequence.
      tl.to(q(".curtain-inner"), { scale: 1.12, duration: CLOSE + HOLD + OPEN, ease: "none" }, 0);

      // --- Close: far clouds first, near ones last and fastest ---
      storms.forEach((el, i) => {
        const start = clouds[i].depth * 0.5;
        tl.to(el, { x: 0, y: 0, duration: CLOSE - start, ease: "power3.out" }, start);
      });
      tl.to(q(".curtain-fog"), { opacity: 1, duration: 1.2, ease: "sine.inOut" }, CLOSE - 1.2);

      // --- Covered: swap the scene while the clouds keep churning ---
      tl.addLabel("covered", CLOSE);
      tl.call(swap, undefined, "covered");
      storms.forEach((el, i) => {
        const drift = (clouds[i].cx < 50 ? 1 : -1) * (0.01 + clouds[i].depth * 0.02) * vw;
        tl.to(el, { x: drift, duration: HOLD + 0.8, ease: "sine.inOut" }, "covered");
      });

      // --- Part: push through, every cloud swelling and flying off outward ---
      tl.addLabel("open", CLOSE + HOLD);
      if (onOpen) tl.call(onOpen, undefined, "open");
      tl.to(q(".curtain-fog"), { opacity: 0, duration: 1.4, ease: "power1.out" }, "open");
      storms.forEach((el, i) => {
        const c = clouds[i];
        let dx = (c.cx - 50) / 50;
        const dy = (c.cy - 50) / 50;
        if (Math.abs(dx) < 0.2) dx = c.cx < 50 ? -0.2 : 0.2;
        const duration = OPEN * (1 - 0.25 * c.depth);
        tl.to(
          el,
          {
            x: dx * vw * (0.5 + 0.6 * c.depth),
            y: dy * vh * (0.35 + 0.45 * c.depth),
            scale: 1.5 + 1.3 * c.depth,
            duration,
            ease: "power2.in",
          },
          "open",
        );
        tl.to(el, { autoAlpha: 0, duration: duration * 0.5, ease: "power1.in" }, `open+=${duration * 0.5}`);
      });

      if (reduceMotion) tl.timeScale(3);
    });
  }

  // Everything starts hidden off-screen.
  useGSAP(() => toRest(), { scope: root });
  useEffect(() => () => void timeline.current?.kill(), []);

  useImperativeHandle(ref, () => ({ transition }));

  return (
    <div ref={root} aria-hidden className="curtain">
      <div className="curtain-inner">
        <div className="curtain-fog" />
        {clouds.map((c, i) => (
          <img
            key={i}
            src={`/images/storm-${c.img}.webp`}
            alt=""
            className="storm"
            style={{ left: `${c.cx}%`, top: `${c.cy}%`, width: `calc(${c.w} * max(100vw, 120vh))` }}
          />
        ))}
      </div>
    </div>
  );
}
