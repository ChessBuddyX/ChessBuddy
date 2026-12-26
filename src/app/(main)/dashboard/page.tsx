"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import axios from "axios";
import { refreshPractice } from "@/app/hooks/review/verifyPuzzles";
import { ArrowRight, ChartNoAxesCombined, CircleAlert, Crosshair, LayoutDashboard, LoaderCircle, RefreshCw, Swords } from "lucide-react";
import { useReviewManager } from "@/app/providers/ReviewManagerProvider";
import type { DashboardData } from "@/app/api/dashboard/route";
import Performance, { Practice } from "./Performance";
import { dateLabel, percentage } from "./Charts";
import type { Insights } from "@/backend/lib/training/insights";

function RecentReviews({ reviews, reload }: { reviews: DashboardData["recent"]; reload: () => void }) {
  const [busy, setBusy] = useState("");
  const [message, setMessage] = useState("");
  const [count, setCount] = useState(5);
  async function update(gameId: string, playerColor: string) {
    setBusy(gameId);
    setMessage("");
    try {
      const { data } = await refreshPractice(gameId, playerColor);
      setMessage(playerColor === "study" ? "Excluded from personal training." :
        "Review included. " + data.summary.candidates + " positions qualify for Practice.");
      reload();
    } catch (error) {
      setMessage(axios.isAxiosError(error) && error.response?.data?.message || "Could not update this review. Please retry.");
    } finally {
      setBusy("");
    }
  }
  if (!reviews.length) return null;
  return (
    <section className="rounded-2xl border border-border bg-surface p-4 sm:p-5">
      <h2 className="mb-1.5 text-sm font-semibold">Reviewed games · last 30 days</h2>
      <p className="text-xs text-muted">Choose your side to include a game. Study only excludes it from your stats and future practice.</p>
      {reviews.some((item) => !item.side) && <p className="mt-2 text-xs text-gold-soft">
        Choose White or Black to generate puzzles from your saved positions. No new review is needed.
      </p>}
      <p role="status" className="mt-2 text-xs text-purple">{busy ? "Checking saved positions with Stockfish…" : message}</p>
      {reviews.slice(0, count).map((game) => (
        <div key={game.id} className="flex flex-wrap items-center justify-between gap-3 border-b border-border py-3 last:border-none">
          <Link href={"/games/" + game.id + "/review"} className="min-w-0 flex-1 basis-48 hover:text-purple">
            <span className="block truncate text-[13px] font-semibold">{game.title || "Untitled game"}</span>
            <span className="block truncate text-xs leading-6 text-muted">
              {dateLabel(game.day)} · Depth {game.depth}{game.opening && " · " + game.opening}
            </span>
          </Link>
          <div className="flex items-center gap-3">
            <span className="text-xs font-semibold tabular-nums">{game.accuracy === null ? "—" : game.accuracy.toFixed(1) + "%"}</span>
            <select aria-label={"Your side in " + game.title} value={game.side ?? ""} disabled={!!busy}
              onChange={(event) => update(game.id, event.target.value)}
              className="cursor-pointer rounded-lg border border-border bg-surface-elevated p-2 text-xs disabled:opacity-60">
              <option value="" disabled>Choose side</option>
              <option value="white">White</option><option value="black">Black</option><option value="study">Study only</option>
            </select>
            {game.side && game.side !== "study" &&
              <button title="Regenerate puzzles" aria-label={"Regenerate puzzles for " + (game.title || "this game")}
                className="cursor-pointer p-2 text-muted hover:text-gold" disabled={!!busy} onClick={() => update(game.id, game.side!)}>
                <RefreshCw size={15} className={busy === game.id ? "animate-spin" : ""} />
              </button>}
          </div>
        </div>
      ))}
      {reviews.length > count && <button className="mt-3 cursor-pointer text-xs text-purple" onClick={() => setCount(count + 10)}>Show more games</button>}
    </section>
  );
}

