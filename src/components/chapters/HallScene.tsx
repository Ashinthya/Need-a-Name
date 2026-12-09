"use client";

// The Great Hall in 3D. The room is the Sketchfab Great Hall model, lit in
// Blender with Cycles (floating candles, braziers, the fireplace, moonlight
// through the windows and the open roof) and baked into a light map, so the
// browser gets path-traced light for the price of one texture. On top of that,
// everything that moves is live: the floating candles and their flames, the
// brazier and hearth fires, the enchanted sky above the open trusses, shafts
// of moonlight, dust drifting in the candlelight, and her six memory candles.
//
// Assets: public/models/ (hall.glb, hall-light.webp, candle-plain.glb,
// candle-drip.glb). Source scene: assets-raw/hall/hall-bake.blend.

import { useEffect, useRef, type RefObject } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";
import gsap from "gsap";
import { prefersReducedMotion } from "./shared";
import { BRAZIERS, CANDLES, FIREPLACE, HEAD_TABLE, LIGHT_SCALE } from "./hallLights";

type V3 = [number, number, number];

// ---------------------------------------------------------------- assets

type HallAssets = {
  hall: THREE.Group;
  light: THREE.Texture;
  plain: THREE.Mesh;
  drip: THREE.Mesh[];
};

let assets: Promise<HallAssets> | null = null;

/** Start downloading the hall. Safe to call many times; called from the gate. */
export function preloadHall() {
  if (!assets) {
    assets = loadAssets().catch((err) => {
      assets = null; // let a later visit try again
      throw err;
    });
  }
  return assets;
}

async function loadAssets(): Promise<HallAssets> {
  const gltf = new GLTFLoader();
  const [hall, plain, drip, light] = await Promise.all([
    gltf.loadAsync("/models/hall.glb"),
    gltf.loadAsync("/models/candle-plain.glb"),
    gltf.loadAsync("/models/candle-drip.glb"),
    new THREE.TextureLoader().loadAsync("/models/hall-light.webp"),
  ]);
  // The light map uses glTF's texture convention and the second UV set.
  light.flipY = false;
  light.colorSpace = THREE.SRGBColorSpace;
  light.channel = 1;
  const meshes = (root: THREE.Object3D) => {
    const out: THREE.Mesh[] = [];
    root.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) out.push(o as THREE.Mesh);
    });
    return out;
  };
  return { hall: hall.scene, light, plain: meshes(plain.scene)[0], drip: meshes(drip.scene) };
}

// ---------------------------------------------------------------- shaders

// Everything that floats bobs the same way, so a flame stays on its candle.
const BOB = /* glsl */ `
  uniform float uTime;
  uniform float uBob;
  vec3 bob(vec3 p, float phase, float amount) {
    p.y += sin(uTime * 0.55 + phase) * uBob * amount;
    p.x += sin(uTime * 0.31 + phase * 1.7) * uBob * 0.4 * amount;
    p.z += cos(uTime * 0.27 + phase * 1.3) * uBob * 0.3 * amount;
    return p;
  }
`;

const FOG = /* glsl */ `
  uniform vec3 uFogColor;
  uniform float uFogDensity;
  vec3 fogged(vec3 col, float depth) {
    float f = 1.0 - exp(-uFogDensity * uFogDensity * depth * depth);
    return mix(col, uFogColor, f);
  }
`;

// Wax lit from its own flame: brightest at the top, warm, a little translucent.
const candleVertex = /* glsl */ `
  ${BOB}
  #ifdef USE_INSTANCING
    attribute float aPhase;
    attribute float aBob;
  #endif
  varying vec2 vUv;
  varying float vH;
  varying float vDepth;
  varying vec3 vNormalV;
  void main() {
    vUv = uv;
    vH = position.y;
    #ifdef USE_INSTANCING
      vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
      wp.xyz = bob(wp.xyz, aPhase, aBob);
      vNormalV = normalize(mat3(viewMatrix) * mat3(modelMatrix) * mat3(instanceMatrix) * normal);
    #else
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vNormalV = normalize(normalMatrix * normal);
    #endif
    vec4 mv = viewMatrix * wp;
    vDepth = -mv.z;
    gl_Position = projectionMatrix * mv;
  }
`;

