"use client";

// Chapter 1: the Great Hall. Unlit candles float under the enchanted ceiling;
// tapping one lights it and brings its memory down (a photo and a line). When
// every candle is burning, the way on opens.

import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { content } from "@/content";
import type { Origin } from "../Experience";
import { Photo, originOf } from "./shared";

gsap.registerPlugin(useGSAP);

// The 3D hall loads in the background; until it's ready (or if WebGL isn't
// there) the painted hall and the CSS candles stand in.
const HallScene = dynamic(() => import("./HallScene"), { ssr: false });

const { hall } = content;

// Where the memory candles float, as % of the candle area. Enough for eight.
const SLOTS = [
  { left: 13, top: 58 },
  { left: 28, top: 26 },
  { left: 43, top: 56 },
  { left: 57, top: 24 },
  { left: 72, top: 54 },
  { left: 87, top: 28 },
  { left: 33, top: 86 },
  { left: 67, top: 86 },
];

export default function GreatHall({ onDone }: { onDone: (origin?: Origin) => void }) {
  const root = useRef<HTMLElement>(null);
  const card = useRef<HTMLDivElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const [lit, setLit] = useState<Set<number>>(() => new Set());
  const [open, setOpen] = useState<number | null>(null);
  const [three, setThree] = useState<"loading" | "ready" | "failed">("loading");
  const anchors = useRef<(HTMLButtonElement | null)[]>([]);
  const memories = hall.memories.slice(0, SLOTS.length);
  const allLit = lit.size === memories.length;
  const finished = allLit && open === null;

  // Entrance: title, then the candles drift in one by one.
  useGSAP(
    () => {
      const tl = gsap.timeline({ defaults: { ease: "power3.out" } });
      tl.from(".hall-head > *", { autoAlpha: 0, y: 16, duration: 1.2, stagger: 0.15 }, 0.4);
      tl.from(".memory-candle", { autoAlpha: 0, filter: "blur(6px)", duration: 1.6, stagger: 0.12 }, 0.8);
    },
    { scope: root },
  );

  // The memory card rises in when a candle is opened.
  useGSAP(
    () => {
      if (open === null || !card.current) return;
      gsap.fromTo(
        card.current,
        { autoAlpha: 0, y: 40, scale: 0.9, filter: "blur(8px)" },
        { autoAlpha: 1, y: 0, scale: 1, filter: "blur(0px)", duration: 0.9, ease: "power3.out" },
      );
      gsap.fromTo(".memory-overlay", { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.5 });
      closeButton.current?.focus();
    },
    { scope: root, dependencies: [open] },
  );

  // Once every candle burns, the closing line and the way on appear.
  useGSAP(
    () => {
      if (!finished) return;
      gsap.from(".hall-done > *", { autoAlpha: 0, y: 18, duration: 1.3, stagger: 0.25, ease: "power3.out", delay: 0.3 });
    },
    { scope: root, dependencies: [finished] },
  );

  function light(i: number) {
    setLit((prev) => new Set(prev).add(i));
    setOpen(i);
  }

  function close() {
    if (!card.current) return setOpen(null);
    gsap.to(card.current, {
      autoAlpha: 0,
      y: 30,
      scale: 0.94,
      duration: 0.5,
      ease: "power2.in",
      onComplete: () => setOpen(null),
    });
    gsap.to(".memory-overlay", { autoAlpha: 0, duration: 0.5 });
  }

  useEffect(() => {
    if (open === null) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const progress = hall.progress.replace("{lit}", String(lit.size)).replace("{total}", String(memories.length));

  return (
    <section ref={root} className={`hall-chapter ${allLit ? "all-lit" : ""} ${three === "ready" ? "is-3d" : ""}`}>
      {three !== "failed" && (
        <HallScene
          slots={SLOTS.slice(0, memories.length)}
          lit={lit}
          allLit={allLit}
          anchors={anchors}
          onReady={() => setThree("ready")}
          onFail={() => setThree("failed")}
        />
      )}
      <div className="hall-shade" aria-hidden />

      <header className="hall-head text-center">
        <p className="eyebrow-light">{hall.eyebrow}</p>
        <h1 className="font-display mt-3 text-balance text-3xl text-gold-soft sm:text-4xl">{hall.title}</h1>
        <p className="mt-3 italic text-[#f1e3c2]/70" aria-live="polite">
          {lit.size === 0 ? hall.instruction : progress}
        </p>
      </header>

      <div className="memory-candles" inert={open !== null}>
        {memories.map((_, i) => (
          <button
            key={i}
            ref={(el) => {
              anchors.current[i] = el;
            }}
            type="button"
            className={`memory-candle ${lit.has(i) ? "is-lit" : ""}`}
            // In 3D the scene moves each button onto its candle every frame.
            style={three === "ready" ? undefined : { left: `${SLOTS[i].left}%`, top: `${SLOTS[i].top}%`, animationDelay: `${i * -1.3}s` }}
            onClick={() => light(i)}
            aria-label={lit.has(i) ? `Memory ${i + 1}, lit` : `Light candle ${i + 1}`}
          >
            <span className="memory-flame">
              <span />
            </span>
            <span className="memory-wax" />
          </button>
        ))}
      </div>

      <div className="hall-done text-center" inert={!finished}>
        {finished && (
          <>
            <p className="font-display text-balance text-2xl text-gold-soft">{hall.doneTitle}</p>
            <button
              type="button"
              className="wax-button mt-6"
              onClick={(e) => onDone(originOf(e.currentTarget))}
            >
              {hall.continueLabel}
            </button>
          </>
        )}
      </div>

      {three === "ready" && <p className="hall-credits">{hall.credits}</p>}

      {open !== null && (
        <div className="memory-overlay" onClick={close}>
          <div
            ref={card}
            className="memory-card"
            role="dialog"
            aria-modal="true"
            aria-label={`Memory ${open + 1}`}
            onClick={(e) => e.stopPropagation()}
          >
            <Photo src={memories[open].photo} className="memory-photo" />
            <p className="memory-caption">{memories[open].caption}</p>
            <button ref={closeButton} type="button" className="link-button mt-4" onClick={close}>
              {hall.closeLabel}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
