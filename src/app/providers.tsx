
"use client";

import { Suspense, useState, type ReactNode } from "react";
import { ReviewManagerProvider } from "@/app/providers/ReviewManagerProvider";
import { useTheme } from "./useTheme";
import { ToTReactionContext } from "./components/useToTReaction";
import type { MascotMood } from "./components/ToTMascot";
import ToTChat from "./components/ToTChat";

export default function Providers({
  children,
}: {
  children: ReactNode;
}) {
  useTheme();
  const [mood, setMood] = useState<MascotMood>("idle");
  return (
    <ReviewManagerProvider>
      <ToTReactionContext.Provider value={setMood}>
        {children}
      </ToTReactionContext.Provider>
      <Suspense fallback={null}>
        <ToTChat mood={mood} />
      </Suspense>
    </ReviewManagerProvider>
  );
}
