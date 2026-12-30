"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { areaForPath, heartbeat } from "@/lib/userDirectory";
import { simulationKey } from "../playerStorage";

export default function Presence() {
  const area = areaForPath(usePathname());
  useEffect(() => {
    if (!area || simulationKey) return;
    const controller = new AbortController();
    const ping = () => {
      if (document.hidden) return;
      void fetch("/api/presence", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ area }), signal: controller.signal,
      }).catch(() => {});
    };
    ping();
    const timer = setInterval(ping, heartbeat);
    document.addEventListener("visibilitychange", ping);
    return () => {
      controller.abort();
      clearInterval(timer);
      document.removeEventListener("visibilitychange", ping);
    };
  }, [area]);
  return null;
}
