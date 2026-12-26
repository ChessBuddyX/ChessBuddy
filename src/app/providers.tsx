
"use client";

import type { ReactNode } from "react";
import { ReviewManagerProvider } from "@/app/providers/ReviewManagerProvider";
import DotChat from "./components/DotChat";

export default function Providers({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <ReviewManagerProvider>
      {children}
      <DotChat />
    </ReviewManagerProvider>
  );
}
