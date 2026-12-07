"use client";

import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { SplitText } from "gsap/SplitText";
import { useGSAP } from "@gsap/react";
import { content } from "@/content";

gsap.registerPlugin(useGSAP, SplitText);

const { opening } = content;

// When this many seconds of film are left, the clouds start rolling in over it,
// so they meet right as the film ends.
const CLOUDS_BEFORE_END = 2.4;

// Tap-to-begin screen, then the owl film fullscreen. Phones only allow sound
// after a tap, which is why the film waits for the button.
export default function Opening({ onFinish }: { onFinish: () => void }) {
  const root = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  const finished = useRef(false);
  const playTimeline = useRef<gsap.core.Timeline | null>(null);
  useEffect(() => () => void playTimeline.current?.kill(), []);

  // Intro entrance: the title writes itself in letter by letter.
  useGSAP(
    () => {
      const tl = gsap.timeline({ defaults: { ease: "power3.out" } });
      tl.from(".intro-eyebrow", { autoAlpha: 0, y: 12, duration: 1.2 }, 0.2);
      SplitText.create(".intro-title", {
        type: "chars,words",
        autoSplit: true,
        onSplit: (self) =>
          tl.from(
            self.chars,
            { autoAlpha: 0, y: 18, filter: "blur(8px)", duration: 1.1, stagger: 0.035 },
            0.5,
          ),
      });
      tl.from(".intro-action", { autoAlpha: 0, y: 16, duration: 1.2, stagger: 0.2 }, 1.6);
    },
    { scope: root },
  );

  function finish() {
    if (finished.current) return;
    finished.current = true;
    const v = videoRef.current;
    // Let the film's sound die away under the clouds.
    if (v && !v.muted) gsap.to(v, { volume: 0, duration: 2.2, ease: "sine.in" });
    onFinish();
  }

  function begin() {
    const v = videoRef.current;
    if (!v) return finish();

    // play() has to be called straight from the tap for phones to allow sound.
    v.muted = false;
    v.play().catch(() => {
      v.muted = true;
      v.play().catch(finish);
    });
    setPlaying(true);

    const q = gsap.utils.selector(root);
    const tl = gsap.timeline();
    playTimeline.current = tl;
    tl.to(q(".intro"), { autoAlpha: 0, y: -24, filter: "blur(6px)", duration: 0.9, ease: "power2.in" }, 0);
    tl.to(q(".opening-black"), { opacity: 1, duration: 0.9, ease: "sine.inOut" }, 0);
    tl.fromTo(
      q(".film"),
      { opacity: 0, scale: 1.06 },
      { opacity: 1, scale: 1, duration: 2.2, ease: "power2.out" },
      0.5,
    );
    tl.fromTo(q(".skip-button"), { autoAlpha: 0 }, { autoAlpha: 1, duration: 1 }, 2.5);
  }

  return (
    <div ref={root} className="fixed inset-0 z-30">
      <div className="opening-black" />

      <video
        ref={videoRef}
        src={opening.video}
        preload="auto"
        playsInline
        onTimeUpdate={(e) => {
          const v = e.currentTarget;
          if (v.duration && v.duration - v.currentTime <= CLOUDS_BEFORE_END) finish();
        }}
        onEnded={finish}
        className="film"
        aria-hidden
      />

      <div
        className="intro absolute inset-0 flex flex-col items-center justify-center px-6 text-center"
        inert={playing}
      >
        <p className="intro-eyebrow eyebrow-light">{opening.eyebrow}</p>
        <h1 className="intro-title font-display mt-4 max-w-xl text-balance text-3xl leading-snug text-gold-soft sm:text-4xl">
          {opening.title}
        </h1>
        <button type="button" onClick={begin} className="intro-action wax-button mt-10">
          {opening.beginLabel}
        </button>
        <p className="intro-action mt-6 text-sm italic text-[#f1e3c2]/55">{opening.note}</p>
      </div>

      <button
        type="button"
        onClick={finish}
        className="skip-button"
        style={{ visibility: "hidden" }}
        tabIndex={playing ? 0 : -1}
      >
        {opening.skipLabel}
      </button>
    </div>
  );
}
