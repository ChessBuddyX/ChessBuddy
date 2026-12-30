import { Suspense, type ReactNode } from "react";
import LearnSidebar from "@/app/components/learn/LearnSidebar";

export const metadata = {
  title: { default: "Theme Preview", template: "%s | ChessBuddy" },
};

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh w-full flex-1 bg-background">
      <Suspense fallback={<div aria-hidden className="hidden w-58 shrink-0 bg-surface lg:block" />}>
        <LearnSidebar />
      </Suspense>
      <div className="min-w-0 flex-1 overflow-x-clip pt-16 lg:pt-0">
        <Suspense fallback={<p role="status" className="p-6 text-muted">Loading preview…</p>}>
          {children}
        </Suspense>
      </div>
    </div>
  );
}
