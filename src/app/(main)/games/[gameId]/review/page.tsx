import { Suspense } from "react";
import { LoaderCircle } from "lucide-react";

import { GuestGames } from "@/app/components/guest/GuestPages";
import DetailedGameReport from "@/app/components/review/DetailedGameReport";

interface ReviewPageProps {
  params: Promise<{
    gameId: string;
  }>;
}

async function ReviewPageContent({
  params,
}: ReviewPageProps) {
  // Dynamic params are accessed inside the Suspense boundary.
  const { gameId } = await params;

  return (
    <main className="relative min-h-screen overflow-x-clip bg-background px-4 py-6 sm:px-6 lg:px-8">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-80 bg-radial-[at_50%_0%] from-purple/10 via-gold/5 to-transparent" />
      <div className="relative mx-auto max-w-6xl">
        <DetailedGameReport gameId={gameId} />
      </div>
    </main>
  );
}

function ReviewPageFallback() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 bg-background">
      <LoaderCircle className="size-8 animate-spin text-gold" />

      <div className="text-center">
        <p className="font-semibold text-foreground">
          Preparing your game report
        </p>
        <p className="mt-1 text-sm text-muted">
          Loading detailed analysis...
        </p>
      </div>
    </main>
  );
}

export const metadata = { title: "Game Review" };

export default function ReviewPage({
  params,
}: ReviewPageProps) {
  return (
    <Suspense fallback={<ReviewPageFallback />}>
      <GuestGames><ReviewPageContent params={params} /></GuestGames>
    </Suspense>
  );
}
