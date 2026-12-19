import { Suspense } from "react";
import { LoaderCircle } from "lucide-react";

// Adjust this import to the actual location of your component.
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
    <main className="min-h-screen bg-background px-4 py-8 sm:px-6 lg:px-8">
      <DetailedGameReport gameId={gameId} />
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

export default function ReviewPage({
  params,
}: ReviewPageProps) {
  return (
    <Suspense fallback={<ReviewPageFallback />}>
      <ReviewPageContent params={params} />
    </Suspense>
  );
}