const candleFragment = /* glsl */ `
  ${FOG}
  uniform sampler2D map;
  uniform float uUseMap;
  uniform vec3 uTint;
  uniform float uGlow;
  varying vec2 vUv;
  varying float vH;
  varying float vDepth;
  varying vec3 vNormalV;
  void main() {
    vec3 base = mix(uTint, texture2D(map, vUv).rgb, uUseMap);
    float top = smoothstep(0.5, 1.0, vH);
    float rim = pow(1.0 - abs(vNormalV.z), 2.0);
    vec3 warm = vec3(1.0, 0.72, 0.45);
    vec3 col = base * warm * (0.16 + 1.1 * top + 0.25 * rim) * uGlow;
    gl_FragColor = vec4(fogged(col, vDepth), 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

// Billboarded flames. The quad's base sits on the wick.
const flameVertex = /* glsl */ `
  ${BOB}
  attribute vec3 aPos;
  attribute float aSize;
  attribute float aPhase;
  attribute float aBob;
  attribute float aLevel;
  uniform float uHalo;
  varying vec2 vUv;
  varying float vPhase;
  varying float vLevel;
  varying float vDepth;
  void main() {
    vUv = uv;
    vPhase = aPhase;
    vLevel = aLevel;
    vec3 wp = bob(aPos, aPhase, aBob);
    vec4 mv = viewMatrix * vec4(wp, 1.0);
    float flick = 1.0 + 0.1 * sin(uTime * 13.0 + aPhase * 7.0) + 0.07 * sin(uTime * 23.0 + aPhase * 3.0);
    float s = aSize * mix(1.0, 0.0, step(aLevel, 0.001)) * (0.35 + 0.65 * aLevel);
    if (uHalo > 0.5) {
      // Halo: centred a little above the wick, breathing with the flame.
      mv.xy += position.xy * s * flick;
      mv.y += s * 0.08;
    } else {
      mv.xy += vec2(position.x * s * 0.5, position.y * s * flick);
    }
    vDepth = -mv.z;
    gl_Position = projectionMatrix * mv;
  }
`;

const flameFragment = /* glsl */ `
  uniform float uTime;
  uniform float uIntensity;
  varying vec2 vUv;
  varying float vPhase;
  varying float vLevel;
  void main() {
    float y = vUv.y;
    vec2 p = vec2(vUv.x * 2.0 - 1.0, y);
    // The tip sways; the base holds still on the wick.
    p.x += sin(uTime * 7.0 + vPhase * 5.0 + y * 4.0) * 0.18 * y * y;
    p.x += sin(uTime * 17.0 + vPhase * 2.0) * 0.05 * y;
    float w = smoothstep(0.0, 0.2, y) * (1.0 - pow(y, 1.5)) + 0.03;
    float d = abs(p.x) / w;
    float body = smoothstep(1.0, 0.45, d) * smoothstep(0.0, 0.06, y) * smoothstep(1.0, 0.7, y);
    float core = smoothstep(0.55, 0.0, d) * smoothstep(0.7, 0.12, y) * smoothstep(0.02, 0.12, y);
    vec3 col = mix(vec3(1.0, 0.28, 0.04), vec3(1.0, 0.68, 0.28), smoothstep(0.0, 0.9, body));
    col = mix(col, vec3(1.0, 0.95, 0.82), core);
    float blue = smoothstep(0.22, 0.02, y) * smoothstep(0.9, 0.2, d);
    col = mix(col, vec3(0.25, 0.4, 1.0), blue * 0.55);
    gl_FragColor = vec4(col * uIntensity * (1.0 + core * 1.5), body * vLevel);
  }
`;

const haloFragment = /* glsl */ `
  uniform float uIntensity;
  uniform vec3 uColor;
  varying vec2 vUv;
  varying float vLevel;
  void main() {
    vec2 c = vUv - 0.5;
    float g = exp(-dot(c, c) * 18.0);
    gl_FragColor = vec4(uColor * uIntensity, g * vLevel);
  }
`;

// A slow gold ring around each unlit memory candle, with an ember on the wick.
const ringFragment = /* glsl */ `
  uniform float uTime;
  varying vec2 vUv;
  varying float vPhase;
  varying float vLevel;
  void main() {
    vec2 c = vUv - 0.5;
    float r = length(c);
    float pulse = 0.5 + 0.5 * sin(uTime * 2.2 + vPhase);
    float radius = mix(0.34, 0.42, pulse);
    float ring = exp(-pow((r - radius) / 0.018, 2.0)) * mix(0.45, 1.0, pulse);
    float glow = exp(-r * r * 30.0) * 0.35;
    float ember = exp(-dot(c - vec2(0.0, 0.07), c - vec2(0.0, 0.07)) * 2200.0) * 2.5;
    vec3 col = vec3(1.0, 0.76, 0.38) * (ring + glow) + vec3(1.0, 0.45, 0.12) * ember;
    gl_FragColor = vec4(col * 1.6, clamp(ring + glow + ember, 0.0, 1.0) * vLevel);
  }
`;

// The enchanted ceiling: night sky, slow clouds, the moon, twinkling stars.
const skyVertex = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = position;
    vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    gl_Position = p.xyww;
  }
`;

