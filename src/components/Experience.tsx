"use client";

// The whole journey, in order:
//
//   opening   tap to begin, the owl film            -> clouds
//   gate      type the name                         -> through the doors
//   hall      Great Hall: light the memory candles  -> spilled ink
//   map       the Marauder's Map of your places     -> silver mist
//   pensieve  dive into memories                    -> darkness
//   mirror    the Mirror of Erised: wishes for her  -> darkness
//   patronus  her Patronus, Buckbeak, forms and flies -> its light
//   letter    the envelope, then the letter
//
// Each chapter calls onDone when it is finished (after its own exit
// animation), optionally with the point the next transition should spread from.

import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import gsap from "gsap";
import { useLenis } from "lenis/react";
import Backdrop, { type BackdropHandle, type Scene } from "./Backdrop";
import Opening from "./Opening";
import Gate from "./Gate";
import GreatHall from "./chapters/GreatHall";
import MaraudersMap from "./chapters/MaraudersMap";
import Pensieve from "./chapters/Pensieve";
import MirrorOfErised from "./chapters/MirrorOfErised";
import Letter from "./Letter";
import CloudCurtain, { type CurtainHandle } from "./CloudCurtain";
import Veil, { type VeilHandle, type VeilMode } from "./Veil";
import WandCursor from "./WandCursor";

type Stage = Scene;
const STAGES: Stage[] = ["opening", "gate", "hall", "map", "pensieve", "mirror", "patronus", "letter"];
export type Origin = { x: number; y: number };

// The Patronus brings in Three.js, so it loads on its own, fetched ahead of
// time while she is in the Mirror chapter (see below).
const loadPatronus = () => import("./chapters/Patronus");
const Patronus = dynamic(loadPatronus);

export default function Experience() {
  const [stage, setStage] = useState<Stage>("opening");
  const curtain = useRef<CurtainHandle>(null);
  const veil = useRef<VeilHandle>(null);
  const backdrop = useRef<BackdropHandle>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const busy = useRef(false);
  const lenis = useLenis();

  // While developing, ?chapter=map (or any stage name) jumps straight there,
  // so you can check your words without replaying the whole journey.
  useEffect(() => {
    if (process.env.NODE_ENV === "production") return;
    const wanted = new URLSearchParams(window.location.search).get("chapter") as Stage | null;
    if (wanted && STAGES.includes(wanted) && wanted !== "opening") {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- one-off jump on load, dev only
      setStage(wanted);
    }
  }, []);

  // Fetch the Patronus chapter a couple of chapters early, so it is ready.
  useEffect(() => {
    if (stage === "pensieve" || stage === "mirror") void loadPatronus();
    // The 3D Great Hall downloads while she's at the gate.
    if (stage === "gate") void import("./chapters/HallScene").then((m) => m.preloadHall().catch(() => {}));
  }, [stage]);

  function begin() {
    if (busy.current) return false;
    busy.current = true;
    lenis?.stop();
    return true;
  }

  function end() {
    busy.current = false;
    lenis?.start();
  }

  // Hide the stage and switch what is on it.
  function swapTo(next: Stage) {
    gsap.set(stageRef.current, { autoAlpha: 0 });
    setStage(next);
    lenis?.scrollTo(0, { immediate: true, force: true });
  }

  // The new scene drifts up into focus.
  function revealStage(delay = 0) {
    gsap.fromTo(
      stageRef.current,
      { autoAlpha: 0, y: 40, scale: 0.94, filter: "blur(10px)" },
      {
        autoAlpha: 1,
        y: 0,
        scale: 1,
        filter: "blur(0px)",
        duration: 2.2,
        delay,
        ease: "power3.out",
        clearProps: "filter,transform",
      },
    );
  }

  // Roll the clouds in, swap the scene while nothing is visible, then part them.
  function throughClouds(next: Stage) {
    if (!curtain.current || !begin()) return;
    curtain.current.transition(() => swapTo(next), () => revealStage(0.5)).then(end);
  }

  // A wash of ink, mist, light or darkness spreads from `origin`, the scene
  // swaps underneath, and it fades away.
  function throughVeil(next: Stage, mode: VeilMode, origin?: Origin) {
    if (!veil.current || !begin()) return;
    veil.current.transition(mode, () => swapTo(next), () => revealStage(0.1), origin).then(end);
  }

  // The book has gone back into the dark; the camera walks up to the castle
  // doors, they slide open and we pass through them into the Great Hall.
  function throughDoors() {
    if (!backdrop.current || !begin()) return;
    gsap.to(stageRef.current, {
      autoAlpha: 0,
      y: -20,
      scale: 0.92,
      filter: "blur(8px)",
      duration: 0.9,
      ease: "power2.in",
    });
    backdrop.current.throughDoors().then(() => {
      setStage("hall");
      revealStage(0.2);
      end();
    });
  }

  return (
    <main className="relative min-h-dvh overflow-hidden">
      <Backdrop ref={backdrop} scene={stage} />
      <div
        ref={stageRef}
        className="relative z-10 flex min-h-dvh items-center justify-center px-4 py-12"
      >
        {stage === "gate" && (
          <Gate
            onUnlock={throughDoors}
            onKnock={() => backdrop.current?.knock() ?? Promise.resolve()}
            onCrack={() => backdrop.current?.crack() ?? Promise.resolve()}
            crackPoint={() => backdrop.current?.crackPoint() ?? null}
          />
        )}
        {stage === "hall" && <GreatHall onDone={(o) => throughVeil("map", "ink", o)} />}
        {stage === "map" && <MaraudersMap onDone={(o) => throughVeil("pensieve", "mist", o)} />}
        {stage === "pensieve" && <Pensieve onDone={(o) => throughVeil("mirror", "dark", o)} />}
        {stage === "mirror" && <MirrorOfErised onDone={(o) => throughVeil("patronus", "dark", o)} />}
        {stage === "patronus" && <Patronus onDone={(o) => throughVeil("letter", "light", o)} />}
        {stage === "letter" && <Letter />}
      </div>
      {stage === "opening" && <Opening onFinish={() => throughClouds("gate")} />}
      <CloudCurtain ref={curtain} />
      <Veil ref={veil} />
      <WandCursor />
    </main>
  );
}
