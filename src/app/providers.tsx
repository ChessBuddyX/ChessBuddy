
"use client";

import { Suspense, useEffect, useState, type ReactNode } from "react";
import { installButtonGuard } from "./buttonGuard";
import { onClientRequest } from "./clientRequests";
import { ReviewManagerProvider } from "@/app/providers/ReviewManagerProvider";
import { AccessSession } from "./AccessSession";
import { ThemeSession } from "./useTheme";
import { ToTReactionContext } from "./components/useToTReaction";
import type { MascotMood } from "./components/ToTMascot";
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
  const [mood, setMood] = useState<MascotMood>("idle");
  useEffect(() => installButtonGuard(onClientRequest), []);
  const { guest } = useGuest();
  useBoardAudio();
  return (
    <ReviewManagerProvider>
      <ToTReactionContext.Provider value={setMood}>
        {children}
      </ToTReactionContext.Provider>
      <Suspense fallback={null}>
        <AccessSession />
        <ThemeSession key={String(guest)} />
        {!guest && <><Presence /><DeveloperShortcut /></>}
        {(!guest || simulationKey) && <SimulationBanner />}
        <ToTChat mood={mood} />
      </Suspense>
    </ReviewManagerProvider>
  );
}
