
"use client";

import type { ReactNode } from "react";
import { ReviewManagerProvider } from "@/app/providers/ReviewManagerProvider";
import DotChat from "./components/DotChat";
import { useTheme } from "./useTheme";

export default function Providers({
  children,
}: {
  children: ReactNode;
}) {
  useTheme();
  return (
    <ReviewManagerProvider>
      {children}
      <DotChat />
    </ReviewManagerProvider>
  );
}
