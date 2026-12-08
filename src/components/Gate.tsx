"use client";

// The gate: the Book of Admittance.
//
// Hogwarts keeps an ancient book in which a quill writes the name of every
// magical child. Here, three knocks sound from inside the castle doors, they
// part a crack, someone stands in the candlelight (only the glint of square
// spectacles shows), and the book drifts out of the dark and opens itself.
// Its pages are full of faded names. The quill waits at the next blank line;
// as she types, it writes her name in emerald ink.
//
//   right name  the ink flares gold, a page turns over it, the book returns
//               into the dark, "Welcome back.", and the doors open
//   wrong name  the ink sinks into the page and is gone
//   hint        the pages flutter and her letters surface, jumbled
//
// The door effects live in Backdrop (knock, crack); this draws everything in
// front of the doors.
/* eslint-disable @next/next/no-img-element */

import { useEffect, useRef, useState, type FormEvent } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { content } from "@/content";

gsap.registerPlugin(useGSAP);

const { gate } = content;
const normalize = (s: string) => s.toLowerCase().replace(/\s+/g, "");

function jumble(word: string) {
  const letters = word.toLowerCase().split("");
  if (new Set(letters).size < 2) return letters;
  let out = letters;
  do {
    out = [...letters];
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
  } while (out.join("") === letters.join(""));
  return out;
}

const wait = (s: number) => new Promise((r) => setTimeout(r, s * 1000));

type Props = {
  onUnlock: () => void;
  onKnock?: () => Promise<void>;
  onCrack?: () => Promise<void>;
  crackPoint?: () => { x: number; y: number } | null;
};

type Phase = "arriving" | "writing" | "sinking" | "accepted";

