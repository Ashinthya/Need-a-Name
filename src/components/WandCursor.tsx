"use client";

// Her cursor is a wand (public/images/wand-cursor.webp, cut from the
// "Ornate Gnarled Wood Wand" picture). The tip is the hotspot. It leans a
// little as it moves, glows softly, warms over anything she can press, and
// flares with sparks when she clicks. On touch screens there's no cursor, so a
// tap just leaves the same glow and sparks under her finger.

import { useEffect, useRef, useState } from "react";
import gsap from "gsap";

// Where the tip sits in the wand picture, as a fraction of its size.
const TIP = { x: 2.5 / 320, y: 1.5 / 242 };
const WIDTH = 112; // CSS px on screen
const PRESSABLE = 'button, a, input, textarea, select, label, [role="button"], .memory-candle';

export default function WandCursor() {
  const wand = useRef<HTMLDivElement>(null);
  const sparks = useRef<HTMLDivElement>(null);
  const [fine, setFine] = useState(false);

  // A real mouse or trackpad gets the wand; touch screens keep their own taps.
  useEffect(() => {
    const mq = window.matchMedia("(hover: hover) and (pointer: fine)");
    const update = () => setFine(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle("wand-cursor", fine);
    return () => document.documentElement.classList.remove("wand-cursor");
  }, [fine]);

  useEffect(() => {
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const pos = { x: -200, y: -200, lastX: -200, tilt: 0, shown: false };
    let raf = 0;

    function place() {
      const el = wand.current;
      if (!el) return;
      el.style.transform = `translate3d(${pos.x}px, ${pos.y}px, 0) rotate(${pos.tilt}deg)`;
    }

    // The lean follows how fast she moves sideways, then eases back.
    function tick() {
      raf = requestAnimationFrame(tick);
      const vx = pos.x - pos.lastX;
      pos.lastX = pos.x;
      const target = still ? 0 : Math.max(-14, Math.min(14, vx * 0.6));
      pos.tilt += (target - pos.tilt) * 0.12;
      place();
    }

    function burst(x: number, y: number) {
      const box = sparks.current;
      if (!box) return;
      const ring = document.createElement("span");
      ring.className = "wand-ring";
      ring.style.left = `${x}px`;
      ring.style.top = `${y}px`;
      box.appendChild(ring);
      gsap.fromTo(ring, { scale: 0.2, autoAlpha: 0.9 }, { scale: 1, autoAlpha: 0, duration: 0.7, ease: "power2.out", onComplete: () => ring.remove() });
      if (still) return;
      for (let i = 0; i < 12; i++) {
        const s = document.createElement("span");
        s.className = i % 3 === 0 ? "wand-spark is-white" : "wand-spark";
        s.style.left = `${x}px`;
        s.style.top = `${y}px`;
        box.appendChild(s);
        const angle = Math.random() * Math.PI * 2;
        const dist = 24 + Math.random() * 46;
        gsap.fromTo(
          s,
          { x: 0, y: 0, scale: 1, autoAlpha: 1 },
          {
            x: Math.cos(angle) * dist,
            y: Math.sin(angle) * dist + 18, // they drift down as they fade
            scale: 0,
            autoAlpha: 0,
            duration: 0.6 + Math.random() * 0.5,
            ease: "power2.out",
            onComplete: () => s.remove(),
          },
        );
      }
    }

    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" && e.pointerType !== "pen") return;
      pos.x = e.clientX;
      pos.y = e.clientY;
      if (!pos.shown) {
        pos.shown = true;
        pos.lastX = pos.x;
        wand.current?.classList.add("is-shown");
      }
      const over = (e.target as Element | null)?.closest?.(PRESSABLE);
      wand.current?.classList.toggle("is-over", Boolean(over));
    };

    const onDown = (e: PointerEvent) => {
      if (e.pointerType === "mouse" || e.pointerType === "pen") {
        wand.current?.classList.add("is-casting");
      }
      burst(e.clientX, e.clientY);
    };

    const onUp = () => wand.current?.classList.remove("is-casting");

    const onLeave = (e: MouseEvent) => {
      if (e.relatedTarget) return;
      pos.shown = false;
      wand.current?.classList.remove("is-shown");
    };

    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerdown", onDown, { passive: true });
    window.addEventListener("pointerup", onUp, { passive: true });
    window.addEventListener("pointercancel", onUp, { passive: true });
    document.addEventListener("mouseout", onLeave);
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      document.removeEventListener("mouseout", onLeave);
    };
  }, []);

  return (
    <div className="wand-layer" aria-hidden>
      <div ref={sparks} className="wand-sparks" />
      {fine && (
        <div ref={wand} className="wand">
          {/* eslint-disable-next-line @next/next/no-img-element -- a tiny fixed cursor image */}
          <img
            src="/images/wand-cursor.webp"
            alt=""
            draggable={false}
            className="wand-img"
            style={{ width: WIDTH, left: -TIP.x * WIDTH, top: -TIP.y * WIDTH * (242 / 320) }}
          />
          <span className="wand-tip" />
        </div>
      )}
    </div>
  );
}
