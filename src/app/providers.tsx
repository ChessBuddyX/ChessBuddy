
"use client";

import { Suspense, type ReactNode } from "react";
import { ReviewManagerProvider } from "@/app/providers/ReviewManagerProvider";
import { useTheme } from "./useTheme";
import DotChat from "./components/DotChat";

export default function Providers({
  children,
}: {
  children: ReactNode;
}) {
  useTheme();
  return (
    <ReviewManagerProvider>
      {children}
      <Suspense fallback={null}>
        <DotChat />
      </Suspense>
    </ReviewManagerProvider>
  );
}
