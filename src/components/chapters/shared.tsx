// Small pieces the chapters share.
/* eslint-disable @next/next/no-img-element */
// (Photos are whatever the user drops in public/photos, at unknown sizes, so a
// plain <img> with object-fit is simpler than next/image here.)

import type { Origin } from "../Experience";

/** A photo from content.ts, or a labelled placeholder frame when there isn't one yet. */
export function Photo({ src, className = "" }: { src: string; className?: string }) {
  if (!src) {
    return (
      <div className={`photo-placeholder ${className}`}>
        <span>Add a photo in content.ts</span>
      </div>
    );
  }
  return <img src={src} alt="" className={`photo ${className}`} />;
}

/** The centre of an element as a point on screen, in viewport %. */
export function originOf(el: Element | null | undefined): Origin | undefined {
  if (!el) return undefined;
  const r = el.getBoundingClientRect();
  return {
    x: ((r.left + r.width / 2) / window.innerWidth) * 100,
    y: ((r.top + r.height / 2) / window.innerHeight) * 100,
  };
}

export function prefersReducedMotion() {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}
