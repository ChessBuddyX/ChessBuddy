import { Suspense } from "react";

import ChessWorkspace from "@/app/components/chess/ChessWorkspace";
import AppHeader from "@/app/components/layout/AppHeader";
import AppSidebar from "@/app/components/layout/AppSidebar";

interface GamePageProps {
  params: Promise<{
    gameId: string;
  }>;
}

async function GameContent({ params }: GamePageProps) {
  const { gameId } = await params;

  return (
    <>
      <div className="mx-auto max-w-350 px-4 py-10 sm:px-6 lg:px-8">
        <ChessWorkspace gameId={gameId} />
      </div>
    </>
  );
}

export default function GamePage({ params }: GamePageProps) {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center bg-background">
          <p className="text-muted">Loading chess workspace...</p>
        </main>
      }
    >
      <GameContent params={params} />
    </Suspense>
  );
}
