
"use client";

import type { ReactNode } from "react";
import { ReviewManagerProvider } from "@/app/providers/ReviewManagerProvider";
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
    </ReviewManagerProvider>
  );
}