function Overview({ report }: { report: Insights }) {
  const { wins, draws, losses } = report.results;
  const recorded = wins + draws + losses;
  const delta = report.delta;
  const handled = report.opportunities - report.missed;
  const cards = [
    {
      label: "Games reviewed", icon: Swords, tint: "bg-purple/10 text-purple", value: report.games,
      note: recorded ? <><span className="text-green">{wins} W</span> · {draws} D · <span className="text-rose-300">{losses} L</span>
        {recorded !== report.games && " · " + (report.games - recorded) + " unknown"}</> : report.moves + " moves analyzed",
    },
    {
      label: "Average accuracy", icon: ChartNoAxesCombined, tint: "bg-green/10 text-green", value: report.accuracy + "%",
      note: delta === null ? "No prior games to compare" : <>
        <span className={delta >= 0 ? "text-green" : "text-rose-300"}>{delta > 0 ? "+" : ""}{delta} pts</span> vs prior {report.days} days
      </>,
    },
    {
      label: "Mistakes & blunders", icon: CircleAlert, tint: "bg-rose-400/10 text-rose-300", value: report.mistakes + report.blunders,
      note: <>{report.mistakes} mistakes · {report.blunders} blunders</>,
    },
    {
      label: "Tactical success", icon: Crosshair, tint: "bg-gold/10 text-gold", value: percentage(handled, report.opportunities),
      note: report.opportunities ? handled + " of " + report.opportunities + " handled" : "No measured chances",
    },
  ];
  return <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
    {cards.map(({ label, icon: Icon, tint, value, note }) =>
      <div key={label} className="relative rounded-2xl border border-border bg-linear-to-br from-surface-elevated/70 to-surface px-3.5 py-3.5 sm:px-4">
        <div className="flex items-center justify-between gap-1.5">
          <h2 className="text-xs font-medium text-muted">{label}</h2>
          <span className={`grid size-7 shrink-0 place-items-center rounded-lg max-sm:hidden lg:max-xl:hidden ${tint}`}><Icon size={15} /></span>
        </div>
        <p className="mb-1 text-[23px] leading-8 font-semibold tracking-tight">{value}</p>
        <p className="text-[11px] text-muted sm:text-xs">{note}</p>
      </div>)}
  </div>;
}

export default function Dashboard() {
  const [data, setData] = useState<DashboardData>();
  const [days, setDays] = useState<9 | 30>(9);
  const [version, setVersion] = useState(0);
  const [error, setError] = useState(false);
  const { jobs } = useReviewManager();
  const finished = jobs.filter((job) => job.status === "completed").map((job) => job.id).join();
  const refresh = () => setVersion((value) => value + 1);
  useEffect(() => {
    const controller = new AbortController();
    axios.get<DashboardData>("/api/dashboard", { signal: controller.signal })
      .then(({ data }) => { setData(data); setError(false); })
      .catch(() => { if (!controller.signal.aborted) setError(true); });
    return () => controller.abort();
  }, [finished, version]);

  if (error) return <div className="p-8" role="alert">Could not load your dashboard.
    <button className="ml-2 cursor-pointer text-gold" onClick={refresh}>Retry</button></div>;
  if (!data) return (
    <div role="status" className="flex min-h-[calc(100dvh-4rem)] items-center justify-center gap-2 px-4 text-sm text-muted lg:min-h-dvh">
      <LoaderCircle aria-hidden="true" className="motion-safe:animate-spin" size={18} />
      Loading your dashboard…
    </div>
  );
  const report = data.windows[days];
  const unassigned = data.recent.some((game) => !game.side);
  return (
    <div className="mx-auto max-w-[1440px] space-y-3 px-3 py-4 text-[13px] tabular-nums sm:px-5 lg:px-6 lg:py-6">
      <header className="flex flex-wrap items-center justify-between gap-3 pb-1.5">
        <div className="flex min-w-0 items-center gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl border border-purple/20 bg-purple/10 text-purple">
            <LayoutDashboard size={19} />
          </span>
          <div className="min-w-0">
            <h1 className="truncate text-xl font-semibold tracking-tight sm:text-[22px]">Your progress{data.username && ", " + data.username}</h1>
            <p className="mt-0.5 text-xs text-muted">{dateLabel(report.daily[0].date)} – {dateLabel(report.daily[days - 1].date)} · Latest review per game · UTC</p>
          </div>
        </div>
        <div role="group" aria-label="Report period" className="flex rounded-xl border border-border bg-surface p-1">
          {([9, 30] as const).map((value) => <button type="button" key={value} aria-pressed={days === value} onClick={() => setDays(value)}
            className="cursor-pointer rounded-lg px-3.5 py-2 text-xs font-semibold text-muted transition-colors hover:text-foreground aria-pressed:bg-purple/15 aria-pressed:text-purple">
            Last {value} days
          </button>)}
        </div>
      </header>
      {report.games > 0 ? <>
        <Overview report={report} />
        <Performance key={days} report={report} data={data} />
      </> : <>
        <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-purple/20 bg-linear-to-br from-purple/10 to-surface p-5">
          <div>
            <h2 className="font-semibold">No personal reviews in the last {days} days</h2>
            <p className="mt-1 max-w-xl text-xs leading-relaxed text-muted">
              {unassigned ? "Choose your side in Reviewed games below to include your moves and generate practice puzzles."
                : "Review a game as White or Black to see trends, tactical chances and your strongest phases."}
            </p>
          </div>
          {days === 9 && data.windows[30].games > 0 ?
            <button className="cursor-pointer text-xs font-semibold text-gold" onClick={() => setDays(30)}>See your 30-day report →</button>
            : <Link href="/games" className="inline-flex items-center gap-2 text-xs font-semibold text-gold">My games <ArrowRight size={15} /></Link>}
        </section>
        <Practice report={report} data={data} />
      </>}
      <RecentReviews reviews={data.recent} reload={refresh} />
    </div>
  );
}
