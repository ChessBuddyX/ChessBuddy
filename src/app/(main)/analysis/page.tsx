import { Suspense } from "react";
import { WorkspaceGame } from "@/app/components/chess/ChessWorkspace";
import { validatePosition } from "@/app/components/chess/analysisPosition";

export const metadata = { title: "Analysis" };

export default function AnalysisPage(props: PageProps<"/analysis">) {
  return <Suspense fallback={<p className="cb-loading" role="status">Loading analysis…</p>}>
    <AnalysisBoard {...props} />
  </Suspense>;
}

async function AnalysisBoard({ searchParams }: PageProps<"/analysis">) {
  const { fen, move, side } = await searchParams;
  let initialFen: string | undefined;
  if (typeof fen === "string" && fen.length <= 150) {
    try {
      initialFen = validatePosition(fen);
    } catch {
      return <p role="alert" className="p-6">Invalid starting position. <a className="underline" href="/analysis">Start a new analysis</a></p>;
    }
  }
  const setupMove = typeof move === "string" ? move : undefined;
  const orientation = side === "black" ? "black" : "white";
  return (
    <div className="lg:min-h-dvh lg:px-5 lg:py-4 xl:flex xl:h-dvh xl:flex-col xl:overflow-hidden xl:p-4">
      <div className="mx-auto flex w-full max-w-7xl flex-col xl:min-h-0 xl:flex-1">
        <WorkspaceGame key={JSON.stringify([initialFen, setupMove, orientation])}
          initialFen={initialFen} setupMove={setupMove} orientation={orientation} />
      </div>
    </div>
  );
}
