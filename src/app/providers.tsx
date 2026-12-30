
"use client";

import { Suspense, useState, type ReactNode } from "react";
import { ReviewManagerProvider } from "@/app/providers/ReviewManagerProvider";
import { ThemeSession } from "./useTheme";
import { ToTReactionContext } from "./components/useToTReaction";
import type { MascotMood } from "./components/ToTMascot";
import ToTChat from "./components/ToTChat";
import { useBoardAudio } from "./hooks/chess/useMoveSound";
import { DeveloperShortcut, SimulationBanner } from "./components/DeveloperEntry";
import Presence from "./components/Presence";

export default function Providers({
  children,
}: {
  children: ReactNode;
}) {
  const [mood, setMood] = useState<MascotMood>("idle");
  useBoardAudio();
  return (
    <ReviewManagerProvider>
      <ToTReactionContext.Provider value={setMood}>
        {children}
      </ToTReactionContext.Provider>
      <Suspense fallback={null}>
        <ThemeSession />
        <Presence />
        <DeveloperShortcut />
        <SimulationBanner />
        <ToTChat mood={mood} />
      </Suspense>
    </ReviewManagerProvider>
  );
}