const skyFragment = /* glsl */ `
  uniform float uTime;
  uniform float uGlow;
  varying vec3 vDir;
  float hash(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
  float hash2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash2(i), hash2(i + vec2(1, 0)), f.x), mix(hash2(i + vec2(0, 1)), hash2(i + vec2(1, 1)), f.x), f.y);
  }
  float fbm(vec2 p) {
    float v = 0.0, a = 0.5;
    for (int i = 0; i < 5; i++) { v += a * noise(p); p *= 2.03; a *= 0.5; }
    return v;
  }
  void main() {
    vec3 d = normalize(vDir);
    float h = clamp(d.y, 0.0, 1.0);
    vec3 col = mix(vec3(0.035, 0.045, 0.1), vec3(0.008, 0.01, 0.03), pow(h, 0.7));
    vec3 moonDir = normalize(vec3(-0.45, 0.78, -0.42));
    float m = max(dot(d, moonDir), 0.0);
    // Stars on a cell grid over the sphere.
    vec3 sp = d * 180.0;
    vec3 id = floor(sp);
    float r = hash(id);
    vec3 f = fract(sp) - 0.5 - (vec3(hash(id + 1.3), hash(id + 2.7), hash(id + 4.1)) - 0.5) * 0.6;
    float star = step(0.975, r) * smoothstep(0.22, 0.0, length(f)) * (0.55 + 0.45 * sin(uTime * (1.0 + r * 3.0) + r * 60.0));
    col += vec3(0.85, 0.9, 1.0) * star * 2.2 * smoothstep(0.02, 0.25, h) * (1.0 - smoothstep(0.96, 0.995, m));
    // Clouds drifting across, lit from the moon's side.
    vec2 cp = d.xz / (d.y + 0.3) * 1.4 + vec2(uTime * 0.012, uTime * 0.005);
    float c = smoothstep(0.42, 0.85, fbm(cp));
    vec3 cloud = mix(vec3(0.05, 0.055, 0.09), vec3(0.32, 0.34, 0.45), pow(m, 6.0));
    col = mix(col, cloud, c * 0.8 * smoothstep(0.0, 0.2, h));
    // The moon and its glow.
    col += vec3(0.45, 0.55, 0.8) * pow(m, 40.0) * 0.5;
    col += vec3(1.0, 0.97, 0.9) * smoothstep(0.9991, 0.9994, m) * 3.5 * (1.0 - c * 0.7);
    gl_FragColor = vec4(col * uGlow, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

// A shaft of moonlight: a widening sheet with drifting streaks.
const shaftVertex = /* glsl */ `
  uniform float uSpread;
  varying vec2 vUv;
  void main() {
    vUv = uv;
    vec3 p = position;
    p.x *= mix(1.0, uSpread, uv.y);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }
`;

const shaftFragment = /* glsl */ `
  uniform float uTime;
  uniform float uOpacity;
  uniform vec3 uColor;
  varying vec2 vUv;
  void main() {
    float across = sin(3.14159 * vUv.x);
    across *= across;
    float along = smoothstep(0.0, 0.1, vUv.y) * pow(1.0 - vUv.y, 1.3);
    float n = (0.5 + 0.5 * sin(vUv.x * 29.0 + uTime * 0.17)) * (0.5 + 0.5 * sin(vUv.x * 11.0 - uTime * 0.11 + 1.3));
    gl_FragColor = vec4(uColor, across * along * (0.45 + 0.55 * n) * uOpacity);
  }
`;

const moteVertex = /* glsl */ `
  uniform float uTime;
  uniform float uPx;
  attribute float aSeed;
  varying float vAlpha;
  void main() {
    vec3 p = position;
    p.x += sin(uTime * 0.07 + aSeed * 6.0) * 0.6;
    p.y += sin(uTime * 0.05 + aSeed * 9.0) * 0.4 + mod(uTime * 0.03 + aSeed * 10.0, 1.0) * 0.3;
    p.z += cos(uTime * 0.06 + aSeed * 4.0) * 0.6;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    float depth = -mv.z;
    gl_PointSize = max(1.0, 0.035 * uPx / depth);
    vAlpha = (0.5 + 0.5 * sin(uTime * 0.8 + aSeed * 20.0)) * smoothstep(30.0, 6.0, depth) * smoothstep(0.5, 2.0, depth);
    gl_Position = projectionMatrix * mv;
  }
`;

const moteFragment = /* glsl */ `
  varying float vAlpha;
  void main() {
    vec2 c = gl_PointCoord - 0.5;
    float g = exp(-dot(c, c) * 14.0);
    gl_FragColor = vec4(vec3(1.0, 0.8, 0.55) * 1.4, g * vAlpha * 0.5);
  }
