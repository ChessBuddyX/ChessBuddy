"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { MobileSection } from "./MobileSection";
import "./mobile.css";
import Link from "next/link";
import { themes } from "@/app/themes";
import { useTheme } from "@/app/useTheme";
import { useSearchParams } from "next/navigation";
import axios from "axios";
import { refreshPractice } from "@/app/hooks/review/verifyPuzzles";
import { ArrowRight, ChartNoAxesCombined, CircleAlert, Crosshair, LayoutDashboard, LoaderCircle, RefreshCw, Swords } from "lucide-react";
import { useReviewManager } from "@/app/providers/ReviewManagerProvider";
import type { DashboardData } from "@/app/api/dashboard/route";
import Performance, { Practice } from "./Performance";
import { Activity, Improvement, Plan, PracticePreview, SkillRadar } from "./Overview";
import { dateLabel, panel, percentage, Trend } from "./Charts";
import type { Insights } from "@/backend/lib/training/insights";

type Recent = DashboardData["recent"][number];

function ReviewRow({ game, reload }: { game: Recent; reload: () => void }) {
  const [expanded, setExpanded] = useState(false);
  const [draft, setSide] = useState<string>();
  const side = draft ?? game.side ?? "";
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [failed, setFailed] = useState(false);
  const changed = side !== (game.side ?? "");
  async function update() {
    setBusy(true);
    setFailed(false);
    try {
      const { data } = await refreshPractice(game.id, side);
      setMessage(side === "study" ? "Excluded from training." :
        "Saved · " + data.summary.candidates + " qualifying positions.");
      setSide(undefined);
      reload();
    } catch (error) {
      setFailed(true);
      setMessage(axios.isAxiosError(error) && error.response?.data?.message || "Could not update this review. Please retry.");
    } finally { setBusy(false); }
  }
  return <article className="review-entry border-b border-border py-5 last:border-none">
    <div className="flex flex-wrap items-center justify-between gap-4">
      <Link href={"/games/" + game.id + "/review"} className="min-w-0 flex-1 basis-56 [overflow-wrap:anywhere] hover:text-purple">
        <strong>{game.title || "Untitled game"} ↗</strong>
        <span className="mt-1 block text-sm text-muted">{dateLabel(game.day)} · Depth {game.depth}{game.opening && " · " + game.opening}</span>
      </Link>
      {game.side && <button className="review-toggle text-purple lg:hidden" aria-expanded={expanded}
        onClick={() => setExpanded(!expanded)}>
        {game.accuracy != null && game.accuracy.toFixed(1) + "% / "}
        {changed ? "Unsaved" : side || "Choose side"} {expanded ? "-" : "+"}
      </button>}
      <div className={"flex flex-wrap items-center gap-2 " + (!expanded && game.side ? "max-lg:hidden" : "")}>
        <span className="min-w-24 text-xs">{game.accuracy === null ? game.side === "study" ? "Study only" : "Unassigned" : "Accuracy " + game.accuracy.toFixed(1) + "%"}</span>
        <select aria-label={"Your side in " + game.title} value={side} disabled={busy}
          onChange={e => { setSide(e.target.value); setMessage(""); }}>
          <option value="" disabled>Choose side</option>
          <option value="white">White</option><option value="black">Black</option><option value="study">Study only</option>
        </select>
        <div className="min-w-11">
          {changed ? <button disabled={busy} className="rounded-lg bg-primary px-3 text-primary-foreground" onClick={update}>Save</button> :
            game.side && game.side !== "study" && <button title="Regenerate puzzles" aria-label={"Regenerate puzzles for " + game.title}
              className="grid size-11 place-items-center text-muted hover:text-gold" disabled={busy} onClick={update}>
              <RefreshCw size={17} className={busy ? "motion-safe:animate-spin" : ""}/>
            </button>}
        </div>
      </div>
    </div>
    {(busy || message) && <p role="status" className={"mt-2 text-sm " + (failed ? "text-rose-300" : "text-green")}>{busy ? "Checking saved positions…" : message}</p>}
  </article>;
}

function RecentReviews({ reviews, reload, days }: { reviews: Recent[]; reload: () => void; days: number }) {
  const [count, setCount] = useState(5);
  return <section id="reviews" className={panel}>
    <h2 className="mb-2 font-semibold">Reviewed games · Last {days} days</h2>
    <p className="max-w-prose text-sm text-muted">{reviews.length ?
      "Save your side to include your moves and generate practice puzzles. Study only excludes a game from personal stats and practice." :
      "No reviews in this period. Review a game to track your moves here."}</p>
    {reviews.slice(0,count).map(game => <ReviewRow key={game.id} game={game} reload={reload}/>)}
    {reviews.length > count && <button className="mt-3 font-semibold text-purple" onClick={() => setCount(count+10)}>Show more games · {reviews.length-count} remaining</button>}
  </section>;
}

