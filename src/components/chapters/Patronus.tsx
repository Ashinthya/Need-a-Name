"use client";

// Chapter 5: Expecto Patronum. She casts, silver light streams from the wand
// tip and gathers into Buckbeak: a hippogriff of light, built in real 3D out
// of points (see buckbeak.ts). He beats his wings, flies a wide loop round
// the dark, comes back to hover in front of her, and when she follows him
// flies off into the distance until he is a star: the way to the letter.
//
// Three.js draws him: the points are placed, flapped and streamed from the
// wand in the vertex shader, drawn additively, and given a bloom glow.

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { content } from "@/content";
import type { Origin } from "../Experience";
import { prefersReducedMotion } from "./shared";
import { buildBuckbeak, LEGS, NECK, SHOULDER, TAIL_ROOT } from "./buckbeak";

gsap.registerPlugin(useGSAP);

const { patronus } = content;

const FOV = 35;
const CAMERA_Z = 6.5;
const CAMERA_Y = 1.3; // a little above him, so his spread wings are seen from above, not edge-on
const LOOK = new THREE.Vector3(0, 0.15, 0);
const WAND_NDC_Y = -0.78; // the wand tip, in screen space (-1 bottom, 1 top)
const HOVER = { x: 0, y: -0.05, z: 0, ry: -0.85 }; // three-quarter view, facing her

