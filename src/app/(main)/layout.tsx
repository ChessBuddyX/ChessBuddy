import { Suspense } from "react";
import LearnSidebar from "@/app/components/learn/LearnSidebar";

interface MainLayoutProps {
  children: React.ReactNode;
}

export default function MainLayout({ children }: MainLayoutProps) {
  return (
    <div className="flex min-h-dvh w-full flex-1 bg-background">
      {/* Sidebar + current page */}
      <Suspense
        fallback={
          <div
            aria-hidden
            className="hidden w-58 shrink-0 bg-surface lg:block"
          />
        }
      >
        <LearnSidebar />
      </Suspense>

      <main className="min-w-0 flex-1 overflow-x-clip pt-16 lg:pt-0">
        <Suspense
          fallback={
            <p role="status" className="p-6 text-sm text-muted">
              Loading ChessBuddy…
            </p>
          }
        >
          {children}
        </Suspense>
      </main>
    </div>
  );
}
