"use client";

// A soft-edged wash that spreads out from a point until it covers the screen,
// holds while the scene underneath is swapped, then fades away to reveal the
// next one. The mode sets its colour: spilled ink, silver Pensieve mist,
// Patronus light, or plain darkness.

import { useEffect, useImperativeHandle, useRef, type Ref } from "react";
import gsap from "gsap";

export type VeilMode = "ink" | "mist" | "light" | "dark";

export type VeilHandle = {
  /**
   * Cover the screen from `origin` (viewport %, default centre), run `swap`,
   * then fade out. `onOpen` fires as it starts fading.
   */
  transition: (
    mode: VeilMode,
    swap: () => void,
    onOpen?: () => void,
    origin?: { x: number; y: number },
  ) => Promise<void>;
};

const SPREAD = 1.7;
const HOLD = 0.6;
const FADE = 1.6;

export default function Veil({ ref }: { ref?: Ref<VeilHandle> }) {
  const root = useRef<HTMLDivElement>(null);
  const timeline = useRef<gsap.core.Timeline | null>(null);
  useEffect(() => () => void timeline.current?.kill(), []);

  function transition(
    mode: VeilMode,
    swap: () => void,
    onOpen?: () => void,
    origin = { x: 50, y: 50 },
  ) {
    return new Promise<void>((resolve) => {
      const el = root.current;
      if (!el) {
        swap();
        onOpen?.();
        return resolve();
      }
      timeline.current?.kill();
      el.dataset.mode = mode;

      const tl = gsap.timeline({
        onComplete: () => {
          gsap.set(el, { autoAlpha: 0, pointerEvents: "none" });
          resolve();
        },
      });
      timeline.current = tl;

      tl.set(el, { autoAlpha: 1, opacity: 1, pointerEvents: "auto", "--x": `${origin.x}%`, "--y": `${origin.y}%`, "--r": "0%" }, 0);
      tl.to(el, { "--r": "170%", duration: SPREAD, ease: "power2.in" }, 0);
      tl.call(swap, undefined, SPREAD);
      if (onOpen) tl.call(onOpen, undefined, SPREAD + HOLD);
      tl.to(el, { opacity: 0, duration: FADE, ease: "power1.inOut" }, SPREAD + HOLD);

      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) tl.timeScale(3);
    });
  }

  useImperativeHandle(ref, () => ({ transition }));

  return <div ref={root} aria-hidden className="veil" />;
}
