import { Suspense } from "react";

import ChessWorkspace from "@/app/components/chess/ChessWorkspace";

interface GamePageProps {
  params: Promise<{
    gameId: string;
  }>;
}

async function GameContent({ params }: GamePageProps) {
  const { gameId } = await params;

  return (
    <div className="min-h-dvh px-3 py-3 sm:px-5 sm:py-4 xl:flex xl:h-dvh xl:flex-col xl:overflow-hidden xl:p-4">
      <div className="mx-auto flex w-full max-w-7xl flex-col xl:min-h-0 xl:flex-1">
        <ChessWorkspace gameId={gameId} />
      </div>
    </div>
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
