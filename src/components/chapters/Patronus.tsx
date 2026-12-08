"use client";

// Chapter 5: Expecto Patronum. She casts, silver light streams from the wand
// tip and gathers into the shape of her Patronus (a drawn stag for 🦌, else
// the silhouette of the emoji in content.ts), which gallops round the dark, comes back, and finally
// shrinks into a point of light that becomes the way to the letter.

import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { content } from "@/content";
import type { Origin } from "../Experience";
import { prefersReducedMotion } from "./shared";

gsap.registerPlugin(useGSAP);

const { patronus } = content;

const COUNT = 1400;
const CENTRE_Y = 0.44; // where the Patronus stands, as a share of the height

type Particle = {
  x: number;
  y: number;
  tx: number; // target in the shape, -0.5..0.5
  ty: number;
  born: number; // seconds after casting when it leaves the wand
  ease: number; // how quickly it follows its target
  size: number;
  phase: number;
};

type Spark = { x: number; y: number; vx: number; vy: number; life: number };

// A standing stag facing right, drawn on a 240px canvas. Emoji deer read as a
// blob once they are dust, so the stag is drawn from simple strokes instead.
function drawStag(g: CanvasRenderingContext2D) {
  g.fillStyle = g.strokeStyle = "#fff";
  g.lineCap = g.lineJoin = "round";
  const ellipse = (x: number, y: number, rx: number, ry: number, rot = 0) => {
    g.beginPath();
    g.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
    g.fill();
  };
  const line = (width: number, ...pts: number[]) => {
    g.lineWidth = width;
    g.beginPath();
    g.moveTo(pts[0], pts[1]);
    for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]);
    g.stroke();
  };
  // Body, chest and haunch.
  ellipse(108, 134, 50, 21, -0.04);
  ellipse(148, 130, 20, 23, 0.2);
  ellipse(70, 132, 21, 20);
  // Neck, head, muzzle, ear, tail.
  line(19, 150, 124, 170, 80);
  ellipse(178, 72, 12, 9, 0.5);
  line(10, 178, 72, 196, 86);
  ellipse(166, 62, 7, 3.5, -0.7);
  line(6, 52, 122, 44, 134);
  // Legs: thigh, shin, hoof.
  line(9, 154, 144, 158, 174);
  line(6, 158, 174, 155, 204);
  line(9, 140, 146, 136, 176);
  line(6, 136, 176, 140, 204);
  line(11, 74, 140, 84, 170);
  line(6, 84, 170, 74, 204);
  line(10, 88, 144, 96, 174);
  line(6, 96, 174, 90, 204);
  // Antlers: two beams sweeping back, each with tines.
  line(5, 172, 64, 164, 44, 156, 26, 144, 10);
  line(4, 165, 46, 180, 36);
  line(4, 158, 30, 172, 18);
  line(3.5, 151, 18, 156, 6);
  line(5, 180, 62, 184, 42, 190, 24, 200, 10);
  line(4, 184, 44, 198, 38);
  line(4, 189, 28, 202, 22);
}

// Points inside the Patronus's silhouette, normalised to -0.5..0.5 and
// centred. A good share sit on the outline so the shape reads at a glance.
function shapePoints(glyph: string, count: number) {
  const S = 240;
  const c = document.createElement("canvas");
  c.width = c.height = S;
  const g = c.getContext("2d", { willReadFrequently: true });
  const inside: { x: number; y: number }[] = [];
  const edge: { x: number; y: number }[] = [];
  if (g) {
    if (glyph === "🦌" || /stag|deer/i.test(glyph)) {
      drawStag(g);
    } else {
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.font = `${S * 0.78}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`;
      g.fillText(glyph, S / 2, S / 2 + S * 0.04);
    }
    const data = g.getImageData(0, 0, S, S).data;
    const solid = (x: number, y: number) =>
      x >= 0 && y >= 0 && x < S && y < S && data[(y * S + x) * 4 + 3] > 120;
    let minX = S, maxX = 0, minY = S, maxY = 0;
    for (let y = 0; y < S; y++) {
      for (let x = 0; x < S; x++) {
        if (!solid(x, y)) continue;
        minX = Math.min(minX, x); maxX = Math.max(maxX, x);
        minY = Math.min(minY, y); maxY = Math.max(maxY, y);
        const isEdge = !solid(x - 2, y) || !solid(x + 2, y) || !solid(x, y - 2) || !solid(x, y + 2);
        if (isEdge) edge.push({ x, y });
        else if (x % 2 === 0 && y % 2 === 0) inside.push({ x, y });
      }
    }
    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;
    for (const list of [inside, edge]) {
      for (const p of list) {
        p.x = (p.x - cx) / S;
        p.y = (p.y - cy) / S;
      }
    }
  }
  // Nothing drawn (no emoji font): a soft round glow instead.
  if (inside.length + edge.length < 50) {
    const round: { x: number; y: number }[] = [];
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = Math.sqrt(Math.random()) * 0.32;
      round.push({ x: Math.cos(a) * r, y: Math.sin(a) * r });
    }
    return round;
  }
  const edges = Math.min(edge.length, Math.round(count * 0.45));
  return gsap.utils.shuffle([
    ...gsap.utils.shuffle(edge).slice(0, edges),
    ...gsap.utils.shuffle(inside).slice(0, count - edges),
  ]);
}

