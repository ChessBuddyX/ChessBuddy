import AppHeader from "@/app/components/layout/AppHeader";
import AppSidebar from "@/app/components/layout/AppSidebar";
import ChessWorkspace from "@/app/components/chess/ChessWorkspace";

interface GamePageProps {
    params: Promise<{
        gameId: string;
    }>;
}

export default async function GamePage({
    params,
}: GamePageProps) {
    const { gameId } = await params;

    return (
        <>
            <AppHeader />

            <div className="flex min-h-[calc(100vh-4rem)]">
                <AppSidebar />

                <main className="min-w-0 flex-1 bg-background">
                    <div className="mx-auto max-w-350 px-4 py-10 sm:px-6 lg:px-8">
                        <ChessWorkspace gameId={gameId} />
                    </div>
                </main>
            </div>
        </>
    );
}