const creatureVertex = /* glsl */ `
  uniform float uTime;
  uniform float uGather;
  uniform float uFlap;
  uniform float uFlapAmp;
  uniform float uPx;
  uniform float uScale;
  uniform float uGlow;
  uniform float uFocus;
  uniform vec3 uWand;
  uniform vec3 uShoulder;
  uniform float uGait;     // stride phase, radians
  uniform float uGaitAmp;  // how big the strides are
  uniform float uSpeed;    // 0 hovering .. 1 flying flat out
  uniform float uTailTime; // runs faster when he flies
  uniform vec3 uJoints[16];
  uniform vec2 uTailRoot;
  uniform vec2 uNeck;
  attribute vec3 aTarget;
  attribute vec4 aInfo; // part, seed, size, born
  attribute vec2 aRig;  // group, bone (see buckbeak.ts)
  varying float vAlpha;
  varying float vSeed;

  vec3 rotX(vec3 p, float a) {
    float c = cos(a), s = sin(a);
    return vec3(p.x, c * p.y - s * p.z, s * p.y + c * p.z);
  }

  // Turn p about c in his side plane; positive swings a hanging leg forward.
  vec2 turn(vec2 p, vec2 c, float a) {
    float co = cos(a), s = sin(a);
    p -= c;
    return c + vec2(co * p.x - s * p.y, s * p.x + co * p.y);
  }

  // One leg through a flying gallop. Each bone turns about its joint,
  // carrying everything below it, from the hoof up to the hip.
  vec2 stride(vec2 q, int leg, int bone) {
    bool front = leg < 2;
    // Hind left leads, hind right just after, then the front pair.
    float lead = leg == 2 ? 0.0 : leg == 3 ? 0.09 : leg == 0 ? 0.46 : 0.55;
    float ph = uGait - lead * 6.28318;
    float reach = sin(ph);                          // forward (+) or back (-)
    float fold = smoothstep(-0.2, 1.0, cos(ph));    // tucked while it swings forward
    vec4 a = front
      // shoulder reaches, elbow lifts, wrist folds back, talons curl
      ? vec4(0.5 * reach + 0.05, 0.35 * fold, -1.3 * fold, 0.8 * fold)
      // hip reaches, stifle and hock flex to bring the hoof up, hoof flips
      : vec4(0.45 * reach + 0.1, -0.3 * fold, 0.95 * fold, -0.8 * fold + 0.2 * reach);
    a *= uGaitAmp;
    int j = leg * 4;
    if (bone >= 3) q = turn(q, uJoints[j + 3].xy, a.w);
    if (bone >= 2) q = turn(q, uJoints[j + 2].xy, a.z);
    if (bone >= 1) q = turn(q, uJoints[j + 1].xy, a.y);
    return turn(q, uJoints[j].xy, a.x);
  }

  void main() {
    vec3 p = aTarget;
    float part = aInfo.x;
    float seed = aInfo.y;
    float group = aRig.x;

    if (group > 0.5 && group < 4.5) {
      p.xy = stride(p.xy, int(group - 0.5), int(aRig.y + 0.5));
    } else if (group > 4.5 && group < 5.5) {
      // The head nods with each wingbeat and looks about a little.
      float nod = 0.07 * sin(uFlap + 0.9) * uFlapAmp + 0.04 * sin(uTime * 0.6);
      p.xy = turn(p.xy, uNeck, nod);
    }

    if (part > 0.5 && part < 2.5) {
      // Wings beat about the shoulder; the tips trail the beat a little.
      float side = part < 1.5 ? 1.0 : -1.0;
      vec3 sh = vec3(uShoulder.xy, uShoulder.z * side);
      vec3 q = p - sh;
      float span = abs(q.z);
      float beat = uFlap - span * 1.3;
      float lift = 0.26 + uFlapAmp * sin(beat);
      q = rotX(q, -side * lift * (0.75 + 0.35 * span));
      q.x += 0.07 * span * cos(beat) * uFlapAmp;
      p = sh + q;
    } else if (part > 2.5) {
      // The tail hangs from the dock, lifts to stream out behind when he
      // flies, flicks with each wingbeat, and waves run down it like a whip,
      // each strand a little out of step so the hair moves loosely.
      float d = length(aTarget.xy - uTailRoot);
      float u = pow(min(d / 0.75, 1.0), 1.4);
      float strand = aRig.y * 6.28318;
      float lift = -0.15 - 0.6 * uSpeed + 0.1 * sin(uFlap - 0.6) * uFlapAmp;
      float whip = u * (0.32 + 0.12 * uSpeed) * sin(d * 5.0 - uTailTime * 3.2 + aRig.y * 0.6);
      p.xy = turn(p.xy, uTailRoot, lift + whip);
      float sway = d * 6.0 - uTailTime * 2.6;
      p.z += u * (0.22 * sin(sway + aRig.y * 0.8) + 0.07 * sin(uTailTime * 1.1 + strand));
      p.z *= 1.0 + 0.5 * uSpeed * u;
    }

    // Every point shimmers in place.
    p += 0.006 * vec3(sin(uTime * 2.3 + seed * 61.0), cos(uTime * 1.9 + seed * 47.0), sin(uTime * 2.7 + seed * 29.0));

    // A few points keep drifting off him as loose light.
    float alpha = 1.0;
    if (seed < 0.06) {
      float k = fract(uTime * 0.3 + seed * 37.0);
      p += vec3(-k * 0.7, k * 0.3, (seed * 16.7 - 0.5) * k * 0.6);
      alpha = 1.0 - k;
    }

    vec4 world = modelMatrix * vec4(p, 1.0);

    // Gathering: each point leaves the wand at its own moment and swirls into place.
    float t = clamp((uGather - aInfo.w) / 1.5, 0.0, 1.0);
    float e = 1.0 - pow(1.0 - t, 3.0);
    vec3 swirl = vec3(sin(seed * 91.0), cos(seed * 53.0), sin(seed * 27.0)) * 0.9 * sin(e * 3.14159);
    world.xyz = mix(uWand, world.xyz, e) + swirl;
    alpha *= step(0.0001, uGather - aInfo.w);

    vec4 mv = viewMatrix * world;
    gl_Position = projectionMatrix * mv;
    float depth = -mv.z;
    // Nearer parts burn brighter, so the far wing sits back.
    alpha *= clamp(1.0 - (depth - uFocus) * 0.45, 0.35, 1.3);
    vAlpha = alpha * uGlow;
    vSeed = seed;
    float wing = (part > 0.5 && part < 2.5) ? 1.25 : 1.0;
    gl_PointSize = max(2.0, 0.03 * wing * aInfo.z * uScale * uPx / depth);
  }
`;

const glowFragment = /* glsl */ `
  uniform float uTime;
  varying float vAlpha;
  varying float vSeed;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    if (d > 0.5) discard;
    float halo = smoothstep(0.5, 0.0, d);
    float core = smoothstep(0.22, 0.0, d);
    float twinkle = 0.7 + 0.3 * sin(uTime * 3.0 + vSeed * 80.0);
    vec3 colour = mix(vec3(0.45, 0.62, 1.0), vec3(0.95, 0.98, 1.0), core);
    gl_FragColor = vec4(colour, (halo * 0.16 + core * 0.5) * vAlpha * twinkle);
  }
`;

