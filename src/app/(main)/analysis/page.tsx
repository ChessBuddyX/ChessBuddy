import { WorkspaceGame } from "@/app/components/chess/ChessWorkspace";

export const metadata = { title: "Analysis" };

export default function AnalysisPage() {
  return (
    <div className="lg:min-h-dvh lg:px-5 lg:py-4 xl:flex xl:h-dvh xl:flex-col xl:overflow-hidden xl:p-4">
      <div className="mx-auto flex w-full max-w-7xl flex-col xl:min-h-0 xl:flex-1">
        <WorkspaceGame />
      </div>
    </div>
  );
}
