"use client";

import { useLayoutEffect } from "react";

// Clean up when Next hides a cached route as well as when it unmounts.
export function useBoardViewport() {
  useLayoutEffect(() => {
    const root = document.documentElement;
    root.setAttribute("data-board-viewport", "");
    return () => root.removeAttribute("data-board-viewport");
  }, []);
}
