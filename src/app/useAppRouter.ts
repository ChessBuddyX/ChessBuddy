"use client";

import { useMemo } from "react";
import { useRouter } from "next/navigation";
import { duplicateNavigation } from "./buttonGuard";

// Programmatic navigation uses the same destination guard as Next links.
export function useAppRouter() {
  const router = useRouter();
  return useMemo(() => ({
    push(...args: Parameters<typeof router.push>) {
      if (!duplicateNavigation(args[0])) router.push(...args);
    },
    replace(...args: Parameters<typeof router.replace>) {
      if (!duplicateNavigation(args[0])) router.replace(...args);
    },
  }), [router]);
}
