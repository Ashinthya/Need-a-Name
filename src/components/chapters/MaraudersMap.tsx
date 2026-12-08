"use client";

// Chapter 2: the Marauder's Map. The parchment is blank until she says the
// words. Then ink spreads across it, your places appear, and a trail of
// footprints walks from one to the next, each stop with a note. "Mischief
// managed" wipes it blank again and folds it away.

import { useRef, useState, type CSSProperties, type FormEvent } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { content } from "@/content";
import type { Origin } from "../Experience";
import { originOf } from "./shared";

gsap.registerPlugin(useGSAP);

const { map } = content;
const letters = (s: string) => s.toLowerCase().replace(/[^a-z]/g, "");

// Fair enough to accept close variations of the famous line.
function isPassphrase(said: string) {
  const s = letters(said);
  return s === letters(map.passphrase) || (s.includes("solemnlyswear") && s.includes("nogood"));
}

type Phase = "locked" | "inking" | "walking" | "closing";

export default function MaraudersMap({ onDone }: { onDone: (origin?: Origin) => void }) {
  const root = useRef<HTMLElement>(null);
  const sheet = useRef<HTMLDivElement>(null);
  const trail = useRef<HTMLDivElement>(null);
  const [phase, setPhase] = useState<Phase>("locked");
  const [said, setSaid] = useState("");
  const [error, setError] = useState("");
  const [hint, setHint] = useState(false);
  const [stop, setStop] = useState(0); // which place the footprints have reached
  const [moving, setMoving] = useState(false);
  const places = map.places;
  const last = stop === places.length - 1;

  // Entrance: the blank parchment unrolls.
  useGSAP(
    () => {
      gsap.from(".map-sheet", { autoAlpha: 0, scaleY: 0.6, y: 30, duration: 1.4, ease: "power3.out", delay: 0.3 });
      gsap.from(".map-unlock > *", { autoAlpha: 0, y: 14, duration: 1, stagger: 0.12, delay: 1 });
    },
    { scope: root },
  );

  // The words are said: ink spreads, then the first place is revealed.
  useGSAP(
    () => {
      if (phase !== "inking") return;
      const tl = gsap.timeline({ onComplete: () => setPhase("walking") });
      tl.to(".map-unlock", { autoAlpha: 0, duration: 0.6 }, 0);
      tl.fromTo(".map-ink-title > *", { autoAlpha: 0, filter: "blur(4px)" }, { autoAlpha: 1, filter: "blur(0px)", duration: 1.4, stagger: 0.3 }, 0.4);
      tl.fromTo(".map-line", { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 2.4, stagger: 0.08, ease: "power1.inOut" }, 0.7);
      tl.fromTo(".map-place", { autoAlpha: 0, filter: "blur(4px)" }, { autoAlpha: 1, filter: "blur(0px)", duration: 0.9, stagger: 0.18 }, 1.6);
    },
    { scope: root, dependencies: [phase] },
  );

  // Each stop: its note inks in.
  useGSAP(
    () => {
      if (phase !== "walking") return;
      // (Opacity and blur only: the note is centred with a CSS translate.)
      gsap.fromTo(".map-note", { autoAlpha: 0, filter: "blur(3px)" }, { autoAlpha: 1, filter: "blur(0px)", duration: 0.9, delay: stop === 0 ? 0.2 : 0 });
    },
    { scope: root, dependencies: [phase, stop] },
  );

  function unlock(e: FormEvent) {
    e.preventDefault();
    if (isPassphrase(said)) {
      setError("");
      setPhase("inking");
    } else {
      setError(map.wrong);
      gsap.fromTo(sheet.current, { x: -8 }, { x: 0, duration: 0.5, ease: "elastic.out(1, 0.3)" });
    }
  }

  // Walk the footprints from this stop to the next, then show its note.
  function walk() {
    const layer = trail.current;
    const box = sheet.current?.getBoundingClientRect();
    if (!layer || !box || last || moving) return;
    setMoving(true);
    const a = places[stop];
    const b = places[stop + 1];
    const ax = (a.x / 100) * box.width;
    const ay = (a.y / 100) * box.height;
    const bx = (b.x / 100) * box.width;
    const by = (b.y / 100) * box.height;
    // A gently curving path, bending a different way each leg.
    const bend = (stop % 2 ? 1 : -1) * 0.18;
    const cx = (ax + bx) / 2 - (by - ay) * bend;
    const cy = (ay + by) / 2 + (bx - ax) * bend;
    const length = Math.hypot(bx - ax, by - ay);
    const steps = Math.max(6, Math.round(length / 20));
    const size = Math.max(5, box.width / 120);

    gsap.to(".map-note", { autoAlpha: 0, duration: 0.3 });
    const tl = gsap.timeline({
      onComplete: () => {
        setStop((s) => s + 1);
        setMoving(false);
      },
    });
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const x = (1 - t) ** 2 * ax + 2 * (1 - t) * t * cx + t ** 2 * bx;
      const y = (1 - t) ** 2 * ay + 2 * (1 - t) * t * cy + t ** 2 * by;
      const dx = 2 * (1 - t) * (cx - ax) + 2 * t * (bx - cx);
      const dy = 2 * (1 - t) * (cy - ay) + 2 * t * (by - cy);
      const angle = Math.atan2(dy, dx);
      const side = i % 2 ? 1 : -1;
      const foot = document.createElement("span");
      foot.className = "footprint";
      foot.style.width = `${size}px`;
      foot.style.height = `${size * 1.7}px`;
      layer.appendChild(foot);
      gsap.set(foot, {
        x: x - Math.sin(angle) * size * 0.6 * side,
        y: y + Math.cos(angle) * size * 0.6 * side,
        xPercent: -50,
        yPercent: -50,
        rotation: (angle * 180) / Math.PI + 90,
        opacity: 0,
      });
      tl.to(foot, { opacity: 0.85, duration: 0.12 }, i * 0.16);
      tl.to(foot, { opacity: 0.18, duration: 1.6 }, i * 0.16 + 1.2);
    }
  }

  // Mischief managed: the ink drains away and the map folds shut.
  function close() {
    setPhase("closing");
    const origin = originOf(sheet.current);
    const tl = gsap.timeline({ onComplete: () => onDone(origin) });
    tl.to(".map-ink, .footprint, .map-note, .map-actions", { autoAlpha: 0, filter: "blur(3px)", duration: 1.2, stagger: 0.02 }, 0);
    tl.to(".map-line", { strokeDashoffset: 1, duration: 1.2, ease: "power1.in" }, 0);
    tl.to(sheet.current, { scaleY: 0.02, duration: 0.8, ease: "power3.in" }, 1.1);
    tl.to(sheet.current, { scaleX: 0.3, autoAlpha: 0, duration: 0.5, ease: "power2.in" }, 1.75);
  }

  const place = places[stop];
  const showMap = phase !== "locked";

  return (
    <section ref={root} className="map-chapter">
      <div ref={sheet} className={`map-sheet parchment ${showMap ? "is-inked" : ""}`}>
        {/* The castle plan: rooms round each place, corridors between them. */}
        <svg className="map-lines map-ink" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
          <rect className="map-line" x="2.5" y="3.5" width="95" height="93" pathLength={1} />
          <rect className="map-line" x="4" y="5" width="92" height="90" pathLength={1} />
          {places.map((p, i) => (
            <rect key={`r${i}`} className="map-line" x={p.x - 7} y={p.y - 8} width="14" height="16" pathLength={1} />
          ))}
          {places.slice(1).map((p, i) => {
            const a = places[i];
            const mx = (a.x + p.x) / 2;
            return (
              <path
                key={`c${i}`}
                className="map-line"
                d={`M ${a.x} ${a.y} L ${mx} ${a.y} L ${mx} ${p.y} L ${p.x} ${p.y}`}
                pathLength={1}
              />
            );
          })}
        </svg>

        <div className="map-ink map-ink-title" aria-hidden={!showMap}>
          <p>{map.eyebrow}</p>
          <h2 className="font-display">{map.title}</h2>
        </div>

        <div className="map-ink">
          {places.map((p, i) => (
            <div key={i} className={`map-place ${i <= stop ? "is-reached" : ""}`} style={{ left: `${p.x}%`, top: `${p.y}%` }}>
              <span className="map-dot" />
              <span className="map-name">{p.name}</span>
            </div>
          ))}
        </div>

        <div ref={trail} className="map-trail" aria-hidden />

        {phase === "walking" && (
          <div
            key={stop}
            className={`map-note ${place.y > 45 ? "above" : "below"}`}
            style={{ "--x": `${place.x}%`, top: `${place.y}%` } as CSSProperties}
            role="status"
          >
            <p className="font-display">{place.name}</p>
            <p className="mt-1 italic">{place.note}</p>
          </div>
        )}

        {phase === "locked" && (
          <form className="map-unlock" onSubmit={unlock}>
            <p className="italic text-ink/75">{map.prompt}</p>
            <input
              value={said}
              onChange={(e) => {
                setSaid(e.target.value);
                if (error) setError("");
              }}
              placeholder={map.placeholder}
              autoComplete="off"
              spellCheck={false}
              aria-label={map.prompt}
              className="ink-input mt-4 w-full"
            />
            <p className="mt-2 min-h-6 italic text-maroon" role="status" aria-live="polite">
              {error || (hint ? `“${map.passphrase}”` : "")}
            </p>
            <div className="mt-2 flex flex-wrap items-center justify-center gap-5">
              <button type="submit" className="wax-button">
                Reveal
              </button>
              {!hint && (
                <button type="button" className="link-button" onClick={() => setHint(true)}>
                  {map.hintLabel}
                </button>
              )}
            </div>
          </form>
        )}
      </div>

      {phase === "walking" && (
        <div className="map-actions mt-6">
          {last ? (
            <button type="button" className="wax-button" onClick={close}>
              {map.closeLabel}
            </button>
          ) : (
            <button type="button" className="wax-button" onClick={walk} disabled={moving}>
              {map.nextLabel}
            </button>
          )}
        </div>
      )}
    </section>
  );
}
