"use client";

import { useState } from "react";
import { content } from "@/content";

const { letter } = content;

export default function Letter() {
  const [open, setOpen] = useState(false);

  if (!open) {
    return (
      <section className="fade-in flex flex-col items-center text-center">
        <div className="envelope">
          <div className="envelope-flap" />
          <div className="relative z-10 flex h-full flex-col items-center justify-end pb-7">
            <p className="font-display text-xl text-ink">{letter.envelopeTo}</p>
            <p className="mt-1 text-sm italic text-ink/65">{letter.envelopeNote}</p>
          </div>
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="seal"
            aria-label={letter.openLabel}
          >
            <span className="font-display">{letter.sealLetter}</span>
          </button>
        </div>
        <button type="button" onClick={() => setOpen(true)} className="mt-8 text-gold-soft link-button">
          {letter.openLabel}
        </button>
      </section>
    );
  }

  const lines = [letter.greeting, ...letter.paragraphs];

  return (
    <article className="parchment unfold w-full max-w-2xl px-7 py-12 sm:px-14 sm:py-16">
      {lines.map((text, i) => (
        <p
          key={i}
          className={`ink-reveal ${i === 0 ? "font-display text-2xl text-ink" : "mt-6 text-[1.2rem] leading-relaxed text-ink/90"}`}
          style={{ animationDelay: `${0.6 + i * 0.9}s` }}
        >
          {text}
        </p>
      ))}

      <div className="ink-reveal mt-12 text-right" style={{ animationDelay: `${0.6 + lines.length * 0.9}s` }}>
        <p className="text-[1.2rem] italic text-ink/80">{letter.signOff}</p>
        <p className="font-display mt-1 text-xl text-ink">{letter.signature}</p>
      </div>

      <p
        className="ink-reveal mt-14 text-center text-sm italic tracking-wide text-ink/55"
        style={{ animationDelay: `${1.4 + lines.length * 0.9}s` }}
      >
        {letter.footer}
      </p>
    </article>
  );
}