export default function Gate({ onUnlock, onKnock, onCrack, crackPoint }: Props) {
  const root = useRef<HTMLElement>(null);
  const book = useRef<HTMLDivElement>(null);
  const lift = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const ink = useRef<HTMLSpanElement>(null);
  const line = useRef<HTMLDivElement>(null);
  const quill = useRef<HTMLDivElement>(null);
  const sparks = useRef<HTMLDivElement>(null);

  const [value, setValue] = useState("");
  const [phase, setPhase] = useState<Phase>("arriving");
  const [error, setError] = useState("");
  const [tries, setTries] = useState(0);
  const [hint, setHint] = useState<string[] | null>(null);
  const [hintRound, setHintRound] = useState(0);
  const [touch, setTouch] = useState(false);
  const [focused, setFocused] = useState(false);
  const [voice, setVoice] = useState(gate.voice);

  const still = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- read once on mount
    setTouch(window.matchMedia("(pointer: coarse)").matches);
  }, []);

  // Where the quill's nib should be: at the end of what is written, on the line.
  function nibTarget() {
    const b = book.current?.getBoundingClientRect();
    const l = line.current?.getBoundingClientRect();
    const t = ink.current?.getBoundingClientRect();
    if (!b || !l) return { x: 0, y: 0 };
    const hasText = !!t && t.width > 2;
    const x = hasText ? t.right + b.width * 0.006 : l.left + l.width / 2;
    return { x: x - b.left, y: l.bottom - l.height * 0.28 - b.top };
  }

  function moveQuill(duration = 0.35) {
    if (!quill.current) return;
    const { x, y } = nibTarget();
    gsap.to(quill.current, { x, y, duration, ease: "power2.out", overwrite: "auto" });
  }

  // A few sparks from the nib as it writes.
  function spark(colour = "emerald") {
    const layer = sparks.current;
    if (!layer || still()) return;
    const { x, y } = nibTarget();
    for (let i = 0; i < 6; i++) {
      const el = document.createElement("span");
      el.className = `nib-spark ${colour}`;
      layer.appendChild(el);
      gsap.set(el, { x, y, xPercent: -50, yPercent: -50, scale: gsap.utils.random(0.6, 1.3) });
      gsap.to(el, {
        x: x + gsap.utils.random(-22, 22),
        y: y + gsap.utils.random(-26, 6),
        opacity: 0,
        scale: 0.2,
        duration: gsap.utils.random(0.45, 0.9),
        ease: "power2.out",
        onComplete: () => el.remove(),
      });
    }
  }

  // Pages turn over by themselves, right to left.
  function flutter(count: number, delay = 0) {
    const flips = gsap.utils.toArray<HTMLElement>(".page-flip", root.current).slice(0, count);
    const tl = gsap.timeline({ delay });
    flips.forEach((el, i) => {
      tl.fromTo(
        el,
        { rotateY: 0, autoAlpha: 1, filter: "brightness(1)", transformPerspective: 1100 },
        { rotateY: -178, filter: "brightness(0.78)", duration: 0.75, ease: "power2.inOut" },
        i * 0.22,
      );
      tl.set(el, { autoAlpha: 0 }, i * 0.22 + 0.75);
    });
    return tl;
  }

  // The page never scrolls sideways. On phones the book is wider than the
  // screen, and focusing the line would otherwise slide everything over.
  useEffect(() => {
    const page = root.current?.closest("main");
    if (!page) return;
    const pin = () => {
      if (page.scrollLeft) page.scrollLeft = 0;
    };
    page.addEventListener("scroll", pin);
    return () => page.removeEventListener("scroll", pin);
  }, []);

  // The arrival: knocks, the crack, the voice, and the book coming out of it.
  useGSAP(
    () => {
      let cancelled = false;
      gsap.set([".gate-voice > *", ".gate-actions", ".past-name", ".book-rule"], { autoAlpha: 0 });
      gsap.set(lift.current, { autoAlpha: 0 });
      gsap.set(quill.current, { autoAlpha: 0 });
      gsap.to(".gate-dim", { opacity: 1, duration: 2.5, ease: "sine.inOut" });

      (async () => {
        await wait(still() ? 0.6 : 1.4); // the clouds are still parting
        if (cancelled) return;
        await onKnock?.();
        if (cancelled) return;
        void onCrack?.();
        await wait(still() ? 0.3 : 1.3);
        if (cancelled) return;

        gsap.fromTo(
          ".gate-voice > *",
          { autoAlpha: 0, filter: "blur(6px)", y: 6 },
          { autoAlpha: 1, filter: "blur(0px)", y: 0, duration: 1.6, stagger: 0.7, ease: "sine.out" },
        );

        await wait(0.6);
        if (cancelled || !lift.current) return;
        // Out of the crack: small, tilted away, then up into the light.
        const cp = crackPoint?.();
        const r = lift.current.getBoundingClientRect();
        const from = cp ? { x: cp.x - (r.left + r.width / 2), y: cp.y - (r.top + r.height / 2) } : { x: 0, y: -80 };
        const tl = gsap.timeline();
        tl.fromTo(
          lift.current,
          { ...from, scale: 0.08, rotateX: 68, autoAlpha: 0 },
          { x: 0, y: 0, scale: 1, rotateX: 0, autoAlpha: 1, duration: still() ? 0.8 : 2.1, ease: "power3.out" },
        );
        tl.add(flutter(3), "-=0.5");
        tl.to(".past-name", { autoAlpha: 1, duration: 0.9, stagger: 0.07, ease: "sine.out" }, "-=0.2");
        tl.to(".book-rule", { autoAlpha: 1, duration: 0.8 }, "<0.3");
        tl.add(() => {
          if (!quill.current) return;
          const { x, y } = nibTarget();
          gsap.fromTo(
            quill.current,
            { x: x + 60, y: y + 90, autoAlpha: 0, rotate: 18 },
            { x, y, autoAlpha: 1, rotate: 0, duration: 1.4, ease: "power3.out" },
          );
        }, "-=0.6");
        // She can start writing as soon as the quill is up.
        tl.add(() => {
          setPhase("writing");
          if (!window.matchMedia("(pointer: coarse)").matches) input.current?.focus({ preventScroll: true });
        }, "<");
        tl.to(".gate-actions", { autoAlpha: 1, duration: 1 }, "<");
      })();

      return () => {
        cancelled = true;
      };
    },
    { scope: root },
  );

  // Keep the quill at the end of the ink (also after resizes).
  useEffect(() => {
    if (phase === "arriving" || phase === "accepted") return;
    moveQuill();
    const onResize = () => moveQuill(0);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- moveQuill reads refs only
  }, [value, phase, hint]);

  // Hint letters surface faintly on the page.
  useGSAP(
    () => {
      if (!hint) return;
      gsap.fromTo(
        ".ghost-letter",
        { autoAlpha: 0, y: 4, filter: "blur(3px)" },
        { autoAlpha: 1, y: 0, filter: "blur(0px)", duration: 0.9, stagger: 0.09, delay: 0.5, ease: "sine.out" },
      );
    },
    { scope: root, dependencies: [hint, hintRound] },
  );

  function onType(next: string) {
    if (phase !== "writing") return;
    if (next.length > value.length) spark();
    setValue(next.slice(0, 18));
    if (error) setError("");
  }

  function submit(e?: FormEvent) {
    e?.preventDefault();
    if (phase !== "writing" || !value.trim()) return;
    if (normalize(value) === normalize(gate.answer)) accept();
    else reject();
  }

  // The ink sinks into the page and is gone.
  function reject() {
    setPhase("sinking");
    setError(gate.wrong[tries % gate.wrong.length]);
    setTries((t) => t + 1);
    window.setTimeout(() => {
      setValue("");
      setPhase("writing");
      input.current?.focus({ preventScroll: true });
    }, 1300);
  }

  // The book accepts her: gold, a page turns, it returns into the dark.
  function accept() {
    setPhase("accepted");
    setError("");
    input.current?.blur();
    spark("gold");
    const tl = gsap.timeline({ onComplete: onUnlock });
    tl.to(quill.current, { x: "+=90", y: "-=140", rotate: 25, autoAlpha: 0, duration: 1.1, ease: "power2.in" }, 0.5);
    tl.to(".gate-actions, .past-name, .ghost-letter", { autoAlpha: 0, duration: 0.6 }, 0.4);
    tl.add(() => setVoice(gate.welcome), 0.9);
    tl.fromTo(".gate-voice > :first-child", { autoAlpha: 0, filter: "blur(6px)" }, { autoAlpha: 1, filter: "blur(0px)", duration: 1.2 }, 0.95);
    tl.to(".gate-voice > :last-child", { autoAlpha: 0, duration: 0.6 }, 0.9);
    tl.add(flutter(1), 1.7);
    tl.to(".book-line, .book-rule", { autoAlpha: 0, duration: 0.3 }, 2.1);
    const cp = crackPoint?.();
    const r = lift.current?.getBoundingClientRect();
    const to = cp && r ? { x: cp.x - (r.left + r.width / 2), y: cp.y - (r.top + r.height / 2) } : { x: 0, y: -80 };
    tl.to(lift.current, { ...to, scale: 0.06, rotateX: 60, autoAlpha: 0, duration: 1.6, ease: "power3.in" }, 2.4);
    tl.to(".gate-voice", { autoAlpha: 0, duration: 0.8 }, 3.4);
    if (still()) tl.timeScale(2);
  }

  function showHint() {
    setHint(jumble(gate.answer));
    setHintRound((r) => r + 1);
    if (!still()) flutter(1);
    if (!window.matchMedia("(pointer: coarse)").matches) input.current?.focus({ preventScroll: true });
  }

  const letters = [...value];
  const writing = phase === "writing";

  return (
    <section ref={root} className="gate-scene" data-writing={touch && focused ? "true" : undefined}>
      <div className="gate-dim" aria-hidden />

      <header className="gate-voice" aria-live="polite">
        <p className="voice-line">{voice}</p>
        <p className="voice-prompt">{gate.prompt}</p>
      </header>

      <div className="book-stage">
        <div className="book-float">
          <div ref={lift} className="book-lift">
            <div ref={book} className="book" onClick={() => input.current?.focus({ preventScroll: true })}>
              <img src="/images/book-admittance.webp" alt="" className="book-img" draggable={false} />

              <div className="past-names left" aria-hidden>
                {gate.pastNames.left.map((n, i) => (
                  <span key={n} className="past-name" style={{ top: `${15 + i * 5.2}%` }}>
                    {n}
                  </span>
                ))}
              </div>
              <div className="past-names right" aria-hidden>
                {gate.pastNames.right.map((n, i) => (
                  <span key={n} className="past-name" style={{ top: `${13 + i * 6}%` }}>
                    {n}
                  </span>
                ))}
              </div>

              <span className="book-rule" aria-hidden />
              <form className="book-line-form" onSubmit={submit}>
                <div ref={line} className="book-line">
                  <span
                    ref={ink}
                    className={`ink ${phase === "accepted" ? "flare" : ""}`}
                    // Long names write smaller, so they stay on the line.
                    style={{ fontSize: `${(4.6 * 11) / Math.max(11, letters.length)}cqw` }}
                    aria-hidden
                  >
                    {letters.map((ch, i) => (
                      <span
                        key={i}
                        className={`ink-letter ${phase === "sinking" ? "sink" : ""}`}
                        style={phase === "sinking" ? { animationDelay: `${i * 70}ms` } : undefined}
                      >
                        {ch === " " ? " " : ch}
                      </span>
                    ))}
                  </span>
                  <input
                    ref={input}
                    value={value}
                    maxLength={24}
                    onChange={(e) => onType(e.target.value)}
                    onFocus={() => setFocused(true)}
                    onBlur={() => setFocused(false)}
                    aria-label={gate.writeLabel}
                    autoComplete="off"
                    autoCapitalize="words"
                    spellCheck={false}
                    enterKeyHint="go"
                    readOnly={!writing}
                    className="book-input"
                  />
                </div>
              </form>

              {touch && writing && !focused && !value && <span className="touch-label">{gate.touchLabel}</span>}

              {hint && (
                <div key={hintRound} className="ghost-letters" aria-label={`${gate.hintCaption}: ${hint.join(" ")}`}>
                  {hint.map((l, i) => (
                    <span key={i} className="ghost-letter">
                      {l}
                    </span>
                  ))}
                </div>
              )}

              {/* Pages that turn by themselves. */}
              <span className="page-flip" aria-hidden />
              <span className="page-flip" aria-hidden />
              <span className="page-flip" aria-hidden />

              <div ref={sparks} className="nib-sparks" aria-hidden />
              <div ref={quill} className="quill" aria-hidden>
                <Quill />
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="gate-actions">
        <p className="gate-status" role="status" aria-live="polite">
          {error}
        </p>
        <div className="flex items-center justify-center gap-6">
          <button
            type="button"
            onClick={() => submit()}
            disabled={!writing || !value.trim()}
            data-ready={writing && value.trim() ? "true" : undefined}
            className="spell-button"
          >
            <svg viewBox="0 0 24 24" aria-hidden className="spell-wand">
              <path d="M4 20 15.5 8.5" strokeWidth="2.2" strokeLinecap="round" />
              <path d="M18 2.5v3M18 9.5v3M13 7.5h3M20 7.5h3M15.6 5.1l1.2 1.2M19.2 8.7l1.2 1.2M20.4 5.1l-1.2 1.2" strokeWidth="1.3" strokeLinecap="round" />
            </svg>
            <span>{gate.submitLabel}</span>
          </button>
          <span className="text-gold-soft/40" aria-hidden>
            ·
          </span>
          {hint ? (
            <button type="button" onClick={showHint} className="hint-button">
              {gate.reshuffleLabel}
            </button>
          ) : (
            <button type="button" onClick={showHint} className="hint-button">
              {gate.hintLabel}
            </button>
          )}
        </div>
      </div>
    </section>
  );
}

