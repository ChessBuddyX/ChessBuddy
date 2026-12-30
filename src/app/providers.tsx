
"use client";

import { Suspense, useEffect, useState, type ReactNode } from "react";
import { installButtonGuard } from "./buttonGuard";
import { ReviewManagerProvider } from "@/app/providers/ReviewManagerProvider";
import { AccessSession } from "./AccessSession";
import { ThemeSession } from "./useTheme";
import { ToTReactionContext } from "./components/useToTReaction";
import type { MascotMood } from "./components/ToTMascot";
import ToTChat from "./components/ToTChat";
import { useBoardAudio } from "./hooks/chess/useMoveSound";

export default function Providers({
  children,
}: {
  children: ReactNode;
}) {
  const [mood, setMood] = useState<MascotMood>("idle");
  useEffect(installButtonGuard, []);
  useBoardAudio();
  return (
    <ReviewManagerProvider>
      <ToTReactionContext.Provider value={setMood}>
        {children}
      </ToTReactionContext.Provider>
      <Suspense fallback={null}>
        <AccessSession />
        <ThemeSession />
        <ToTChat mood={mood} />
      </Suspense>
    </ReviewManagerProvider>
  );
}
