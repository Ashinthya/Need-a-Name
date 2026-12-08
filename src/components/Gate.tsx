"use client";

import { useState, type FormEvent } from "react";
import { content } from "@/content";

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

export default function Gate({ onUnlock }: { onUnlock: () => void }) {
  const [value, setValue] = useState("");
  const [hint, setHint] = useState<string[] | null>(null);
  const [hintRound, setHintRound] = useState(0);
  const [error, setError] = useState("");
  const [tries, setTries] = useState(0);
  const [shaking, setShaking] = useState(false);
  const [opening, setOpening] = useState(false);

  function submit(e: FormEvent) {
    e.preventDefault();
    if (opening || !value.trim()) return;
    if (normalize(value) === normalize(gate.answer)) {
      setError("");
      setOpening(true);
      window.setTimeout(onUnlock, 900); // the card glows, then the doors open
    } else {
      setError(gate.wrong[tries % gate.wrong.length]);
      setTries((t) => t + 1);
      setShaking(true);
    }
  }

  function showHint() {
    setHint(jumble(gate.answer));
    setHintRound((r) => r + 1);
  }

  return (
    <div className="gate-card w-full max-w-md">
      <section
        className={`parchment w-full px-7 py-10 text-center sm:px-10 ${
          shaking ? "shake" : ""
        } ${opening ? "unlocking" : ""}`}
        onAnimationEnd={(e) => e.animationName === "shake" && setShaking(false)}
      >
        <Crest />

        <p className="eyebrow mt-5">{gate.eyebrow}</p>
        <h1 className="font-display mt-3 text-2xl leading-snug text-ink sm:text-[1.7rem]">
          {gate.prompt}
        </h1>

        <form onSubmit={submit} className="mt-8">
          <label htmlFor="name" className="sr-only">
            {gate.prompt}
          </label>
          <input
            id="name"
            value={value}
            onChange={(e) => {
              setValue(e.target.value);
              if (error) setError("");
            }}
            placeholder={gate.placeholder}
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            disabled={opening}
            className="ink-input w-full"
          />

          <p className="mt-3 min-h-6 text-[1.05rem] italic text-maroon" role="status" aria-live="polite">
            {opening ? gate.opening : error}
          </p>

          <button type="submit" disabled={opening} className="wax-button mt-4">
            {gate.submitLabel}
          </button>
        </form>

        <div className="mt-8 border-t border-ink/15 pt-6">
          {hint ? (
            <div>
              <div key={hintRound} className="flex justify-center gap-2" aria-label={`Jumbled letters: ${hint.join(" ")}`}>
                {hint.map((l, i) => (
                  <span key={i} className="tile" style={{ animationDelay: `${i * 90}ms` }}>
                    {l}
                  </span>
                ))}
              </div>
              <p className="mt-3 text-sm italic text-ink/70">{gate.hintCaption}</p>
              <button type="button" onClick={showHint} className="link-button mt-1">
                {gate.reshuffleLabel}
              </button>
            </div>
          ) : (
            <button type="button" onClick={showHint} className="link-button">
              {gate.hintLabel}
            </button>
          )}
        </div>
      </section>
    </div>
  );
}

function Crest() {
  // A simple wand-and-star mark drawn inline (no borrowed artwork).
  return (
    <svg viewBox="0 0 64 64" className="crest mx-auto h-14 w-14" aria-hidden>
      <circle cx="32" cy="32" r="29" fill="none" stroke="currentColor" strokeWidth="1.5" opacity=".55" />
      <circle cx="32" cy="32" r="24" fill="none" stroke="currentColor" strokeWidth=".8" opacity=".35" />
      <path d="M17 47 L41 23" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
      <path d="M17 47 L22 42" stroke="currentColor" strokeWidth="4.5" strokeLinecap="round" />
      <path
        d="M45 13 l1.8 4.6 4.6 1.8 -4.6 1.8 -1.8 4.6 -1.8 -4.6 -4.6 -1.8 4.6 -1.8z"
        fill="currentColor"
      />
      <circle cx="50" cy="31" r="1.3" fill="currentColor" />
      <circle cx="35" cy="15" r="1" fill="currentColor" />
    </svg>
  );
}
