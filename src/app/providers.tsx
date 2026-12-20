
"use client";

import type { ReactNode } from "react";
import { ReviewManagerProvider } from "@/app/providers/ReviewManagerProvider";

export default function Providers({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <ReviewManagerProvider>
      {children}
    </ReviewManagerProvider>
  );
}
