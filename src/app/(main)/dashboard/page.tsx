"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import Profile from "./Profile";
import "./mobile.css";
import Link from "next/link";
import dynamic from "next/dynamic";
import { useSearchParams } from "next/navigation";
import axios from "axios";
import { ArrowRight, Award, Crosshair, LayoutDashboard, LoaderCircle } from "lucide-react";
import { useReviewManager } from "@/app/providers/ReviewManagerProvider";
import { achievementLabel, useUnreadAchievementCount } from "@/app/components/AchievementNotices";
import { NotificationBadge } from "@/app/components/NotificationBadge";
import type { DashboardData } from "@/app/api/dashboard/route";
import Performance, { Practice } from "./Performance";
import { Activity, Plan } from "./Overview";
import { dateLabel } from "./Charts";
import type { Insights } from "@/backend/lib/training/insights";

const Achievements = dynamic(() => import("./Achievements"));
const tabs = ["Profile", "Performance", "Weaknesses", "Training", "Achievements"] as const;
const split = "grid items-start gap-5 sm:gap-6 lg:grid-cols-[minmax(0,1.55fr)_minmax(300px,1fr)]";

export default function Dashboard() {
  const [snapshot, setData] = useState<DashboardData>();
  // A dashboard request that started before a solve can finish after it.
  const [confirmed, setConfirmed] = useState<Record<number, string>>({});
  const data = useMemo(() => snapshot && {
    ...snapshot,
    training: snapshot.training.map(item =>
      confirmed[item.slot] === snapshot.username + "/" + item.day ? { ...item, done: true } : item),
  }, [snapshot, confirmed]);
  function completeExercise({ slot, day }: DashboardData["training"][number]) {
    setConfirmed(previous => ({ ...previous, [slot]: snapshot?.username + "/" + day }));
  }
  const params = useSearchParams();
  const period = Number(params.get("days"));
  const days = period === 9 || period === 90 ? period : 30;
  const tab = tabs.find(value => value.toLowerCase() === params.get("section")) ?? "Profile";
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
    if (data && tab === "Profile" && window.location.hash === "#reviews") {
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
  const achievements = tab === "Achievements";
  const profile = tab === "Profile" && !!data;
  const count = useUnreadAchievementCount();
  const unread = achievements ? 0 : count;
  const report = data?.windows[days];
  return (
    <div className="dashboard mx-auto max-w-[1440px] space-y-5 px-4 pt-6 pb-10 text-[13px] tabular-nums max-[360px]:px-3 sm:space-y-6 sm:px-6 sm:pt-8 lg:px-8 xl:px-10 xl:pt-10">
      {!profile && <header className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-x-4 sm:gap-y-6">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="grid size-9 shrink-0 place-items-center rounded-xl border border-purple/20 bg-purple/10 text-purple">
            <LayoutDashboard size={19} />
          </span>
          <div className="min-w-0">
              <h1 className="break-words text-xl font-bold tracking-tight sm:text-2xl">Your progress{data?.username && `, ${data.username}`}</h1>
              {report && <p className="mt-1.5 text-xs leading-relaxed text-muted">{dateLabel(report.daily[0].date)} – {dateLabel(report.daily[days - 1].date)} · Latest review per game · UTC {loading && "· Updating…"}</p>}
          </div>
        </div>
      </header>}
      <nav aria-label="Dashboard navigation" className="dashboard-mobile sticky top-16 z-20 hidden items-center gap-2 border-b border-border bg-background py-1.5 max-lg:flex">
        <select aria-label="Dashboard section" className="min-w-0 flex-1 font-semibold" value={tab}
          onChange={e => navigate(e.target.value as Section)}>
          {tabs.map(name => <option key={name} value={name}>{name}{unread > 0 && name === "Achievements" && ` (${unread})`}</option>)}
        </select>
        {!profile && unread > 0 && <button type="button" aria-label={"View " + achievementLabel(unread)} onClick={() => navigate("Achievements")}
          className="relative grid size-11 shrink-0 place-items-center rounded-xl bg-surface text-gold">
          <Award size={20} /><NotificationBadge count={unread} label={achievementLabel(unread)} />
        </button>}
        {!profile && <select aria-label="Report period" value={days}
          onChange={e => navigate(tab, Number(e.target.value))}>
          {[9,30,90].map(n => <option key={n} value={n}>{n} days</option>)}
        </select>}
        {tab === "Training" && <Link href="/puzzles?tab=practice" aria-label="Start practice" className="grid size-11 shrink-0 place-items-center rounded-lg bg-primary text-primary-foreground"><Crosshair size={21}/></Link>}
      </nav>
      <div className="dashboard-nav max-lg:hidden sticky top-16 z-20 flex flex-wrap items-center justify-between gap-2 border-b border-border bg-background py-2 lg:top-0">
        {profile && report ? <p className="px-3 text-xs text-muted">
          {dateLabel(report.daily[0].date)} – {dateLabel(report.daily[days - 1].date)} · UTC {loading && "· Updating…"}
        </p> : <div role="group" aria-label="Report period" className="flex rounded-xl border border-border bg-surface p-1 max-sm:w-full">
          {([9, 30, 90] as const).map((value) => <button type="button" key={value} aria-label={"Last " + value + " days"} aria-pressed={days === value} onClick={() => navigate(tab,value)}
            className="flex-1 cursor-pointer rounded-lg whitespace-nowrap px-2.5 py-2 text-xs font-semibold text-muted transition-colors hover:text-foreground aria-pressed:bg-purple/15 aria-pressed:text-purple">
            {value} days
          </button>)}
        </div>}
        <div role="group" aria-label="Dashboard sections" className="flex w-full flex-wrap justify-between gap-x-1 sm:order-first sm:max-w-2xl md:flex-1 md:basis-[33rem]">
          {tabs.map(name => <button key={name} type="button" aria-pressed={tab === name} onClick={() => navigate(name)}
            className="relative cursor-pointer border-b-2 border-transparent py-2.5 text-xs font-semibold text-muted hover:text-foreground aria-pressed:border-gold aria-pressed:text-gold sm:px-2 sm:text-xs">
            {name}
            {name === "Achievements" && <NotificationBadge count={unread} label={achievementLabel(unread)} />}
          </button>)}
        </div>
      </div>
      {alert}
      {placeholder}
      {achievements && data && <Achievements completed={data.completedLevels} />}
      {data && <Reports unread={unread} data={data} days={days} tab={tab} navigate={navigate} refresh={refresh} onSolved={completeExercise} />}
    </div>
  );
}

type Section = typeof tabs[number];

function Reports({ data, days, tab, navigate, refresh, onSolved, unread }: {
  unread: number;
  data: DashboardData;
  days: Insights["days"];
  tab: Section;
  navigate: (section: Section, duration?: Insights["days"], anchor?: string) => void;
  refresh: () => void;
  onSolved: (exercise: DashboardData["training"][number]) => void;
}) {
  const report = data.windows[days];
  const reviews = data.recent.filter(game => game.day >= report.daily[0].date);
  const unassigned = reviews.some(game => !game.side);
  const longer = ([30,90] as const).find(n => days < n && data.windows[n].games);
  const plan = <Plan key={data.username + "/" + data.activity.at(-1)?.date} data={data} refresh={refresh} onSolved={onSolved} />;
  const activity = <Activity key={days} days={data.activity.slice(-days)} />;
  const empty = report.games ? undefined : (
    <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-purple/20 bg-linear-to-br from-purple/10 to-surface p-5 sm:p-6">
      <div>
        <h2 className="font-semibold">{tab} · No personal reviews in the last {days} days</h2>
        <p className="mt-1 max-w-xl text-sm leading-relaxed text-muted">
          {unassigned ? "Choose your side to unlock personal stats and practice puzzles."
            : "Review as White or Black to see trends and tactical chances. Use the training plan while you build up a history."}
        </p>
      </div>
      {unassigned && <button className="font-semibold text-purple" onClick={() => navigate("Profile",days,"reviews")}>Choose your side →</button>}
      {longer ?
        <button className="cursor-pointer text-xs font-semibold text-gold" onClick={() => navigate(tab, longer)}>See your {longer}-day report →</button>
        : !unassigned && <Link href="/games" className="inline-flex items-center gap-2 text-xs font-semibold text-gold">My games <ArrowRight size={15} /></Link>}
    </section>
  );
  return (
    <div hidden={tab === "Achievements"} className="space-y-6">
      {tab !== "Profile" && empty}
      {!report.games && (tab === "Performance" || tab === "Weaknesses") && <Practice report={report} data={data}/>}
      <div hidden={tab !== "Profile"}>
        <Profile data={data} days={days} reviews={reviews} unread={unread} navigate={navigate}
          refresh={refresh} onSolved={onSolved} empty={empty} />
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
