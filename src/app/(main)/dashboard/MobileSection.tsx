import type { ReactNode } from "react";
import { useMediaQuery } from "@/app/hooks/useMediaQuery";

export function MobileSection({ title, children, reviews = false }: { title: string; children: ReactNode; reviews?: boolean }) {
  const mobile = useMediaQuery("(width < 64rem)");
  if (!mobile) return children;
  return <details className="dashboard-fold" open={reviews}>
    <summary>{title}</summary>
    {children}
  </details>;
}

