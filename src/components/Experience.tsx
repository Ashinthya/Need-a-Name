"use client";

import { useRef, useState } from "react";
import gsap from "gsap";
import { useLenis } from "lenis/react";
import Backdrop from "./Backdrop";
import Opening from "./Opening";
import Gate from "./Gate";
import Letter from "./Letter";
import CloudCurtain, { type CurtainHandle } from "./CloudCurtain";

type Stage = "opening" | "gate" | "letter";

export default function Experience() {
  const [stage, setStage] = useState<Stage>("opening");
  const curtain = useRef<CurtainHandle>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const busy = useRef(false);
  const lenis = useLenis();

  // Roll the clouds in, swap the scene while nothing is visible, then part
  // them and let the new scene drift up into focus behind them.
  function throughClouds(next: Stage) {
    if (busy.current || !curtain.current) return;
    busy.current = true;
    lenis?.stop();

    curtain.current
      .transition(
        () => {
          gsap.set(stageRef.current, { autoAlpha: 0 });
          setStage(next);
          lenis?.scrollTo(0, { immediate: true, force: true });
        },
        () => {
          gsap.fromTo(
            stageRef.current,
            { autoAlpha: 0, y: 40, scale: 0.94, filter: "blur(10px)" },
            {
              autoAlpha: 1,
              y: 0,
              scale: 1,
              filter: "blur(0px)",
              duration: 2.2,
              delay: 0.5,
              ease: "power3.out",
              clearProps: "filter,transform",
            },
          );
        },
      )
      .then(() => {
        busy.current = false;
        lenis?.start();
      });
  }

  return (
    <main className="relative min-h-dvh overflow-hidden">
      <Backdrop scene={stage} />
      <div
        ref={stageRef}
        className="relative z-10 flex min-h-dvh items-center justify-center px-4 py-12"
      >
        {stage === "gate" && <Gate onUnlock={() => throughClouds("letter")} />}
        {stage === "letter" && <Letter />}
      </div>
      {stage === "opening" && <Opening onFinish={() => throughClouds("gate")} />}
      <CloudCurtain ref={curtain} />
    </main>
  );
}