export default function Patronus({ onDone }: { onDone: (origin?: Origin) => void }) {
  const root = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [cast, setCast] = useState(false);
  const [ready, setReady] = useState(false);
  const [leaving, setLeaving] = useState(false);

  // Shared with the render loop.
  const particles = useRef<Particle[]>([]);
  const sparks = useRef<Spark[]>([]);
  const form = useRef({ ox: 0, oy: 0, scale: 1, facing: 1, glow: 1 });
  const castAt = useRef<number | null>(null);
  const sequence = useRef<gsap.core.Timeline | null>(null);

  // Entrance.
  useGSAP(
    () => {
      const tl = gsap.timeline({ defaults: { ease: "power3.out" } });
      tl.from(".patronus-head > *", { autoAlpha: 0, y: 14, duration: 1.3, stagger: 0.2 }, 0.4);
      tl.from(".patronus-cast", { autoAlpha: 0, y: 14, duration: 1 }, 1.4);
    },
    { scope: root },
  );

  useGSAP(
    () => {
      if (!ready) return;
      gsap.from(".patronus-ready > *", { autoAlpha: 0, y: 12, duration: 1.4, stagger: 0.3, ease: "power2.out" });
    },
    { scope: root, dependencies: [ready] },
  );

  // The render loop: canvas sized to the screen, particles drawn additively.
  useEffect(() => {
    const el = canvas.current;
    const ctx = el?.getContext("2d");
    if (!el || !ctx) return;
    let w = 0;
    let h = 0;
    let dpr = 1;
    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = el.clientWidth;
      h = el.clientHeight;
      el.width = w * dpr;
      el.height = h * dpr;
    };
    resize();
    window.addEventListener("resize", resize);

    let last = performance.now();
    const tick = () => {
      const now = performance.now();
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      if (castAt.current === null) return;

      const elapsed = (now - castAt.current) / 1000;
      const f = form.current;
      const size = Math.min(w * 0.95, h * 0.72) * f.scale;
      const cx = w / 2 + f.ox * w;
      const cy = h * CENTRE_Y + f.oy * h;
      const wandX = w / 2;
      const wandY = h * 0.9;
      ctx.globalCompositeOperation = "lighter";

      // Wand tip light while the spell is streaming.
      if (elapsed < 3) {
        const a = Math.max(0, 1 - elapsed / 3);
        const grad = ctx.createRadialGradient(wandX, wandY, 0, wandX, wandY, 60);
        grad.addColorStop(0, `rgba(235,245,255,${0.9 * a})`);
        grad.addColorStop(1, "rgba(170,200,255,0)");
        ctx.fillStyle = grad;
        ctx.fillRect(wandX - 60, wandY - 60, 120, 120);
      }

      const follow = (k: number) => 1 - Math.pow(1 - k, dt * 60);
      for (const p of particles.current) {
        if (elapsed < p.born) continue;
        const tx = cx + p.tx * size * f.facing + Math.sin(now / 700 + p.phase) * 1.2;
        const ty = cy + p.ty * size + Math.cos(now / 900 + p.phase) * 1.2;
        const before = p.x;
        p.x += (tx - p.x) * follow(p.ease);
        p.y += (ty - p.y) * follow(p.ease);
        // Fast movers shed sparks.
        if (Math.abs(p.x - before) > 3 && Math.random() < 0.02 && sparks.current.length < 500) {
          sparks.current.push({ x: p.x, y: p.y, vx: (Math.random() - 0.5) * 20, vy: 10 + Math.random() * 25, life: 1 });
        }
        const twinkle = 0.65 + 0.35 * Math.sin(now / 300 + p.phase * 3);
        ctx.fillStyle = `rgba(150,185,255,${0.07 * f.glow})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * 3.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = `rgba(225,238,255,${0.75 * twinkle * f.glow})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }

      sparks.current = sparks.current.filter((s) => (s.life -= dt * 1.2) > 0);
      for (const s of sparks.current) {
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        ctx.fillStyle = `rgba(210,228,255,${0.6 * s.life})`;
        ctx.beginPath();
        ctx.arc(s.x, s.y, 1.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalCompositeOperation = "source-over";
    };
    gsap.ticker.add(tick);
    return () => {
      gsap.ticker.remove(tick);
      window.removeEventListener("resize", resize);
      sequence.current?.kill();
    };
  }, []);

  function castSpell() {
    if (cast) return;
    setCast(true);
    const el = canvas.current;
    const w = el?.clientWidth ?? window.innerWidth;
    const h = el?.clientHeight ?? window.innerHeight;
    const points = shapePoints(patronus.animal, COUNT);
    particles.current = points.map((pt, i) => ({
      x: w / 2 + (Math.random() - 0.5) * 6,
      y: h * 0.9 + (Math.random() - 0.5) * 6,
      tx: pt.x,
      ty: pt.y,
      born: (i / points.length) * 1.8,
      ease: 0.06 + Math.random() * 0.08,
      size: 0.7 + Math.random() * 1.3,
      phase: Math.random() * Math.PI * 2,
    }));
    castAt.current = performance.now();

    gsap.to(".patronus-head, .patronus-cast", { autoAlpha: 0, y: -10, duration: 0.8 });

    // Once formed it gallops off one way, turns, crosses back and returns.
    const f = form.current;
    const tl = gsap.timeline({ onComplete: () => setReady(true) });
    sequence.current = tl;
    if (prefersReducedMotion()) {
      tl.to({}, { duration: 2.5 });
    } else {
      tl.to(f, { ox: 0.26, oy: -0.05, duration: 1.6, ease: "power1.inOut" }, 3.2);
      tl.to(f, { facing: -1, duration: 0.7, ease: "sine.inOut" }, 4.6);
      tl.to(f, { ox: -0.26, oy: 0.03, duration: 2.2, ease: "sine.inOut" }, 4.7);
      tl.to(f, { facing: 1, duration: 0.7, ease: "sine.inOut" }, 6.7);
      tl.to(f, { ox: 0, oy: 0, duration: 1.6, ease: "power2.inOut" }, 6.8);
    }
  }

  // It gathers itself into a single point of light, which opens the way on.
  function follow() {
    setLeaving(true);
    gsap.to(".patronus-ready", { autoAlpha: 0, duration: 0.6 });
    gsap.to(form.current, {
      scale: 0.03,
      glow: 2.2,
      duration: 1.6,
      ease: "power2.in",
      onComplete: () => onDone({ x: 50, y: CENTRE_Y * 100 }),
    });
  }

  return (
    <section ref={root} className="patronus-chapter">
      <div className="patronus-fog" aria-hidden />
      <canvas ref={canvas} className="patronus-canvas" aria-hidden />

      <header className="patronus-head text-center">
        <p className="eyebrow-light">{patronus.eyebrow}</p>
        <h1 className="font-display mt-3 text-balance text-3xl text-[#e3ebf7] sm:text-4xl">{patronus.title}</h1>
        <p className="mt-3 italic text-[#d5deec]/70">{patronus.note}</p>
      </header>

      {!cast && (
        <button type="button" className="patronus-cast wax-button" onClick={castSpell}>
          {patronus.castLabel}
        </button>
      )}

      {ready && (
        <div className="patronus-ready text-center" inert={leaving}>
          <p className="mx-auto max-w-md text-[1.15rem] italic text-[#e3ebf7]">{patronus.caption}</p>
          <button type="button" className="wax-button mt-5" onClick={follow}>
            {patronus.followLabel}
          </button>
        </div>
      )}
    </section>
  );
}
