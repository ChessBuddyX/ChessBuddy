"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import axios from "axios";
import { refreshPractice } from "@/app/hooks/review/verifyPuzzles";
import { ArrowRight, ChartNoAxesCombined, CircleAlert, Crosshair, LayoutDashboard, LoaderCircle, RefreshCw, Swords } from "lucide-react";
import { useReviewManager } from "@/app/providers/ReviewManagerProvider";
import type { DashboardData } from "@/app/api/dashboard/route";
import Performance, { Practice } from "./Performance";
import { Activity, Improvement, Plan, SkillRadar } from "./Overview";
import { dateLabel, panel, percentage, Trend } from "./Charts";
import type { Insights } from "@/backend/lib/training/insights";

function RecentReviews({ reviews, reload, days }: { reviews: DashboardData["recent"]; reload: () => void; days: number }) {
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
    <section className={panel}>
      <h2 className="mb-2.5 text-sm font-semibold">Reviewed games · last {days} days</h2>
      <p className="max-w-prose text-xs leading-relaxed text-muted">Choose your side to include a game. Study only excludes it from your stats and future practice.</p>
      {reviews.some((item) => !item.side) && <p className="mt-3 text-xs leading-relaxed text-gold-soft">
        Choose White or Black to generate puzzles from your saved positions. No new review is needed.
      </p>}
      <p role="status" className="mt-4 text-xs text-purple">{busy ? "Checking saved positions with Stockfish…" : message}</p>
      {reviews.slice(0, count).map((game) => (
        <div key={game.id} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-b border-border py-5 last:border-none last:pb-0">
          <Link href={"/games/" + game.id + "/review"} className="min-w-0 flex-1 basis-48 hover:text-purple">
            <span className="block truncate text-[13px] font-semibold">{game.title || "Untitled game"}</span>
            <span className="mt-1.5 block truncate text-xs leading-5 text-muted">
              {dateLabel(game.day)} · Depth {game.depth}{game.opening && " · " + game.opening}
            </span>
          </Link>
          <div className="flex items-center gap-3 max-sm:w-full max-sm:justify-between sm:gap-5">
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
      label: "Blunders", icon: CircleAlert, tint: "bg-rose-400/10 text-rose-300", value: report.blunders,
      note: <>{report.mistakes} mistakes · {report.inaccuracies} inaccuracies</>,
    },
    {
      label: "Tactical success", icon: Crosshair, tint: "bg-gold/10 text-gold", value: percentage(handled, report.opportunities),
      note: report.opportunities ? handled + " of " + report.opportunities + " handled" : "No measured chances",
    },
  ];
  return <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
    {cards.map(({ label, icon: Icon, tint, value, note }) =>
      <div key={label} className="relative rounded-2xl border border-border bg-linear-to-br from-surface-elevated/70 to-surface flex flex-col p-4 max-[360px]:px-3 sm:p-5 xl:p-6">
        <div className="flex items-center justify-between gap-1.5">
          <h2 className="text-xs font-medium text-muted">{label}</h2>
          <span className={`grid size-7 shrink-0 place-items-center rounded-lg max-sm:hidden lg:max-xl:hidden ${tint}`}><Icon size={15} /></span>
        </div>
        <p className="my-2 text-lg leading-7 font-semibold tracking-tight">{value}</p>
        <p className="text-[11px] leading-relaxed text-muted sm:text-xs sm:leading-relaxed">{note}</p>
      </div>)}
  </div>;
}

const tabs = ["Overview", "Performance", "Weaknesses", "Training"] as const;
const split = "grid gap-5 sm:gap-6 lg:grid-cols-[minmax(0,1.55fr)_minmax(300px,1fr)]";

export default function Dashboard() {
  const [data, setData] = useState<DashboardData>();
  const [days, setDays] = useState<Insights["days"]>(9);
  const [tab, setTab] = useState<typeof tabs[number]>("Overview");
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

  const today = data?.activity.at(-1)?.date;
  useEffect(() => {
    if (!today) return;
    const midnight = Date.parse(today) + 86_400_000;
    const refreshDay = () => setVersion(value => value + 1);
    const timer = window.setTimeout(refreshDay, Math.max(1000, midnight - Date.now() + 1000));
    return () => window.clearTimeout(timer);
  }, [today]);

  if (error) return <div className="p-8" role="alert">Could not load your dashboard.
    <button className="ml-2 cursor-pointer text-gold" onClick={refresh}>Retry</button></div>;
  if (!data) return (
    <div role="status" className="flex min-h-[calc(100dvh-4rem)] items-center justify-center gap-2 px-4 text-sm text-muted lg:min-h-dvh">
      <LoaderCircle aria-hidden="true" className="motion-safe:animate-spin" size={18} />
      Loading your dashboard…
    </div>
  );
  const report = data.windows[days];
  const reviews = data.recent.filter(game => game.day >= report.daily[0].date);
  const unassigned = reviews.some(game => !game.side);
  const longer = ([30,90] as const).find(n => days < n && data.windows[n].games);
  const plan = <Plan key={data.username + "/" + today} data={data} />;
  const activity = <Activity key={days} days={data.activity.slice(-days)} />;
  return (
    <div className="mx-auto max-w-[1440px] space-y-5 px-4 pt-6 pb-10 text-[13px] tabular-nums max-[360px]:px-3 sm:space-y-6 sm:px-6 sm:pt-8 lg:px-8 xl:px-10 xl:pt-10">
      <header className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-x-4 sm:gap-y-6">
        <div className="hidden min-w-0 items-center gap-2.5 sm:flex">
          <span className="grid size-9 shrink-0 place-items-center rounded-xl border border-purple/20 bg-purple/10 text-purple">
            <LayoutDashboard size={19} />
          </span>
          <div className="min-w-0">
            <h1 className="truncate text-base font-semibold tracking-tight sm:text-lg">Your progress{data.username && ", " + data.username}</h1>
            <p className="mt-1.5 text-xs leading-relaxed text-muted">{dateLabel(report.daily[0].date)} – {dateLabel(report.daily[days - 1].date)} · Latest review per game · UTC</p>
          </div>
        </div>
        <div role="group" aria-label="Report period" className="flex rounded-xl border border-border bg-surface p-1 max-sm:ml-auto">
          {([9, 30, 90] as const).map((value) => <button type="button" key={value} aria-label={"Last " + value + " days"} aria-pressed={days === value} onClick={() => setDays(value)}
            className="cursor-pointer rounded-lg px-3.5 py-2 text-xs font-semibold text-muted transition-colors hover:text-foreground aria-pressed:bg-purple/15 aria-pressed:text-purple">
            {value}D
          </button>)}
        </div>
        <div role="group" aria-label="Dashboard sections" className="order-first flex w-full justify-between gap-1 border-b border-border max-sm:px-2 sm:order-last sm:justify-start sm:gap-6">
          {tabs.map(name => <button key={name} type="button" aria-pressed={tab === name} onClick={() => setTab(name)}
            className="cursor-pointer border-b-2 border-transparent py-2.5 text-[11px] font-semibold text-muted hover:text-foreground aria-pressed:border-gold aria-pressed:text-gold sm:px-2 sm:text-xs">
            {name}
          </button>)}
        </div>
      </header>
      {!report.games && (
        <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-purple/20 bg-linear-to-br from-purple/10 to-surface p-5 sm:p-6">
          <div>
            <h2 className="font-semibold">No personal reviews in the last {days} days</h2>
            <p className="mt-1 max-w-xl text-xs leading-relaxed text-muted">
              {unassigned ? "Choose your side in Reviewed games at the bottom of Overview to include your moves and generate practice puzzles."
                : "Review a game as White or Black to see trends, tactical chances and your strongest phases."}
            </p>
          </div>
          {longer ?
            <button className="cursor-pointer text-xs font-semibold text-gold" onClick={() => setDays(longer)}>See your {longer}-day report →</button>
            : <Link href="/games" className="inline-flex items-center gap-2 text-xs font-semibold text-gold">My games <ArrowRight size={15} /></Link>}
        </section>
      )}
      {tab === "Overview" && <>
        {report.games > 0 && <Overview report={report} />}
        <div className={split}>
          {report.games ? <Trend key={days} report={report} /> : <Practice report={report} data={data} />}
          {plan}
        </div>
        {report.games > 0 && <div className={split}>
          <SkillRadar report={report} />
          <Improvement report={report} />
        </div>}
        {activity}
        <RecentReviews reviews={reviews} days={days} reload={refresh} />
      </>}
      {(tab === "Performance" || tab === "Weaknesses") && report.games > 0 &&
        <Performance key={days + tab} section={tab} report={report} data={data} />}
      {tab === "Training" && <>
        <Practice report={report} data={data} />
        <div className={split}>{activity}{plan}</div>
      </>}
    </div>
  );
}