// His light: each point is a soft gaussian puff with no edge and no hard
// centre, so neighbouring points melt together into one glow, not dots.
const mistFragment = /* glsl */ `
  uniform float uTime;
  varying float vAlpha;
  varying float vSeed;
  void main() {
    vec2 c = gl_PointCoord - 0.5;
    float g = exp(-dot(c, c) * 16.0);
    if (g < 0.02) discard;
    float twinkle = 0.85 + 0.15 * sin(uTime * 2.0 + vSeed * 80.0);
    vec3 colour = mix(vec3(0.5, 0.66, 1.0), vec3(0.9, 0.95, 1.0), g * g);
    gl_FragColor = vec4(colour, g * 0.13 * vAlpha * twinkle);
  }
`;

// Faint motes of light drifting in the dark around him.
const moteVertex = /* glsl */ `
  uniform float uTime;
  uniform float uPx;
  uniform float uMotes;
  attribute float aSeed;
  varying float vAlpha;
  varying float vSeed;
  void main() {
    vec3 p = position;
    p.x += sin(uTime * 0.11 + aSeed * 20.0) * 0.35;
    p.y += cos(uTime * 0.08 + aSeed * 13.0) * 0.35 + uTime * 0.02 * (aSeed - 0.3);
    p.y = mod(p.y + 3.0, 6.0) - 3.0;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    vAlpha = uMotes * (0.18 + 0.18 * sin(uTime * 0.7 + aSeed * 40.0));
    vSeed = aSeed;
    gl_PointSize = max(1.0, (0.012 + aSeed * 0.012) * uPx / -mv.z);
  }
`;

