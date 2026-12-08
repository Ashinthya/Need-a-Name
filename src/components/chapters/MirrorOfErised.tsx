"use client";

// Chapter 4: the Mirror of Erised. A tall gilded mirror in a dark room. When
// she looks in, mist gathers in the glass and, instead of her reflection, it
// shows what you wish for her, one wish at a time.

import { useRef, useState } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { content } from "@/content";
import type { Origin } from "../Experience";
import { originOf } from "./shared";

gsap.registerPlugin(useGSAP);

const { mirror } = content;

type Mode = "idle" | "looking" | "done" | "leaving";

export default function MirrorOfErised({ onDone }: { onDone: (origin?: Origin) => void }) {
  const root = useRef<HTMLElement>(null);
  const glass = useRef<HTMLDivElement>(null);
  const [mode, setMode] = useState<Mode>("idle");
  // -1 shows the intro line; 0.. are the wishes.
  const [line, setLine] = useState(-1);
  const wishes = mirror.wishes;
  const lastWish = line === wishes.length - 1;

  // Entrance: the mirror emerges from the dark, the inscription glints.
  useGSAP(
    () => {
      const tl = gsap.timeline({ defaults: { ease: "power3.out" } });
      tl.from(".mirror", { autoAlpha: 0, y: 30, scale: 0.96, duration: 2 }, 0.2);
      tl.from(".mirror-head > *", { autoAlpha: 0, y: 12, duration: 1.2, stagger: 0.15 }, 0.8);
      tl.from(".mirror-inscription", { autoAlpha: 0, duration: 2 }, 1.2);
      tl.from(".mirror-actions", { autoAlpha: 0, y: 12, duration: 1 }, 1.8);
    },
    { scope: root },
  );

  // Looking in: mist gathers, then each line surfaces from it.
  useGSAP(
    () => {
      if (mode !== "looking") return;
      if (line === -1) {
        gsap.to(".mirror-mist", { opacity: 1, duration: 2.2, ease: "sine.inOut" });
        gsap.to(".mirror-glow", { opacity: 1, scale: 1, duration: 3, ease: "sine.out", delay: 0.6 });
      }
      gsap.fromTo(
        ".mirror-line",
        { autoAlpha: 0, filter: "blur(6px)" },
        { autoAlpha: 1, filter: "blur(0px)", duration: 1.8, ease: "sine.out", delay: line === -1 ? 1.4 : 0.1 },
      );
    },
    { scope: root, dependencies: [mode, line] },
  );

  // After the last wish, the closing words appear beneath the mirror.
  useGSAP(
    () => {
      if (mode !== "done") return;
      gsap.from(".mirror-closing", { autoAlpha: 0, y: 10, duration: 1.6, ease: "power2.out" });
    },
    { scope: root, dependencies: [mode] },
  );

  function look() {
    setMode("looking");
    setLine(-1);
  }

  function nextLine() {
    if (lastWish) return setMode("done");
    gsap.to(".mirror-line", {
      autoAlpha: 0,
      filter: "blur(6px)",
      duration: 0.8,
      onComplete: () => setLine((l) => l + 1),
    });
  }

  function stepAway() {
    setMode("leaving");
    const origin = originOf(glass.current);
    const tl = gsap.timeline({ onComplete: () => onDone(origin) });
    tl.to(".mirror-line, .mirror-closing, .mirror-actions", { autoAlpha: 0, duration: 0.8 }, 0);
    tl.to(".mirror-mist, .mirror-glow", { opacity: 0, duration: 1.4 }, 0.2);
    tl.to(".mirror", { scale: 0.92, autoAlpha: 0.6, duration: 1.6, ease: "power2.inOut" }, 0.4);
  }

  const text = line === -1 ? mirror.intro : wishes[line];

  return (
    <section ref={root} className="mirror-chapter">
      <header className="mirror-head text-center">
        <p className="eyebrow-light">{mirror.eyebrow}</p>
        <h1 className="font-display mt-2 text-balance text-xl text-gold-soft sm:text-2xl">{mirror.title}</h1>
      </header>

      <div className="mirror">
        <svg className="mirror-inscription" viewBox="0 0 300 80" aria-label={mirror.inscription}>
          <path id="mirror-arc" d="M 22 78 A 128 70 0 0 1 278 78" fill="none" />
          <text>
            <textPath href="#mirror-arc" startOffset="50%" textAnchor="middle">
              {mirror.inscription}
            </textPath>
          </text>
        </svg>
        <div className="mirror-frame">
          <div ref={glass} className="mirror-glass">
            <div className="mirror-sheen" />
            <div className="mirror-glow" />
            <div className="mirror-mist" />
            {mode !== "idle" && (
              <p key={line} className="mirror-line" aria-live="polite">
                {text}
              </p>
            )}
          </div>
        </div>
        <div className="mirror-feet" aria-hidden>
          <span />
          <span />
        </div>
      </div>

      <div className="mirror-actions text-center">
        {mode === "idle" && (
          <button type="button" className="wax-button" onClick={look}>
            {mirror.lookLabel}
          </button>
        )}
        {mode === "looking" && (
          <button type="button" className="link-button text-gold-soft" onClick={nextLine}>
            Keep looking
          </button>
        )}
        {mode === "done" && (
          <>
            <p className="mirror-closing mx-auto max-w-md italic text-[#f1e3c2]/80">{mirror.closing}</p>
            <button type="button" className="wax-button mt-5" onClick={stepAway}>
              {mirror.leaveLabel}
            </button>
          </>
        )}
      </div>
    </section>
  );
}
