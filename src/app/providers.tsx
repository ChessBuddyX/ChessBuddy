
"use client";

import { Suspense, useEffect, useRef, useState, type ReactNode } from "react";
import { installButtonGuard } from "./buttonGuard";
import { onClientRequest } from "./clientRequests";
import { ReviewManagerProvider } from "@/app/providers/ReviewManagerProvider";
import { AccessSession } from "./AccessSession";
import { ThemeSession } from "./useTheme";
import { ToTReactionContext, type BuddyReaction } from "./components/useToTReaction";
import ToTChat from "./components/ToTChat";
import { BuddyQuestionContext, type AskLearnQuestion } from "./components/useBuddy";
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
  const askBuddy = useRef<AskLearnQuestion | null>(null);
  useEffect(() => installButtonGuard(onClientRequest), []);
  const { guest } = useGuest();
  useBoardAudio();
  return (
    <ReviewManagerProvider>
      <BuddyQuestionContext.Provider value={askBuddy}>
        <ToTReactionContext.Provider value={setReaction}>
          {children}
        </ToTReactionContext.Provider>
        <Suspense fallback={null}>
          <AccessSession />
          <ThemeSession key={String(guest)} />
          {!guest && <><Presence /><DeveloperShortcut /></>}
          {(!guest || simulationKey) && <SimulationBanner />}
          <ToTChat {...reaction} />
        </Suspense>
      </BuddyQuestionContext.Provider>
    </ReviewManagerProvider>
  );
}