function Overview({ report }: { report: Insights }) {
  const { wins, draws, losses } = report.results;
  const recorded = wins + draws + losses;
  const delta = report.delta;
  const handled = report.opportunities - report.missed;
  const cards = [
    {
      label: "Games reviewed", icon: Swords, tint: "bg-purple/10 text-purple", value: report.games,
      trend: report.prior.games ? report.games - report.prior.games : null,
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
      trend: report.prior.games ? report.blunders-report.priorBlunders : null,
      note: <>{report.mistakes} mistakes · {report.inaccuracies} inaccuracies</>,
    },
    {
      label: "Tactical success", icon: Crosshair, tint: "bg-gold/10 text-gold", value: percentage(handled, report.opportunities),
      trend: report.indicators.tactics !== null && report.prior.tactics !== null ? Math.round(10*(report.indicators.tactics-report.prior.tactics))/10 : null,
      note: report.opportunities ? handled + " of " + report.opportunities + " handled" : "No measured chances",
    },
  ];
  return <div className="dashboard-metrics grid grid-cols-2 gap-3 sm:gap-5 xl:grid-cols-4">
    {cards.map(({ label, icon: Icon, tint, value, note, trend }) =>
      <div key={label} className="relative min-w-0 rounded-xl bg-surface flex flex-col p-4 max-[360px]:px-3 sm:p-5 xl:p-6">
        <div className="flex items-center justify-between gap-1.5 max-[420px]:min-h-10">
          <h2 className="metric-label text-sm font-medium text-muted">{label}</h2>
          <span className={`grid size-7 shrink-0 place-items-center rounded-lg max-[420px]:size-5 ${tint}`}><Icon size={15} /></span>
        </div>
        <p className="my-3 text-2xl sm:text-3xl leading-9 font-semibold tracking-tight">{value}</p>
        <p className="text-xs leading-relaxed text-muted">{note}</p>
        {trend != null && <p className="mt-2 text-xs text-muted">{trend>0 && "+"}{trend}{label === "Tactical success" && " pts"} vs prior period</p>}
      </div>)}
  </div>;
}

function ThemeSettings() {
  const { theme, setTheme } = useTheme();
  return (
    <section className={panel + " flex flex-wrap items-center justify-between gap-4"} aria-labelledby="theme-heading">
      <div>
        <h2 id="theme-heading" className="font-semibold">Theme</h2>
        <p className="mt-1 text-sm text-muted">Choose the colors used throughout ChessBuddy on this device.</p>
      </div>
      <select
        aria-labelledby="theme-heading"
        className="w-full sm:w-56"
        value={theme.name}
        onChange={event => {
          const next = themes.find(option => option.name === event.target.value);
          if (next) setTheme(next);
        }}
      >
        {themes.map(option => <option key={option.name} value={option.name}>{option.name}</option>)}
      </select>
    </section>
  );
}

const tabs = ["Overview", "Performance", "Weaknesses", "Training", "Settings"] as const;
const split = "grid items-start gap-5 sm:gap-6 lg:grid-cols-[minmax(0,1.55fr)_minmax(300px,1fr)]";