// A long silver-white feather quill with a dark nib, drawn upright with the
// nib at the bottom centre; CSS leans it over like a hand holding it.
function Quill() {
  const barbs = Array.from({ length: 34 }, (_, i) => {
    const t = i / 33;
    const y = 300 - t * 270; // along the shaft, from low on the vane to the tip
    const spread = Math.sin(Math.PI * Math.min(1, (1 - t) * 1.25 + 0.05)) * 46 + 6;
    const lean = 26 + t * 18;
    return { y, spread, lean };
  });
  return (
    <svg viewBox="0 0 200 400" className="quill-svg">
      <defs>
        <linearGradient id="vane" x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor="#cfd6e2" />
          <stop offset="0.55" stopColor="#f3f1ea" />
          <stop offset="1" stopColor="#fffaf0" />
        </linearGradient>
        <linearGradient id="nib" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#3a2f26" />
          <stop offset="0.5" stopColor="#8a7864" />
          <stop offset="1" stopColor="#2a221c" />
        </linearGradient>
        <radialGradient id="ink-drop" cx="0.4" cy="0.35" r="0.7">
          <stop offset="0" stopColor="#7dffc0" />
          <stop offset="0.5" stopColor="#13925c" />
          <stop offset="1" stopColor="#064a2d" />
        </radialGradient>
      </defs>
      {/* Vane: two soft halves either side of the shaft. */}
      <path
        d="M100 312 C 70 280, 52 200, 58 130 C 62 80, 84 36, 100 14 C 116 36, 140 84, 146 136 C 152 206, 130 282, 100 312 Z"
        fill="url(#vane)"
        opacity="0.92"
      />
      {/* Barbs, the fine lines of the feather. */}
      <g stroke="#b7bfcd" strokeWidth="1.1" opacity="0.7" fill="none">
        {barbs.map((b, i) => (
          <g key={i}>
            <path d={`M100 ${b.y} Q ${100 - b.spread * 0.55} ${b.y - b.lean * 0.4}, ${100 - b.spread} ${b.y - b.lean}`} />
            <path d={`M100 ${b.y} Q ${100 + b.spread * 0.55} ${b.y - b.lean * 0.4}, ${100 + b.spread} ${b.y - b.lean}`} />
          </g>
        ))}
      </g>
      {/* A few ragged splits in the vane. */}
      <path d="M62 170 L 80 186 M140 150 L 122 168 M68 236 L 86 246" stroke="#20242c" strokeWidth="3" opacity="0.35" />
      {/* Shaft. */}
      <path d="M100 336 C 99 250, 99 120, 100 16" stroke="#e9e3d6" strokeWidth="3.2" fill="none" />
      <path d="M100 336 C 99 250, 99 120, 100 16" stroke="#8d8676" strokeWidth="1" fill="none" opacity="0.6" />
      {/* The bare quill below the vane, then the metal nib. */}
      <path d="M97 312 L 103 312 L 102.5 340 L 97.5 340 Z" fill="#d8cfbd" />
      <path d="M95.5 338 L 104.5 338 L 101 388 L 100 396 L 99 388 Z" fill="url(#nib)" />
      <path d="M100 350 L 100 390" stroke="#120e0b" strokeWidth="0.9" />
      <circle cx="100" cy="394" r="3.4" fill="url(#ink-drop)" />
    </svg>
  );
}
