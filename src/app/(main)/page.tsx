
import AppHeader from "@/app/components/layout/AppHeader";
import AppSidebar from "@/app/components/layout/AppSidebar";
import ChessWorkspace from "@/app/components/chess/ChessWorkspace";

export default function Home() {
  return (
    <>
      <AppHeader />

      <div className="flex min-h-[calc(100vh-4rem)]">
        <AppSidebar />

        <main className="min-w-0 flex-1 bg-background">
          <div className="mx-auto max-w-350 px-4 py-10 sm:px-6 lg:px-8">
            <ChessWorkspace />

            <p className="mt-2 text-muted">
              Your personal chess learning workspace.
            </p>
          </div>
        </main>
      </div>
    </>
  );
}