export default function Dashboard() {
  const [data, setData] = useState<DashboardData>();
  const params = useSearchParams();
  const period = Number(params.get("days"));
  const days = period === 9 || period === 90 ? period : 30;
  const tab = tabs.find(value => value.toLowerCase() === params.get("section")) ?? "Overview";
  const positions = useRef(new Map<string, number>());
  const restore = useRef<number | null>(null);
  useLayoutEffect(() => {
    if (restore.current === null) return;
    window.scrollTo({ top: restore.current, behavior: "instant" });
    restore.current = null;
  }, [tab, days]);
  function navigate(section: typeof tabs[number], duration = days, anchor?: string) {
    if (!anchor && section === tab && duration === days) return;
    const url = new URL(window.location.href);
    url.searchParams.set("section", section.toLowerCase());
    url.searchParams.set("days", String(duration));
    url.hash = anchor ?? "";
    if (section !== tab) positions.current.set(tab + days, window.scrollY);
    restore.current = anchor ? null : positions.current.get(section + duration) ?? 0;
    if (section === tab) window.history.replaceState(null, "", url);
    else window.history.pushState(null, "", url);
  }
  const [loaded, setLoaded] = useState<string>();
  const [version, setVersion] = useState(0);
  const [error, setError] = useState(false);
  const { jobs } = useReviewManager();
  const finished = jobs.filter((job) => job.status === "completed").map((job) => job.id).join();
  const request = finished + "/" + version;
  const loading = request !== loaded;
  const refresh = () => setVersion((value) => value + 1);
  useEffect(() => {
    const controller = new AbortController();

    axios.get<DashboardData>("/api/dashboard", { signal: controller.signal })
      .then(({ data }) => { setData(data); setError(false); })
      .catch(() => { if (!controller.signal.aborted) setError(true); })
      .finally(() => { if (!controller.signal.aborted) setLoaded(request); });
    return () => controller.abort();
  }, [request]);

  const today = data?.activity.at(-1)?.date;
  useEffect(() => {
    if (!today) return;
    const midnight = Date.parse(today) + 86_400_000;
    const refreshDay = () => setVersion(value => value + 1);
    const timer = window.setTimeout(refreshDay, Math.max(1000, midnight - Date.now() + 1000));
    return () => window.clearTimeout(timer);
  }, [today]);

  useEffect(() => {
    if (data && tab === "Overview" && window.location.hash === "#reviews") {
      const reviews = document.getElementById("reviews");
      const fold = reviews?.closest("details");
      if (fold) fold.open = true;
      (fold ?? reviews)?.scrollIntoView();
      window.history.replaceState(null, "", window.location.pathname + window.location.search);
    }
  }, [data, tab, params]);
  const alert = error && <div role="alert" className="mx-auto my-5 max-w-xl rounded-xl border border-rose-300/40 bg-surface p-5">
    {data ? "Update failed. Showing the last available report." : "Could not load your dashboard."}
    <button className="ml-3 font-semibold text-gold" disabled={loading} onClick={refresh}>{loading ? "Retrying…" : "Retry"}</button></div>;
  const placeholder = !data && !error && <div role="status" className="mx-auto max-w-7xl space-y-6 p-6 max-lg:space-y-3 max-lg:p-0">
    <p className="flex items-center gap-2"><LoaderCircle className="motion-safe:animate-spin" size={18}/>Loading your dashboard…</p>
    <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">{tabs.slice(0,4).map(name => <div key={name} className="h-36 max-lg:h-28 rounded-xl bg-surface motion-safe:animate-pulse"/>)}</div>
    <div className="h-80 rounded-xl bg-surface motion-safe:animate-pulse"/>
  </div>;
  const settings = tab === "Settings";
  const report = data?.windows[days];
  return (
    <div className="dashboard mx-auto max-w-[1440px] space-y-5 px-4 pt-6 pb-10 text-[13px] tabular-nums max-[360px]:px-3 sm:space-y-6 sm:px-6 sm:pt-8 lg:px-8 xl:px-10 xl:pt-10">
      <header className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-x-4 sm:gap-y-6">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="grid size-9 shrink-0 place-items-center rounded-xl border border-purple/20 bg-purple/10 text-purple">
            <LayoutDashboard size={19} />
          </span>
          <div className="grid min-w-0">
            {/* Size the header for both titles, even when the report text wraps. */}
            <div className={`col-start-1 row-start-1 ${settings ? "invisible" : ""}`}>
              <h1 className="break-words text-xl font-bold tracking-tight sm:text-2xl">Your progress{data?.username && `, ${data.username}`}</h1>
              {report && <p className="mt-1.5 text-xs leading-relaxed text-muted">{dateLabel(report.daily[0].date)} – {dateLabel(report.daily[days - 1].date)} · Latest review per game · UTC {loading && "· Updating…"}</p>}
            </div>
            <h1 className={`col-start-1 row-start-1 self-center break-words text-xl font-bold tracking-tight sm:text-2xl ${settings ? "" : "invisible"}`}>Dashboard settings</h1>
          </div>
        </div>
      </header>
      <nav aria-label="Dashboard navigation" className="dashboard-mobile sticky top-16 z-20 hidden items-center gap-2 border-b border-border bg-background py-1.5 max-lg:flex">
        <select aria-label="Dashboard section" className="min-w-0 flex-1 font-semibold" value={tab}
          onChange={e => navigate(e.target.value as Section)}>
          {tabs.map(name => <option key={name}>{name}</option>)}
        </select>
        <select className={settings ? "invisible" : undefined} aria-label="Report period" value={days}
          onChange={e => navigate(tab, Number(e.target.value))}>
          {[9,30,90].map(n => <option key={n} value={n}>{n} days</option>)}
        </select>
        {tab === "Training" && <Link href="/puzzles?tab=practice" aria-label="Start practice" className="grid size-11 shrink-0 place-items-center rounded-lg bg-primary text-primary-foreground"><Crosshair size={21}/></Link>}
      </nav>
      <div className="dashboard-nav max-lg:hidden sticky top-16 z-20 flex flex-wrap items-center justify-between gap-2 border-b border-border bg-background py-2 lg:top-0">
        <div role="group" aria-label="Report period" className={`flex rounded-xl border border-border bg-surface p-1 max-sm:w-full ${settings ? "invisible" : ""}`}>
          {([9, 30, 90] as const).map((value) => <button type="button" key={value} aria-label={"Last " + value + " days"} aria-pressed={days === value} onClick={() => navigate(tab,value)}
            className="flex-1 cursor-pointer rounded-lg whitespace-nowrap px-2.5 py-2 text-xs font-semibold text-muted transition-colors hover:text-foreground aria-pressed:bg-purple/15 aria-pressed:text-purple">
            {value} days
          </button>)}
        </div>
        <div role="group" aria-label="Dashboard sections" className="flex w-full flex-wrap justify-between gap-x-2 sm:order-first sm:max-w-xl md:flex-1 md:basis-[29rem]">
          {tabs.map(name => <button key={name} type="button" aria-pressed={tab === name} onClick={() => navigate(name)}
            className="cursor-pointer border-b-2 border-transparent py-2.5 text-xs font-semibold text-muted hover:text-foreground aria-pressed:border-gold aria-pressed:text-gold sm:px-2 sm:text-xs">
            {name}
          </button>)}
        </div>
      </div>
      {settings && <ThemeSettings />}
      {!settings && alert}
      {!settings && placeholder}
      {data && <Reports data={data} days={days} tab={tab} navigate={navigate} refresh={refresh} />}
    </div>
  );
}

