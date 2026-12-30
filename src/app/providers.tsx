
"use client";

import { Suspense, useState, type ReactNode } from "react";
import { ReviewManagerProvider } from "@/app/providers/ReviewManagerProvider";
import { ThemeSession } from "./useTheme";
import { ToTReactionContext, type BuddyReaction } from "./components/useToTReaction";
import ToTChat from "./components/ToTChat";
import { useBoardAudio } from "./hooks/chess/useMoveSound";
import { DeveloperShortcut, SimulationBanner } from "./components/DeveloperEntry";
import { useGuest } from "./components/guest/GuestProvider";
import { simulationKey } from "./playerStorage";
import Presence from "./components/Presence";

export default function Providers({
  children,
}: {
  children: ReactNode;
}) {
  const [reaction, setReaction] = useState<BuddyReaction>({ mood: "idle" });
  const { guest } = useGuest();
  useBoardAudio();
  return (
    <ReviewManagerProvider>
      <ToTReactionContext.Provider value={setReaction}>
        {children}
      </ToTReactionContext.Provider>
      <Suspense fallback={null}>
        <ThemeSession key={String(guest)} />
        {!guest && <><Presence /><DeveloperShortcut /></>}
        {(!guest || simulationKey) && <SimulationBanner />}
        <ToTChat {...reaction} />
      </Suspense>
    </ReviewManagerProvider>
  );
}
