
import Link from "next/link";

const features = [
    {
        icon: "♟",
        title: "Play Chess",
        description:
            "Play chess on an interactive board with legal move validation.",
    },
    {
        icon: "🌳",
        title: "Explore Variations",
        description:
            "Create alternative move sequences without losing your original continuation.",
    },
    {
        icon: "📚",
        title: "Save Your Games",
        description:
            "Save your games and return to your previous positions whenever you want.",
    },
];

export default function Home() {
    return (
        <main className="min-h-screen bg-background text-foreground">
            {/* Navigation */}
            <header className="border-b border-border">
                <div className="mx-auto flex h-20 max-w-7xl items-center justify-between px-6 lg:px-8">
                    <Link href="/" className="text-2xl font-bold tracking-tight">
                        Chess<span className="text-purple-500">mind</span>
                    </Link>

                    <Link
                        href="/games"
                        className="rounded-xl bg-purple-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-purple-700"
                    >
                        My Games
                    </Link>
                </div>
            </header>

            {/* Hero */}
            <section className="mx-auto grid max-w-7xl items-center gap-12 px-6 py-24 lg:grid-cols-2 lg:px-8 lg:py-32">
                <div>
                    <span className="inline-flex rounded-full border border-purple-500/30 bg-purple-500/10 px-4 py-2 text-sm font-medium text-purple-400">
                        Your personal chess workspace
                    </span>

                    <h1 className="mt-7 text-5xl font-bold leading-tight tracking-tight sm:text-6xl">
                        Think deeper.
                        <br />
                        Play smarter.
                        <br />
                        <span className="text-purple-500">
                            Master chess.
                        </span>
                    </h1>

                    <p className="mt-6 max-w-xl text-lg leading-8 text-muted">
                        Analyze positions, explore different variations,
                        and keep your chess games organized in one place.
                        Build your understanding one move at a time.
                    </p>

                    <div className="mt-9 flex flex-wrap gap-4">
                        <Link
                            href="/games"
                            className="rounded-xl bg-purple-600 px-7 py-3.5 font-semibold text-white transition hover:bg-purple-700"
                        >
                            Start Playing →
                        </Link>

                        <Link
                            href="/games"
                            className="rounded-xl border border-border px-7 py-3.5 font-semibold transition hover:bg-surface"
                        >
                            Explore My Games
                        </Link>
                    </div>
                </div>

                {/* Chessboard-inspired visual */}
                <div className="mx-auto w-full max-w-md rounded-3xl border border-border bg-surface p-5 shadow-2xl">
                    <div className="mb-5 flex items-center justify-between">
                        <div>
                            <p className="font-semibold">Chess Workspace</p>
                            <p className="text-sm text-muted">
                                Every move has a possibility.
                            </p>
                        </div>
                        <span className="rounded-lg bg-purple-500/10 px-3 py-1 text-xs text-purple-400">
                            Analysis
                        </span>
                    </div>

                    <div className="grid grid-cols-8 overflow-hidden rounded-xl">
                        {Array.from({ length: 64 }, (_, index) => {
                            const row = Math.floor(index / 8);
                            const col = index % 8;
                            const light = (row + col) % 2 === 0;

                            const pieces: Record<number, string> = {
                                0: "♜", 1: "♞", 2: "♝", 3: "♛",
                                4: "♚", 5: "♝", 6: "♞", 7: "♜",
                                8: "♟", 9: "♟", 10: "♟", 11: "♟",
                                12: "♟", 13: "♟", 14: "♟", 15: "♟",
                                48: "♙", 49: "♙", 50: "♙", 51: "♙",
                                52: "♙", 53: "♙", 54: "♙", 55: "♙",
                                56: "♖", 57: "♘", 58: "♗", 59: "♕",
                                60: "♔", 61: "♗", 62: "♘", 63: "♖",
                            };

                            return (
                                <div
                                    key={index}
                                    className={`flex aspect-square items-center justify-center text-2xl sm:text-3xl ${
                                        light
                                            ? "bg-[#eee4ce] text-[#333333]"
                                            : "bg-[#9b7653] text-white"
                                    }`}
                                >
                                    {pieces[index] ?? ""}
                                </div>
                            );
                        })}
                    </div>

                    <div className="mt-5 flex items-center justify-between text-sm">
                        <span className="text-muted">White to move</span>
                        <span className="font-medium text-purple-400">
                            Ready to play
                        </span>
                    </div>
                </div>
            </section>

            {/* Features */}
            <section className="border-t border-border bg-surface/40">
                <div className="mx-auto max-w-7xl px-6 py-20 lg:px-8">
                    <div className="mx-auto max-w-2xl text-center">
                        <h2 className="text-3xl font-bold">
                            Everything you need to study chess
                        </h2>
                        <p className="mt-4 text-muted">
                            A workspace designed to help you understand
                            positions and explore your ideas.
                        </p>
                    </div>

                    <div className="mt-14 grid gap-6 md:grid-cols-3">
                        {features.map((feature) => (
                            <article
                                key={feature.title}
                                className="rounded-2xl border border-border bg-surface p-7 transition hover:border-purple-500/50"
                            >
                                <div className="text-3xl">
                                    {feature.icon}
                                </div>
                                <h3 className="mt-5 text-lg font-semibold">
                                    {feature.title}
                                </h3>
                                <p className="mt-3 text-sm leading-6 text-muted">
                                    {feature.description}
                                </p>
                            </article>
                        ))}
                    </div>
                </div>
            </section>

            {/* Footer */}
            <footer className="border-t border-border">
                <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-6 py-8 text-sm text-muted sm:flex-row lg:px-8">
                    <p>© {new Date().getFullYear()} Chessmind</p>
                    <p>Think deeper. Play smarter.</p>
                </div>
            </footer>
        </main>
    );
}