type Section = typeof tabs[number];

function Reports({ data, days, tab, navigate, refresh }: {
  data: DashboardData;
  days: Insights["days"];
  tab: Section;
  navigate: (section: Section, duration?: Insights["days"], anchor?: string) => void;
  refresh: () => void;
}) {
  const report = data.windows[days];
  const reviews = data.recent.filter(game => game.day >= report.daily[0].date);
  const unassigned = reviews.some(game => !game.side);
  const longer = ([30,90] as const).find(n => days < n && data.windows[n].games);
  const plan = <Plan key={data.username + "/" + data.activity.at(-1)?.date} data={data} />;
  const activity = <Activity key={days} days={data.activity.slice(-days)} />;
  return (
    <div hidden={tab === "Settings"} className="space-y-6">
      {!report.games && (
        <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-purple/20 bg-linear-to-br from-purple/10 to-surface p-5 sm:p-6">
          <div>
            <h2 className="font-semibold">{tab} · No personal reviews in the last {days} days</h2>
            <p className="mt-1 max-w-xl text-sm leading-relaxed text-muted">
              {unassigned ? "Choose your side to unlock personal stats and practice puzzles."
                : "Review as White or Black to see trends and tactical chances. Use the training plan while you build up a history."}
            </p>
          </div>
          {unassigned && <button className="font-semibold text-purple" onClick={() => navigate("Overview",days,"reviews")}>Choose your side →</button>}
          {longer ?
            <button className="cursor-pointer text-xs font-semibold text-gold" onClick={() => navigate(tab,longer)}>See your {longer}-day report →</button>
            : !unassigned && <Link href="/games" className="inline-flex items-center gap-2 text-xs font-semibold text-gold">My games <ArrowRight size={15} /></Link>}
        </section>
      )}
      {!report.games && (tab === "Performance" || tab === "Weaknesses") && <Practice report={report} data={data}/>}
      <div hidden={tab !== "Overview"} className="space-y-6">
        {report.games > 0 && <Overview report={report} />}
        <div className={split}>
          {report.games ? <div className="min-w-0 max-lg:order-last lg:contents"><Trend key={days} report={report} /></div> : tab === "Overview" && plan}
          <PracticePreview data={data} open={() => navigate("Training")}/>
        </div>
        {report.games > 0 && <div className={split}>
          <MobileSection title="Skill comparison"><SkillRadar report={report} /></MobileSection>
          <MobileSection title="Improvement metrics"><Improvement report={report} onFocus={() => navigate("Weaknesses")} /></MobileSection>
        </div>}
        <MobileSection title="Activity calendar">{activity}</MobileSection>
        <MobileSection title={"Reviewed games (" + reviews.length + ")"} reviews={unassigned}><RecentReviews reviews={reviews} days={days} reload={refresh} /></MobileSection>
      </div>
      {report.games > 0 && (["Performance","Weaknesses"] as const).map(section =>
        <div key={section} hidden={section !== tab} className="space-y-6">
          <Performance key={days} section={section} report={report} data={data} />
        </div>)}
      {tab === "Training" && <>
        <Practice report={report} data={data} />
        <div className={split}>{plan}<div className="space-y-4"><h2 className="font-semibold">Training activity · Last {days} days</h2>{activity}</div></div>
      </>}
    </div>
  );
}