`;

// ---------------------------------------------------------------- helpers

type Flame = { pos: V3; size: number; phase: number; bob: number; level: number };

/** One instanced quad per flame, sharing a set of per-flame attributes. */
function flameGeometry(flames: Flame[], halo: boolean) {
  const base = new THREE.PlaneGeometry(1, 1);
  if (!halo) base.translate(0, 0.5, 0);
  const g = new THREE.InstancedBufferGeometry();
  g.index = base.index;
  g.setAttribute("position", base.getAttribute("position"));
  g.setAttribute("uv", base.getAttribute("uv"));
  const n = flames.length;
  const pos = new Float32Array(n * 3);
  const size = new Float32Array(n);
  const phase = new Float32Array(n);
  const bob = new Float32Array(n);
  const level = new Float32Array(n);
  flames.forEach((f, i) => {
    pos.set(f.pos, i * 3);
    size[i] = f.size;
    phase[i] = f.phase;
    bob[i] = f.bob;
    level[i] = f.level;
  });
  g.setAttribute("aPos", new THREE.InstancedBufferAttribute(pos, 3));
  g.setAttribute("aSize", new THREE.InstancedBufferAttribute(size, 1));
  g.setAttribute("aPhase", new THREE.InstancedBufferAttribute(phase, 1));
  g.setAttribute("aBob", new THREE.InstancedBufferAttribute(bob, 1));
  g.setAttribute("aLevel", new THREE.InstancedBufferAttribute(level, 1));
  g.instanceCount = n;
  base.dispose();
  return g;
}

function seeded(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** Where the six memory candles hang: laid out in screen space so they fit any shape of screen. */
export type Slot = { left: number; top: number };

// ---------------------------------------------------------------- component

type Props = {
  slots: Slot[];
  lit: ReadonlySet<number>;
  allLit: boolean;
  /** The invisible memory buttons; each frame they're moved over their candle. */
  anchors: RefObject<(HTMLElement | null)[]>;
  onReady: () => void;
  onFail: () => void;
};

const BOB_AMOUNT = 0.07;
const CANDLE_H = 0.36;
const MEMORY_H = 0.5;
const REST = { x: 0.9, y: 2.3, z: 13, lookY: 3.3 };
const START = { x: 0.6, y: 1.9, z: 21.5, lookY: 2.6 };

export default function HallScene({ slots, lit, allLit, anchors, onReady, onFail }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const api = useRef<{ setLit: (lit: ReadonlySet<number>) => void; setAllLit: (on: boolean) => void } | null>(null);
  const callbacks = useRef({ onReady, onFail });
  const latest = useRef({ lit, allLit });
  useEffect(() => {
    callbacks.current = { onReady, onFail };
    latest.current = { lit, allLit };
  });

  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    let disposed = false;
    let cleanup = () => {};

    preloadHall()
      .then((a) => {
        if (disposed) return;
        try {
          cleanup = build(el, a);
        } catch (err) {
          console.error(err);
          callbacks.current.onFail();
        }
      })
      .catch((err) => {
        console.error(err);
        if (!disposed) callbacks.current.onFail();
      });

    function build(el: HTMLCanvasElement, a: HallAssets) {
      const still = prefersReducedMotion();
      const small = Math.min(window.innerWidth, window.innerHeight) < 700;
      const renderer = new THREE.WebGLRenderer({ canvas: el, antialias: false, powerPreference: "high-performance" });
      renderer.toneMapping = THREE.AgXToneMapping;
      renderer.toneMappingExposure = 1.6;
      renderer.outputColorSpace = THREE.SRGBColorSpace;

      const scene = new THREE.Scene();
      const fogColor = new THREE.Color(0.05, 0.034, 0.022);
      const fogDensity = 0.008;
      scene.fog = new THREE.FogExp2(fogColor, fogDensity);
      const camera = new THREE.PerspectiveCamera(52, 1, 0.05, 300);

      const disposables: { dispose: () => void }[] = [];
      const time = { value: 0 };
      const bobU = { value: still ? 0 : BOB_AMOUNT };
      const glow = { value: 1 };
      const common = { uTime: time, uBob: bobU, uFogColor: { value: fogColor }, uFogDensity: { value: fogDensity } };

      // --- the hall, lit by the bake
      const hall = a.hall.clone(true);
      // LIGHT_SCALE undoes the 8-bit packing, PI undoes three's 1/PI on light
      // maps, and the boost matches Blender's Filmic view of the same bake.
      const lightBase = LIGHT_SCALE * Math.PI * 3.2;
      // Stone and wood read warm in candlelight, as in the Blender stills.
      const CANDLE_WARM = new THREE.Color(1.07, 0.97, 0.84);
      // The house tables and benches: their dark wood sits in the candles'
      // shadow in the bake, so lift them until the grain shows.
      const TABLE_WOOD = "b1233fb9_dds";
      const TABLE_LIFT = 2.3;
      // The owl lectern's light-map islands baked dark; light it like stone in candlelight instead.
      const LECTERN = new Set(["12ccc4a2_dds", "5209b550_dds", "66c7a492_dds"]);
      const hallMaterials: THREE.MeshBasicMaterial[] = [];
      const aniso = renderer.capabilities.getMaxAnisotropy();
      hall.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (!mesh.isMesh) return;
        const old = mesh.material as THREE.MeshStandardMaterial;
        if (old.map) old.map.anisotropy = aniso;
        const isWindow = old.name === "4f85e217_dds";
        const mat = isWindow
          ? new THREE.MeshBasicMaterial({ map: old.map, color: new THREE.Color(1.95, 2.2, 3.0), side: old.side })
          : LECTERN.has(old.name)
            ? new THREE.MeshBasicMaterial({ map: old.map, color: new THREE.Color(0.62, 0.47, 0.33), side: THREE.DoubleSide })
            : new THREE.MeshBasicMaterial({ map: old.map, color: old.color.clone().multiply(CANDLE_WARM).multiplyScalar(old.map?.name === TABLE_WOOD ? TABLE_LIFT : 1), lightMap: a.light, lightMapIntensity: lightBase, side: old.side });
        if (!isWindow && !LECTERN.has(old.name)) hallMaterials.push(mat);
        disposables.push(mat);
        mesh.material = mat;
      });
      scene.add(hall);

      // --- the enchanted ceiling
      const skyGeo = new THREE.SphereGeometry(150, 48, 24);
      const skyMat = new THREE.ShaderMaterial({
        vertexShader: skyVertex,
        fragmentShader: skyFragment,
        uniforms: { uTime: time, uGlow: { value: 1 } },
        side: THREE.BackSide,
        depthWrite: false,
      });
      const sky = new THREE.Mesh(skyGeo, skyMat);
      sky.renderOrder = -1;
      sky.frustumCulled = false;
      scene.add(sky);
      disposables.push(skyGeo, skyMat);

      // --- floating candles (and the head table's candelabras)
      const rand = seeded(11);
      type Candle = { base: V3; h: number; phase: number; bob: number };
      const candles: Candle[] = CANDLES.map((p) => ({
        base: [p[0], p[1] - CANDLE_H - 0.01, p[2]],
        h: CANDLE_H * (0.8 + rand() * 0.4),
        phase: rand() * Math.PI * 2,
        bob: 0.6 + rand() * 0.8,
      }));
      HEAD_TABLE.forEach((p) => {
        for (const dx of [-0.28, 0, 0.28]) {
          const h = dx === 0 ? 0.34 : 0.26;
          candles.push({ base: [p[0] + dx, p[1] - 0.34, p[2]], h, phase: 0, bob: 0 });
        }
      });
      const candleGeo = a.plain.geometry.clone();
      candleGeo.setAttribute("aPhase", new THREE.InstancedBufferAttribute(Float32Array.from(candles.map((c) => c.phase)), 1));
      candleGeo.setAttribute("aBob", new THREE.InstancedBufferAttribute(Float32Array.from(candles.map((c) => c.bob)), 1));
      const plainMap = (a.plain.material as THREE.MeshStandardMaterial).map;
      const candleMat = new THREE.ShaderMaterial({
        vertexShader: candleVertex,
        fragmentShader: candleFragment,
        uniforms: { ...common, map: { value: plainMap }, uUseMap: { value: plainMap ? 1 : 0 }, uTint: { value: new THREE.Color(0.85, 0.8, 0.65) }, uGlow: glow },
      });
      const candleMesh = new THREE.InstancedMesh(candleGeo, candleMat, candles.length);
      const m4 = new THREE.Matrix4();
      const q = new THREE.Quaternion();
      candles.forEach((c, i) => {
        q.setFromEuler(new THREE.Euler((rand() - 0.5) * 0.06, rand() * Math.PI * 2, (rand() - 0.5) * 0.06));
        m4.compose(new THREE.Vector3(...c.base), q, new THREE.Vector3(c.h, c.h, c.h));
        candleMesh.setMatrixAt(i, m4);
      });
      candleMesh.frustumCulled = false;
      scene.add(candleMesh);
      disposables.push(candleGeo, candleMat);

      // --- flames: candles, braziers, the hearth
      const flames: Flame[] = candles.map((c) => ({
        pos: [c.base[0], c.base[1] + c.h - 0.012, c.base[2]],
        size: c.bob ? 0.11 : 0.085,
        phase: c.phase,
        bob: c.bob,
        level: 1,
      }));
      const fires: Flame[] = [];
      BRAZIERS.forEach((p) => {
        for (let k = 0; k < 5; k++) {
          const ang = rand() * Math.PI * 2;
          const r = rand() * 0.28;
          fires.push({ pos: [p[0] + Math.cos(ang) * r, p[1] - 0.22, p[2] + Math.sin(ang) * r], size: 0.2 + rand() * 0.26, phase: rand() * 40, bob: 0, level: 0.7 });
        }
      });
      for (let k = 0; k < 9; k++) {
        fires.push({ pos: [FIREPLACE[0] - 0.15 + rand() * 0.3, 0.3, FIREPLACE[2] - 0.75 + (k / 8) * 1.5], size: 0.35 + rand() * 0.35, phase: rand() * 40, bob: 0, level: 0.7 });
      }
      const allFlames = [...flames, ...fires];
      const flameMat = new THREE.ShaderMaterial({
        vertexShader: flameVertex,
        fragmentShader: flameFragment,
        uniforms: { ...common, uHalo: { value: 0 }, uIntensity: { value: 2.6 } },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const flameGeo = flameGeometry(allFlames, false);
      const flameMesh = new THREE.Mesh(flameGeo, flameMat);
      flameMesh.frustumCulled = false;
      scene.add(flameMesh);

      // Soft light around every flame: the candle glow hangs in the air.
      const haloFlames = allFlames.map((f, i) => (i < flames.length ? { ...f, size: 0.9 } : { ...f, size: f.size * 2.6, level: 0.35 }));
      const haloGeo = flameGeometry(haloFlames, true);
      const haloMat = new THREE.ShaderMaterial({
        vertexShader: flameVertex,
        fragmentShader: haloFragment,
        uniforms: { ...common, uHalo: { value: 1 }, uIntensity: { value: 0.16 }, uColor: { value: new THREE.Color(1, 0.6, 0.28) } },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const haloMesh = new THREE.Mesh(haloGeo, haloMat);
      haloMesh.frustumCulled = false;
      scene.add(haloMesh);
      disposables.push(flameGeo, flameMat, haloGeo, haloMat);

      // --- moonlight: through the great window and down from the left windows
      const shaftGeo = new THREE.PlaneGeometry(1, 1);
      shaftGeo.translate(0, 0.5, 0);
      const shaftMats: THREE.ShaderMaterial[] = [];
      const shaft = (from: V3, to: V3, width: number, spread: number, opacity: number) => {
        const dir = new THREE.Vector3(...to).sub(new THREE.Vector3(...from));
        const length = dir.length();
        dir.normalize();
        const mat = new THREE.ShaderMaterial({
          vertexShader: shaftVertex,
          fragmentShader: shaftFragment,
          uniforms: { uTime: time, uSpread: { value: spread }, uOpacity: { value: opacity }, uColor: { value: new THREE.Color(0.78, 0.8, 0.92) } },
          transparent: true,
          depthWrite: false,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
        });
        shaftMats.push(mat);
        const group = new THREE.Group();
        for (let k = 0; k < 3; k++) {
          const sheet = new THREE.Mesh(shaftGeo, mat);
          sheet.scale.set(width, length, 1);
          sheet.rotation.y = (k / 3) * Math.PI;
          group.add(sheet);
        }
        group.position.set(...from);
        group.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
        scene.add(group);
      };
      shaft([0.7, 11, -22.3], [0.3, 0, -6], 4.5, 1.8, 0.09);
      shaft([-1.5, 8, -22.3], [-1.8, 0, -9], 2.2, 1.6, 0.06);
      for (const z of [17.24, 12.02, 3.65, -1.57, -8.87, -14.06]) {
        shaft([-9.2, 7.5, -z], [-2.5, 0, -z - 2.2], 1.4, 2.2, 0.05);
      }
      disposables.push(shaftGeo, ...shaftMats);

      // --- dust in the candlelight
      const moteCount = small ? 420 : 900;
      const motePos = new Float32Array(moteCount * 3);
      const moteSeed = new Float32Array(moteCount);
      for (let i = 0; i < moteCount; i++) {
        motePos.set([(rand() - 0.5) * 16, 0.4 + rand() * 11, -20 + rand() * 40], i * 3);
        moteSeed[i] = rand();
      }
      const moteGeo = new THREE.BufferGeometry();
      moteGeo.setAttribute("position", new THREE.BufferAttribute(motePos, 3));
      moteGeo.setAttribute("aSeed", new THREE.BufferAttribute(moteSeed, 1));
      const pxU = { value: 1 };
      const moteMat = new THREE.ShaderMaterial({
        vertexShader: moteVertex,
        fragmentShader: moteFragment,
        uniforms: { uTime: time, uPx: pxU },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const motes = new THREE.Points(moteGeo, moteMat);
      motes.frustumCulled = false;
      scene.add(motes);
      disposables.push(moteGeo, moteMat);

      // --- her memory candles
      const n = slots.length;
      const memPhase = Array.from({ length: n }, () => rand() * Math.PI * 2);
      const memBase: THREE.Vector3[] = Array.from({ length: n }, () => new THREE.Vector3());
      const memMeshes: THREE.InstancedMesh[] = [];
      const memGeos: THREE.BufferGeometry[] = [];
      a.drip.forEach((src) => {
        const g = src.geometry.clone();
        g.setAttribute("aPhase", new THREE.InstancedBufferAttribute(Float32Array.from(memPhase), 1));
        g.setAttribute("aBob", new THREE.InstancedBufferAttribute(new Float32Array(n).fill(0.6), 1));
        const srcMat = src.material as THREE.MeshStandardMaterial;
        const isWick = srcMat.name === "CHAR";
        const mat = new THREE.ShaderMaterial({
          vertexShader: candleVertex,
          fragmentShader: candleFragment,
          uniforms: { ...common, map: { value: null }, uUseMap: { value: 0 }, uTint: { value: isWick ? new THREE.Color(0.02, 0.02, 0.02) : srcMat.color.clone().multiplyScalar(1.05) }, uGlow: { value: 1.25 } },
        });
        const mesh = new THREE.InstancedMesh(g, mat, n);
        mesh.frustumCulled = false;
        scene.add(mesh);
        memMeshes.push(mesh);
        memGeos.push(g);
        disposables.push(g, mat);
      });
      const memFlameSpecs: Flame[] = memPhase.map((phase) => ({ pos: [0, 0, 0], size: 0.15, phase, bob: 0.6, level: 0 }));
      const memFlameGeo = flameGeometry(memFlameSpecs, false);
      const memHaloGeo = flameGeometry(memFlameSpecs.map((f) => ({ ...f, size: 1.3 })), true);
      const memRingGeo = flameGeometry(memFlameSpecs.map((f) => ({ ...f, size: 0.5, level: 1 })), true);
      const memFlame = new THREE.Mesh(memFlameGeo, flameMat);
      const memHaloMat = haloMat.clone();
      memHaloMat.uniforms = { ...common, uHalo: { value: 1 }, uIntensity: { value: 0.35 }, uColor: { value: new THREE.Color(1, 0.62, 0.3) } };
      const memHalo = new THREE.Mesh(memHaloGeo, memHaloMat);
      const ringMat = new THREE.ShaderMaterial({
        vertexShader: flameVertex,
        fragmentShader: ringFragment,
        uniforms: { ...common, uHalo: { value: 1 } },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const memRing = new THREE.Mesh(memRingGeo, ringMat);
      for (const m of [memFlame, memHalo, memRing]) {
        m.frustumCulled = false;
        m.renderOrder = 2;
        scene.add(m);
      }
      disposables.push(memFlameGeo, memHaloGeo, memRingGeo, memHaloMat, ringMat);
      const levels = new Array(n).fill(0);

      // Lay the memory candles out from the resting camera, in screen space.
      const restCam = new THREE.PerspectiveCamera();
      function placeMemories() {
        restCam.copy(camera);
        restCam.position.set(REST.x, REST.y, REST.z);
        restCam.lookAt(REST.x, REST.lookY, -12);
        restCam.updateMatrixWorld();
        restCam.updateProjectionMatrix();
        const v = new THREE.Vector3();
        const flameA = memFlameGeo.getAttribute("aPos") as THREE.InstancedBufferAttribute;
        const haloA = memHaloGeo.getAttribute("aPos") as THREE.InstancedBufferAttribute;
        const ringA = memRingGeo.getAttribute("aPos") as THREE.InstancedBufferAttribute;
        slots.forEach((s, i) => {
          // The candle area: across the screen, between the title and the bottom.
          const ndcX = ((s.left / 100) * 2 - 1) * 0.84;
          const ndcY = 1 - 2 * (0.36 + (s.top / 100) * 0.42);
          const depth = 4.6 + (i % 3) * 0.7;
          v.set(ndcX, ndcY, 0.5).unproject(restCam).sub(restCam.position).normalize();
          const centre = restCam.position.clone().addScaledVector(v, depth / v.dot(restCam.getWorldDirection(new THREE.Vector3())));
          memBase[i].copy(centre).add(new THREE.Vector3(0, -MEMORY_H * 0.55, 0));
          m4.compose(memBase[i], new THREE.Quaternion().setFromEuler(new THREE.Euler(0, memPhase[i], 0)), new THREE.Vector3(MEMORY_H, MEMORY_H, MEMORY_H));
          memMeshes.forEach((mesh) => mesh.setMatrixAt(i, m4));
          const tip: V3 = [memBase[i].x, memBase[i].y + MEMORY_H * 0.97, memBase[i].z];
          flameA.setXYZ(i, ...tip);
          haloA.setXYZ(i, ...tip);
          ringA.setXYZ(i, tip[0], tip[1] - MEMORY_H * 0.15, tip[2]);
        });
        memMeshes.forEach((mesh) => (mesh.instanceMatrix.needsUpdate = true));
        flameA.needsUpdate = haloA.needsUpdate = ringA.needsUpdate = true;
      }

      function applyLevels() {
        const fl = memFlameGeo.getAttribute("aLevel") as THREE.InstancedBufferAttribute;
        const hl = memHaloGeo.getAttribute("aLevel") as THREE.InstancedBufferAttribute;
        const rl = memRingGeo.getAttribute("aLevel") as THREE.InstancedBufferAttribute;
        levels.forEach((l, i) => {
          fl.setX(i, l);
          hl.setX(i, l);
          rl.setX(i, 1 - Math.min(1, l * 1.5));
        });
        fl.needsUpdate = hl.needsUpdate = rl.needsUpdate = true;
      }

      // --- post: bloom on the flames and the windows
      const composer = new EffectComposer(renderer);
      composer.addPass(new RenderPass(scene, camera));
      const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), small ? 0.5 : 0.6, 0.55, 0.88);
      composer.addPass(bloom);
      composer.addPass(new OutputPass());
      // Candlelight grade: AgX keeps the highlights soft but drains colour, so
      // warm the white balance and give back some saturation, to match the
      // amber look of the Blender stills the doors open onto.
      composer.addPass(
        new ShaderPass({
          uniforms: { tDiffuse: { value: null } },
          vertexShader: /* glsl */ `
            varying vec2 vUv;
            void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
          `,
          fragmentShader: /* glsl */ `
            uniform sampler2D tDiffuse;
            varying vec2 vUv;
            void main() {
              vec4 c = texture2D(tDiffuse, vUv);
              // Warm the stone and wood most; ease off on the bright window.
              float l0 = dot(c.rgb, vec3(0.2126, 0.7152, 0.0722));
              vec3 col = c.rgb * mix(vec3(1.12, 0.99, 0.82), vec3(1.0, 1.0, 0.98), smoothstep(0.35, 0.9, l0));
              float l = dot(col, vec3(0.2126, 0.7152, 0.0722));
              col = mix(vec3(l), col, 1.12);
              col = mix(col, col * col * (3.0 - 2.0 * col), 0.18);
              gl_FragColor = vec4(clamp(col, 0.0, 1.0), c.a);
            }
          `,
        }),
      );

      // --- camera: a slow walk in, then she can look around a little
      const cam = { ...(still ? REST : START) };
      const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
      const look = new THREE.Vector3();
      function placeCamera(t: number) {
        const driftX = still ? 0 : Math.sin(t * 0.11) * 0.25;
        camera.position.set(cam.x + driftX + pointer.x * 0.5, cam.y + pointer.y * 0.2, cam.z);
        look.set(cam.x + pointer.x * 2.2 + driftX * 0.5, cam.lookY + pointer.y * 0.9, -12);
        camera.lookAt(look);
      }

      function resize() {
        const w = window.innerWidth;
        const h = window.innerHeight;
        const dpr = Math.min(window.devicePixelRatio, small ? 1.5 : 1.75);
        renderer.setPixelRatio(dpr);
        renderer.setSize(w, h, false);
        composer.setPixelRatio(dpr);
        composer.setSize(w, h);
        bloom.resolution.set(w / 2, h / 2);
        camera.aspect = w / h;
        camera.fov = w / h < 0.8 ? 70 : w / h < 1.2 ? 60 : 52;
        camera.updateProjectionMatrix();
        pxU.value = h * dpr;
        placeMemories();
      }
      resize();
      window.addEventListener("resize", resize);

      const onPointer = (e: PointerEvent) => {
        if (e.pointerType !== "mouse") return;
        pointer.tx = (e.clientX / window.innerWidth) * 2 - 1;
        pointer.ty = -((e.clientY / window.innerHeight) * 2 - 1);
      };
      window.addEventListener("pointermove", onPointer);

      // Project each memory candle to the screen, with the same bob as the shader.
      const proj = new THREE.Vector3();
      function moveAnchors() {
        const els = anchors.current;
        if (!els) return;
        const w = window.innerWidth;
        const h = window.innerHeight;
        for (let i = 0; i < n; i++) {
          const elx = els[i];
          if (!elx) continue;
          const ph = memPhase[i];
          const amt = 0.6 * bobU.value;
          const t = time.value;
          proj.set(
            memBase[i].x + Math.sin(t * 0.31 + ph * 1.7) * 0.4 * amt,
            memBase[i].y + MEMORY_H * 0.55 + Math.sin(t * 0.55 + ph) * amt,
            memBase[i].z + Math.cos(t * 0.27 + ph * 1.3) * 0.3 * amt,
          );
          proj.project(camera);
          elx.style.transform = `translate3d(${((proj.x + 1) / 2) * w}px, ${((1 - proj.y) / 2) * h}px, 0)`;
        }
      }

      if (process.env.NODE_ENV !== "production") {
        // Dev handle for tuning the look from the console.
        (window as unknown as { __hall?: object }).__hall = { renderer, scene, camera, cam, hallMaterials, bloom, glow };
      }

      const clock = new THREE.Clock();
      let first = true;
      let raf = 0;
      function frame() {
        raf = requestAnimationFrame(frame);
        const t = clock.getElapsedTime();
        time.value = t;
        pointer.x += (pointer.tx - pointer.x) * 0.04;
        pointer.y += (pointer.ty - pointer.y) * 0.04;
        // The whole room breathes with the candlelight.
        const flicker = still ? 1 : 1 + 0.025 * Math.sin(t * 7.3) + 0.018 * Math.sin(t * 12.9 + 1.7) + 0.012 * Math.sin(t * 3.1);
        for (const m of hallMaterials) m.lightMapIntensity = lightBase * glow.value * flicker;
        placeCamera(t);
        moveAnchors();
        composer.render();
        if (first) {
          first = false;
          callbacks.current.onReady();
          if (!still) gsap.to(cam, { ...REST, duration: 9, ease: "power2.inOut" });
        }
      }
      frame();

      api.current = {
        setLit(next) {
          for (let i = 0; i < n; i++) {
            const target = next.has(i) ? 1 : 0;
            if (levels[i] === target) continue;
            const box = { v: levels[i] };
            gsap.to(box, {
              v: target,
              duration: still ? 0.01 : 1.1,
              ease: "power2.out",
              onUpdate: () => {
                levels[i] = box.v;
                applyLevels();
              },
            });
          }
        },
        setAllLit(on) {
          gsap.to(glow, { value: on ? 1.22 : 1, duration: still ? 0.01 : 2.4, ease: "sine.inOut" });
          gsap.to(skyMat.uniforms.uGlow, { value: on ? 1.35 : 1, duration: still ? 0.01 : 3, ease: "sine.inOut" });
        },
      };

      // Catch up with anything she lit while the hall was still loading.
      api.current.setLit(latest.current.lit);
      if (latest.current.allLit) api.current.setAllLit(true);

      return () => {
        cancelAnimationFrame(raf);
        gsap.killTweensOf(cam);
        gsap.killTweensOf(glow);
        window.removeEventListener("resize", resize);
        window.removeEventListener("pointermove", onPointer);
        disposables.forEach((d) => d.dispose());
        bloom.dispose();
        composer.dispose();
        renderer.dispose();
        api.current = null;
      };
    }

    return () => {
      disposed = true;
      cleanup();
    };
    // Built once per visit; slots and anchors are stable.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    api.current?.setLit(lit);
  }, [lit]);

  useEffect(() => {
    api.current?.setAllLit(allLit);
  }, [allLit]);

  return <canvas ref={canvas} className="hall-canvas" aria-hidden />;
}