export default function Patronus({ onDone }: { onDone: (origin?: Origin) => void }) {
  const root = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [cast, setCast] = useState(false);
  const [ready, setReady] = useState(false);
  const [leaving, setLeaving] = useState(false);

  // Everything the render loop reads, animated by GSAP.
  const rig = useRef({
    ...HOVER,
    rx: 0, // bank
    rz: 0, // pitch
    scale: 1,
    glow: 1,
    flapSpeed: 4.5,
    flapAmp: 0.35,
    gaitSpeed: 2.2, // strides, in radians a second
    gaitAmp: 0.45,
    speed: 0,
    idle: 1,
    motes: 0,
  });
  const castAt = useRef<number | null>(null);
  const gl = useRef<{ project: () => Origin } | null>(null);
  const sequence = useRef<gsap.core.Timeline | null>(null);

  // Entrance.
  useGSAP(
    () => {
      const tl = gsap.timeline({ defaults: { ease: "power3.out" } });
      tl.from(".patronus-head > *", { autoAlpha: 0, y: 14, duration: 1.3, stagger: 0.2 }, 0.4);
      tl.from(".patronus-cast", { autoAlpha: 0, y: 14, duration: 1 }, 1.4);
      tl.to(rig.current, { motes: 1, duration: 3, ease: "sine.inOut" }, 0.5);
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

  // The Three.js scene.
  useEffect(() => {
    const el = canvas.current;
    if (!el) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas: el, antialias: false, powerPreference: "high-performance" });
    } catch {
      return; // No WebGL: the chapter still works, just without him.
    }
    renderer.setClearColor(0x000000, 1); // the canvas is screen-blended over the page

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 50);
    camera.position.set(0, CAMERA_Y, CAMERA_Z);
    camera.lookAt(LOOK);

    const small = Math.min(window.innerWidth, window.innerHeight) < 600;
    const model = buildBuckbeak(small ? 1.1 : 1.4);

    const geometry = new THREE.BufferGeometry();
    // `position` is required by three; the shader uses aTarget.
    geometry.setAttribute("position", new THREE.BufferAttribute(model.target, 3));
    geometry.setAttribute("aTarget", new THREE.BufferAttribute(model.target, 3));
    geometry.setAttribute("aInfo", new THREE.BufferAttribute(model.info, 4));
    geometry.setAttribute("aRig", new THREE.BufferAttribute(model.rig, 2));

    const uniforms = {
      uTime: { value: 0 },
      uGather: { value: -1 },
      uFlap: { value: 0 },
      uFlapAmp: { value: 0.35 },
      uPx: { value: 800 },
      uScale: { value: 1 },
      uGlow: { value: 1 },
      uFocus: { value: CAMERA_Z },
      uWand: { value: new THREE.Vector3(0, -2, 1) },
      uShoulder: { value: new THREE.Vector3(SHOULDER.x, SHOULDER.y, SHOULDER.z) },
      uGait: { value: 0 },
      uGaitAmp: { value: 0.5 },
      uSpeed: { value: 0 },
      uTailTime: { value: 0 },
      uJoints: { value: LEGS.flat().map(([x, y, z]) => new THREE.Vector3(x, y, z)) },
      uTailRoot: { value: new THREE.Vector2(TAIL_ROOT.x, TAIL_ROOT.y) },
      uNeck: { value: new THREE.Vector2(NECK.x, NECK.y) },
    };
    const material = new THREE.ShaderMaterial({
      uniforms,
      vertexShader: creatureVertex,
      fragmentShader: mistFragment,
      transparent: true,
      depthWrite: false,
      depthTest: false,
      blending: THREE.AdditiveBlending,
    });
    const creature = new THREE.Points(geometry, material);
    creature.frustumCulled = false; // points start at the wand, far outside his bounds
    creature.rotation.order = "YZX"; // yaw, then pitch, then bank about his own body
    scene.add(creature);

    // Motes.
    const MOTES = small ? 260 : 520;
    const motePos = new Float32Array(MOTES * 3);
    const moteSeed = new Float32Array(MOTES);
    for (let i = 0; i < MOTES; i++) {
      motePos[i * 3] = (Math.random() - 0.5) * 11;
      motePos[i * 3 + 1] = (Math.random() - 0.5) * 6;
      motePos[i * 3 + 2] = -4 + Math.random() * 6;
      moteSeed[i] = Math.random();
    }
    const moteGeometry = new THREE.BufferGeometry();
    moteGeometry.setAttribute("position", new THREE.BufferAttribute(motePos, 3));
    moteGeometry.setAttribute("aSeed", new THREE.BufferAttribute(moteSeed, 1));
    const moteUniforms = { uTime: uniforms.uTime, uPx: uniforms.uPx, uMotes: { value: 0 } };
    const moteMaterial = new THREE.ShaderMaterial({
      uniforms: moteUniforms,
      vertexShader: moteVertex,
      fragmentShader: glowFragment,
      transparent: true,
      depthWrite: false,
      depthTest: false,
      blending: THREE.AdditiveBlending,
    });
    const motes = new THREE.Points(moteGeometry, moteMaterial);
    motes.frustumCulled = false;
    scene.add(motes);

    // Bloom gives the silver its glow.
    const composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));
    const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.5, 0.8, 0.05);
    composer.addPass(bloom);

    // How big he is and how far he flies, fitted to the screen.
    let fit = 1;
    let reach = 1;
    const resize = () => {
      const w = el.clientWidth || window.innerWidth;
      const h = el.clientHeight || window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
      renderer.setPixelRatio(dpr);
      renderer.setSize(w, h, false);
      composer.setPixelRatio(dpr);
      composer.setSize(w, h);
      bloom.resolution.set(w / 2, h / 2);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      const half = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
      uniforms.uPx.value = (h * dpr) / (2 * half);
      const viewH = 2 * CAMERA_Z * half;
      const viewW = viewH * camera.aspect;
      fit = Math.min(0.92, viewW / 3.1, viewH / 3.3);
      reach = Math.min(1, viewW / 6.5);
      // The wand tip: where the bottom-centre of the screen meets the plane z = 1.
      camera.updateMatrixWorld();
      const ray = new THREE.Vector3(0, WAND_NDC_Y, 0.5).unproject(camera).sub(camera.position).normalize();
      const k = (1 - camera.position.z) / ray.z;
      uniforms.uWand.value.copy(camera.position).addScaledVector(ray, k);
    };
    resize();
    window.addEventListener("resize", resize);

    // A little parallax with the pointer, so he reads as solid.
    const pointer = { x: 0, y: 0 };
    const onPointer = (e: PointerEvent) => {
      pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
      pointer.y = (e.clientY / window.innerHeight) * 2 - 1;
    };
    window.addEventListener("pointermove", onPointer);

    // Wingbeats, strides and the tail each keep their own running phase, so
    // changing speed never makes them jump.
    const phase = { flap: 0, gait: 0, tail: 0, rate: 1 };

    const placeCreature = (time: number) => {
      const r = rig.current;
      // Each downstroke lifts him; each stride rocks him nose to tail.
      const bob = -0.05 * Math.cos(phase.flap) * r.flapAmp;
      const rock = 0.05 * Math.sin(phase.gait + 0.6) * r.gaitAmp;
      creature.position.set(r.x * reach, r.y + bob + r.idle * Math.sin(time * 1.2) * 0.06, r.z);
      creature.rotation.set(r.rx, r.ry + r.idle * Math.sin(time * 0.35) * 0.3, r.rz + rock);
      creature.scale.setScalar(r.scale * fit);
    };

    gl.current = {
      // Where he is on screen, as viewport percentages.
      project: () => {
        creature.updateMatrixWorld();
        const v = creature.position.clone().project(camera);
        return { x: ((v.x + 1) / 2) * 100, y: ((1 - v.y) / 2) * 100 };
      },
    };

    let last = performance.now();
    const tick = () => {
      const now = performance.now();
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      const time = now / 1000;
      const r = rig.current;
      phase.flap += dt * phase.rate * r.flapSpeed;
      phase.gait += dt * phase.rate * r.gaitSpeed;
      phase.tail += dt * phase.rate * (1 + r.speed * 0.7);

      uniforms.uTime.value = time % 1000;
      uniforms.uGather.value = castAt.current === null ? -1 : (now - castAt.current) / 1000;
      uniforms.uFlap.value = phase.flap;
      uniforms.uFlapAmp.value = r.flapAmp;
      uniforms.uGait.value = phase.gait;
      uniforms.uGaitAmp.value = r.gaitAmp;
      uniforms.uSpeed.value = r.speed;
      uniforms.uTailTime.value = phase.tail;
      uniforms.uScale.value = r.scale * fit;
      uniforms.uGlow.value = r.glow;
      moteUniforms.uMotes.value = r.motes;
      placeCreature(time);

      camera.position.x += (pointer.x * 0.35 - camera.position.x) * 0.04;
      camera.position.y += (CAMERA_Y - pointer.y * 0.2 - camera.position.y) * 0.04;
      camera.lookAt(LOOK);
      uniforms.uFocus.value = camera.position.distanceTo(creature.position);

      composer.render();
    };
    gsap.ticker.add(tick);

    // While developing: window.__patronus lets you pause and pose him.
    if (process.env.NODE_ENV !== "production") {
      (window as unknown as Record<string, unknown>).__patronus = { rig: rig.current, phase, sequence };
    }

    return () => {
      gsap.ticker.remove(tick);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onPointer);
      sequence.current?.kill();
      gl.current = null;
      geometry.dispose();
      material.dispose();
      moteGeometry.dispose();
      moteMaterial.dispose();
      bloom.dispose();
      composer.dispose();
      renderer.dispose();
    };
  }, []);

  function castSpell() {
    if (cast) return;
    setCast(true);
    castAt.current = performance.now();

    gsap.to(".patronus-head, .patronus-cast", { autoAlpha: 0, y: -10, duration: 0.8 });
    gsap.fromTo(".patronus-wand", { opacity: 0 }, { opacity: 1, duration: 0.25, yoyo: true, repeat: 1, repeatDelay: 1.6 });

    const r = rig.current;
    const tl = gsap.timeline({ onComplete: () => setReady(true) });
    sequence.current = tl;

    // Taking shape: wings stirring as the light gathers.
    tl.to(r, { flapAmp: 0.55, duration: 2.5, ease: "sine.inOut" }, 0);

    if (prefersReducedMotion() || !gl.current) {
      tl.to(r, { flapAmp: 0.25, flapSpeed: 3, gaitAmp: 0.2, gaitSpeed: 1.5, duration: 1.5 }, 2.5);
      return;
    }

    // Off he goes: up and away to the right...
    tl.to(r, { flapSpeed: 7.5, flapAmp: 0.85, idle: 0, duration: 0.6 }, 3.2);
    tl.to(r, { gaitSpeed: 5.2, gaitAmp: 1, speed: 1, duration: 1, ease: "sine.inOut" }, 3.2);
    tl.to(r, { ry: 0.5, rx: -0.2, duration: 0.8, ease: "sine.inOut" }, 3.4);
    tl.to(r, { rz: 0.25, duration: 0.8, ease: "sine.inOut" }, 3.4);
    tl.to(r, { x: 2.4, z: -3.2, y: 0.9, duration: 2.2, ease: "sine.inOut" }, 3.4);
    tl.to(r, { rz: 0, duration: 1, ease: "sine.inOut" }, 4.4);
    // ...banks round behind...
    tl.to(r, { ry: Math.PI + 0.64, duration: 1.6, ease: "power1.inOut" }, 5.2);
    tl.to(r, { rx: -0.55, duration: 0.8, ease: "sine.inOut" }, 5.2);
    tl.to(r, { rx: -0.1, duration: 0.8, ease: "sine.inOut" }, 6.0);
    // ...sweeps past close by on the left...
    tl.to(r, { x: -2.3, z: 0.9, y: 0.3, duration: 2.4, ease: "sine.inOut" }, 5.6);
    tl.to(r, { ry: Math.PI * 2 + 0.24, duration: 1.4, ease: "power1.inOut" }, 7.6);
    tl.to(r, { rx: -0.5, duration: 0.7, ease: "sine.inOut" }, 7.6);
    tl.to(r, { rx: 0, duration: 0.7, ease: "sine.inOut" }, 8.3);
    // ...and comes back to hover in front of her.
    tl.to(r, { x: HOVER.x, y: HOVER.y, z: HOVER.z, duration: 2, ease: "power2.out" }, 8.0);
    tl.to(r, { ry: Math.PI * 2 + HOVER.ry, duration: 1.6, ease: "power2.inOut" }, 9.0);
    tl.to(r, { flapSpeed: 4.5, flapAmp: 0.5, duration: 1.5, ease: "sine.inOut" }, 9.0);
    tl.to(r, { gaitSpeed: 2.2, gaitAmp: 0.45, speed: 0, duration: 1.8, ease: "sine.inOut" }, 9.0);
    tl.to(r, { idle: 1, duration: 1.5, ease: "sine.inOut" }, 9.4);
  }

  // He leads the way: banks round, beats hard and flies off into the far
  // distance, until he is a single star. The way on opens from that star.
  function follow() {
    setLeaving(true);
    sequence.current?.kill();
    gsap.to(".patronus-ready", { autoAlpha: 0, duration: 0.6 });
    const r = rig.current;
    const done = () => onDone(gl.current?.project() ?? { x: 50, y: 30 });

    if (prefersReducedMotion() || !gl.current) {
      gsap.to(r, { scale: 0.02, glow: 2.5, flapAmp: 0.1, idle: 0, duration: 1.6, ease: "power2.in", onComplete: done });
      return;
    }

    // Turn to his right until he faces away from her (heading -z).
    const away = Math.PI / 2;
    const turn = (((away - r.ry) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);

    const tl = gsap.timeline({ onComplete: done });
    sequence.current = tl;
    // Gathers himself: wings and legs into full flight.
    tl.to(r, { idle: 0, flapSpeed: 8, flapAmp: 0.9, gaitSpeed: 5.5, gaitAmp: 1, speed: 1, duration: 0.6, ease: "sine.inOut" }, 0);
    // Banks round to face the distance...
    tl.to(r, { ry: r.ry + turn, duration: 1.2, ease: "power2.inOut" }, 0.1);
    tl.to(r, { rx: -0.45, duration: 0.6, ease: "sine.inOut" }, 0.1);
    tl.to(r, { rx: 0, duration: 0.6, ease: "sine.inOut" }, 0.7);
    // ...and flies off, climbing, faster and faster, smaller and smaller.
    tl.to(r, { rz: 0.22, duration: 0.8, ease: "sine.inOut" }, 0.6);
    tl.to(r, { z: -16, y: 1.8, x: 0.3, duration: 3.2, ease: "power1.in" }, 0.5);
    // Far off, his light gathers into one bright star.
    tl.to(r, { scale: 0.35, glow: 3, duration: 0.9, ease: "power2.in" }, 2.8);
  }

  return (
    <section ref={root} className="patronus-chapter">
      <div className="patronus-fog" aria-hidden />
      <canvas ref={canvas} className="patronus-canvas" aria-hidden />
      <div className="patronus-wand" aria-hidden />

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
