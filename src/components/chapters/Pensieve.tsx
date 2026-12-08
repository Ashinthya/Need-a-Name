"use client";

// Chapter 3: the Pensieve. A stone basin of swirling silver. She leans in, the
// camera dives into the liquid, and memories play one at a time in a silver
// haze. Rising out leads on to the next chapter.

import { useRef, useState } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { content } from "@/content";
import type { Origin } from "../Experience";
import { Photo, prefersReducedMotion } from "./shared";

gsap.registerPlugin(useGSAP);

const { pensieve } = content;

type Mode = "basin" | "diving" | "memory" | "leaving";

export default function Pensieve({ onDone }: { onDone: (origin?: Origin) => void }) {
  const root = useRef<HTMLElement>(null);
  const [mode, setMode] = useState<Mode>("basin");
  const [index, setIndex] = useState(0);
  const memories = pensieve.memories;
  const last = index === memories.length - 1;

  // Entrance: the basin glows up out of the dark, then the words.
  useGSAP(
    () => {
      const tl = gsap.timeline({ defaults: { ease: "power3.out" } });
      tl.from(".pensieve-stage", { autoAlpha: 0, y: 40, duration: 1.8 }, 0.2);
      tl.from(".pensieve-head > *", { autoAlpha: 0, y: 14, duration: 1.2, stagger: 0.15 }, 0.9);
      tl.from(".pensieve-enter", { autoAlpha: 0, y: 14, duration: 1 }, 1.6);
    },
    { scope: root },
  );

  // Arriving inside: the silver flash clears to the first memory.
  useGSAP(
    () => {
      if (mode !== "memory") return;
      gsap.to(".pensieve-flash", { opacity: 0, duration: 1.4, ease: "power1.out" });
    },
    { scope: root, dependencies: [mode] },
  );

  // Each memory surfaces out of the haze.
  useGSAP(
    () => {
      if (mode !== "memory") return;
      gsap.fromTo(
        ".pensieve-memory",
        { autoAlpha: 0, scale: 1.05, filter: "blur(12px)" },
        { autoAlpha: 1, scale: 1, filter: "blur(0px)", duration: 1.6, ease: "power2.out", delay: index === 0 ? 0.5 : 0 },
      );
    },
    { scope: root, dependencies: [mode, index] },
  );

  function dive() {
    if (mode !== "basin") return;
    setMode("diving");
    const q = gsap.utils.selector(root);
    const liquid = q(".pensieve-liquid")[0] as HTMLElement | undefined;
    const stage = q(".pensieve-stage")[0] as HTMLElement | undefined;
    if (!liquid || !stage) return setMode("memory");

    // Zoom in on the centre of the liquid.
    const l = liquid.getBoundingClientRect();
    const s = stage.getBoundingClientRect();
    const ox = l.left + l.width / 2 - s.left;
    const oy = l.top + l.height / 2 - s.top;

    const tl = gsap.timeline({ onComplete: () => setMode("memory") });
    tl.to(q(".pensieve-head, .pensieve-enter"), { autoAlpha: 0, y: -12, duration: 0.6 }, 0);
    tl.to(liquid, { filter: "brightness(1.7)", duration: 1.6, ease: "power1.in" }, 0);
    tl.to(stage, { scale: 9, transformOrigin: `${ox}px ${oy}px`, duration: 2, ease: "power3.in" }, 0.2);
    tl.to(q(".pensieve-flash"), { opacity: 1, duration: 0.8, ease: "power1.in" }, 1.4);
    if (prefersReducedMotion()) tl.timeScale(3);
  }

  function next() {
    gsap.to(".pensieve-memory", {
      autoAlpha: 0,
      filter: "blur(12px)",
      scale: 0.97,
      duration: 0.9,
      ease: "power2.in",
      onComplete: () => setIndex((i) => i + 1),
    });
  }

  function leave() {
    setMode("leaving");
    const tl = gsap.timeline({ onComplete: () => onDone({ x: 50, y: 50 }) });
    tl.to(".pensieve-memory", { autoAlpha: 0, filter: "blur(14px)", scale: 0.9, duration: 1.1, ease: "power2.in" }, 0);
    tl.to(".pensieve-flash", { opacity: 1, duration: 1, ease: "power1.in" }, 0.4);
  }

  const inside = mode === "memory" || mode === "leaving";
  const memory = memories[index];

  return (
    <section ref={root} className={`pensieve-chapter ${inside ? "is-inside" : ""}`}>
      {!inside && (
        <>
          <header className="pensieve-head text-center">
            <p className="eyebrow-light">{pensieve.eyebrow}</p>
            <h1 className="font-display mt-3 text-balance text-3xl text-[#e3ebf7] sm:text-4xl">{pensieve.title}</h1>
          </header>

          <div className="pensieve-stage" aria-hidden>
            <div className="pensieve-wisps">
              <span />
              <span />
              <span />
            </div>
            <svg className="pensieve-basin" viewBox="0 0 400 260">
              <defs>
                <linearGradient id="stone" x1="0" x2="1">
                  <stop offset="0" stopColor="#2a2d36" />
                  <stop offset="0.45" stopColor="#5b606c" />
                  <stop offset="1" stopColor="#1c1e25" />
                </linearGradient>
                <linearGradient id="rim" x1="0" x2="0" y1="0" y2="1">
                  <stop offset="0" stopColor="#8a8f9b" />
                  <stop offset="1" stopColor="#3b3f4a" />
                </linearGradient>
              </defs>
              <path d="M12 62 Q 36 196 150 226 L 164 252 L 236 252 L 250 226 Q 364 196 388 62 Z" fill="url(#stone)" />
              <path d="M140 252 L 260 252 L 268 260 L 132 260 Z" fill="#23252d" />
              <ellipse cx="200" cy="60" rx="192" ry="42" fill="url(#rim)" />
              <ellipse cx="200" cy="60" rx="168" ry="31" fill="#0b0e16" />
              {/* Faint runes round the rim */}
              <text x="200" y="118" textAnchor="middle" className="pensieve-runes">
                ᚱ ᛖ ᛗ ᛖ ᛗ ᛒ ᛖ ᚱ · ᚨ ᛚ ᚹ ᚨ ᛃ ᛋ
              </text>
            </svg>
            <div className="pensieve-liquid">
              <span className="swirl" />
              <span className="swirl swirl-2" />
            </div>
          </div>

          <button type="button" className="pensieve-enter wax-button" onClick={dive} disabled={mode !== "basin"}>
            {pensieve.enterLabel}
          </button>
        </>
      )}

      {inside && (
        <div className="pensieve-inside">
          <div className="pensieve-motes" aria-hidden />
          <article key={index} className="pensieve-memory">
            <Photo src={memory.photo} className="pensieve-photo" />
            <h2 className="font-display mt-6 text-2xl text-[#eef3fb]">{memory.title}</h2>
            <p className="mt-3 text-[1.15rem] italic leading-relaxed text-[#d5deec]">{memory.text}</p>
            <div className="mt-8">
              {last ? (
                <button type="button" className="wax-button" onClick={leave} disabled={mode !== "memory"}>
                  {pensieve.leaveLabel}
                </button>
              ) : (
                <button type="button" className="wax-button" onClick={next}>
                  {pensieve.nextLabel}
                </button>
              )}
            </div>
          </article>
        </div>
      )}

      <div className="pensieve-flash" aria-hidden />
    </section>
  );
}
