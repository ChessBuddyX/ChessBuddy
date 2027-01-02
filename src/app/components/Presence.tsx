"use client";

import { apiFetch } from "@/app/clientRequests";
import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { areaForPath, heartbeat, type Area } from "@/lib/userDirectory";
import { simulationKey } from "../playerStorage";

// Keep the last send across remounts. A visibility event must not restart
// the heartbeat, but a real move to a different area should report immediately.
let last: { area: Area; at: number } | undefined;

export default function Presence() {
  const area = areaForPath(usePathname());
  useEffect(() => {
    if (!area || simulationKey) {
      last = undefined;
      return;
    }
    let timer: ReturnType<typeof setTimeout>;
    const ping = () => {
      clearTimeout(timer);
      if (document.hidden) return;
      const now = Date.now();
      if (!last || last.area !== area || now - last.at >= heartbeat) {
        const sent = last = { area, at: now };
        void apiFetch("/api/presence", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ area }),
        }).then(response => {
          if (!response.ok && last === sent) last = undefined;
        }, () => { if (last === sent) last = undefined; });
      }
      timer = setTimeout(ping, heartbeat - (now - last.at));
    };
    ping();
    document.addEventListener("visibilitychange", ping);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", ping);
    };
  }, [area]);
  return null;
}
