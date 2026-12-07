"use client";

import { useState } from "react";
import NightSky from "./NightSky";
import Gate from "./Gate";
import Letter from "./Letter";

export default function Experience() {
  const [unlocked, setUnlocked] = useState(false);

  return (
    <main className="relative min-h-dvh overflow-hidden">
      <NightSky />
      <div className="relative z-10 flex min-h-dvh items-center justify-center px-4 py-12">
        {unlocked ? <Letter /> : <Gate onUnlock={() => setUnlocked(true)} />}
      </div>
    </main>
  );
}
