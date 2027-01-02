"use client";

import { lazy, memo, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { GuestDashboard } from "@/app/components/guest/GuestPages";
import { useGuest } from "@/app/components/guest/GuestProvider";
import Profile from "./Profile";
import "./mobile.css";
import Link from "next/link";
import DashboardSkeleton from "./DashboardSkeleton";
import OriginMenu from "@/app/components/OriginMenu";
import PeriodSwitch, { periods } from "./PeriodSwitch";
import styles from "./Handoff.module.css";
import { useSearchParams } from "next/navigation";
import { onGameDeleted } from "@/app/gameDeletion";
import { invalidateDashboard, loadDashboard } from "@/app/accountRequests";
import { useAccess } from "@/app/AccessSession";
import { ArrowRight, Award, Crosshair } from "lucide-react";
import { reviewManager } from "@/backend/lib/game-review/reviewManager";
import { achievementLabel, useUnreadAchievementCount } from "@/app/components/AchievementNotices";
import { NotificationBadge } from "@/app/components/NotificationBadge";
import type { DashboardData } from "@/app/api/dashboard/route";
import Performance, { Practice, Training } from "./Performance";
import { dateLabel } from "./Charts";
import type { Insights } from "@/backend/lib/training/insights";

const RewardInbox = lazy(() => import("./RewardInbox"));
const Achievements = lazy(() => import("./Achievements"));
const tabs = ["Profile", "Performance", "Weaknesses", "Training", "Achievements"] as const;

export default function Dashboard() {
  const { guest } = useGuest();
  return guest ? <GuestDashboard /> : <PlayerDashboard />;
}

function PlayerDashboard() {
  const [snapshot, setData] = useState<DashboardData>();
  // A dashboard request that started before a solve can finish after it.
  const [confirmed, setConfirmed] = useState<Record<number, string>>({});
  const data = useMemo(() => snapshot && {
    ...snapshot,
    training: snapshot.training.map(item =>
      confirmed[item.slot] === snapshot.username + "/" + item.day ? { ...item, done: true } : item),
  }, [snapshot, confirmed]);
  const completeExercise = useCallback(({ slot, day }: DashboardData["training"][number]) => {
    setConfirmed(previous => ({ ...previous, [slot]: snapshot?.username + "/" + day }));
  }, [snapshot?.username]);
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
  const navigate = useCallback((section: Section, duration = days, anchor?: string) => {
    if (!anchor && section === tab && duration === days) return;
    const url = new URL(window.location.href);
    url.searchParams.set("section", section.toLowerCase());
    url.searchParams.set("days", String(duration));
    url.hash = anchor ?? "";
    if (section !== tab) positions.current.set(tab + days, window.scrollY);
    restore.current = anchor ? null : positions.current.get(section + duration) ?? 0;
    if (section === tab) window.history.replaceState(null, "", url);
    else window.history.pushState(null, "", url);
  }, [days, tab]);
  const [loaded, setLoaded] = useState<string>();
  const [version, setVersion] = useState(0);
  const [error, setError] = useState(false);
  useEffect(() => onGameDeleted(() => setVersion(value => value + 1)), []);
  const finished = useSyncExternalStore(reviewManager.subscribe, reviewManager.getCompletionCount, () => 0);
  const request = finished + "/" + version + (useAccess()?.hasFullAccess ? "/full" : "");
  const loading = request !== loaded;
  const refresh = useCallback(() => {
    invalidateDashboard();
    setVersion(value => value + 1);
  }, []);
  useEffect(() => {
    // The sidebar and access session may still be using this same request.
    let active = true;
    loadDashboard()
      .then(data => { if (active) { setData(data); setError(false); } })
      .catch(() => { if (active) setError(true); })
      .finally(() => { if (active) setLoaded(request); });
    return () => { active = false; };
  }, [request]);

  useEffect(() => {
    if (typeof BroadcastChannel === "undefined") return;
    const channel = new BroadcastChannel("cb-rewards");
    channel.onmessage = event => { if (event.data !== "visited") refresh(); };
    return () => channel.close();
  }, [refresh]);
  const today = data?.activity.at(-1)?.date;
  useEffect(() => {
    if (!today) return;
    const midnight = Date.parse(today) + 86_400_000;
    const timer = window.setTimeout(refresh, Math.max(1000, midnight - Date.now() + 1000));
    return () => window.clearTimeout(timer);
  }, [today, refresh]);

  useEffect(() => {
    if (data && tab === "Profile" && window.location.hash === "#reviews") {
      document.getElementById("reviews")?.scrollIntoView();
      window.history.replaceState(null, "", window.location.pathname + window.location.search);
    }
  }, [data, tab, params]);
  const alert = error && <div role="alert" className="mx-auto my-5 max-w-xl rounded-xl border border-rose-300/40 bg-surface p-5">
    {data ? "Update failed. Showing the last available report." : "Could not load your dashboard."}
    <button className="ml-3 font-semibold text-gold" disabled={loading} onClick={refresh}>{loading ? "Retrying…" : "Retry"}</button></div>;
  const [revealed, setRevealed] = useState(false);
  const achievements = tab === "Achievements";
  const profile = tab === "Profile";
  const showPeriod = !profile && !achievements;
  const count = useUnreadAchievementCount();
  const unread = achievements ? 0 : count;
  const report = data?.windows[days];
  return (
    <div className="dashboard mx-auto max-w-360 space-y-5 px-4 pt-6 pb-10 text-[13px] tabular-nums max-[360px]:px-3 sm:space-y-6 sm:px-6 sm:pt-8 lg:px-8 xl:px-10 xl:pt-10">
      <nav aria-label="Dashboard navigation" className="dashboard-mobile hidden items-center gap-2 rounded-2xl bg-background p-2 max-lg:flex">
        <div className="relative flex min-w-0 flex-1 items-center gap-2">
          <OriginMenu className="min-w-0 flex-1" label="Dashboard section" value={tab} options={tabs}
            format={name => unread > 0 && name === "Achievements" ? `Achievements (${unread})` : name}
            onSelect={name => navigate(name)} />
          {!profile && unread > 0 && <button type="button" aria-label={"View " + achievementLabel(unread)} onClick={() => navigate("Achievements")}
            className={`relative grid size-11 shrink-0 place-items-center rounded-xl bg-surface text-gold ${tab === "Training" ? "max-[400px]:hidden" : ""}`}>
            <Award size={20} /><NotificationBadge count={unread} label={achievementLabel(unread)} />
          </button>}
          {showPeriod && <OriginMenu className="relative min-w-26 shrink-0" label="Report period" value={days}
          options={periods} format={n => `${n} days`} onSelect={n => navigate(tab, n)} />}
          {tab === "Training" && <Link href="/puzzles?tab=practice" aria-label="Start practice" className="grid size-11 shrink-0 place-items-center rounded-lg bg-primary text-primary-foreground"><Crosshair size={21}/></Link>}
        </div>
      </nav>
      <div className="dashboard-nav max-lg:hidden flex flex-wrap items-center justify-between gap-2 rounded-[20px] bg-background px-4 py-3">
        {profile && !report ? <div aria-hidden="true" className="h-4 w-44 rounded-full bg-surface" /> : profile && report ? <p className="px-3 text-xs text-muted">
          {dateLabel(report.daily[0].date)} – {dateLabel(report.daily[days - 1].date)} · UTC {loading && "· Updating…"}
        </p> : showPeriod && <PeriodSwitch days={days} onChange={value => navigate(tab, value)} />}
        <div role="group" aria-label="Dashboard sections" className="flex w-full flex-wrap justify-between gap-x-1 sm:order-first sm:max-w-[38rem] md:flex-1 md:basis-[33rem]">
          {tabs.map(name => <button key={name} type="button" aria-pressed={tab === name} onClick={() => navigate(name)}
            className="relative cursor-pointer border-b-2 border-transparent py-2.5 text-xs font-semibold text-muted hover:text-foreground aria-pressed:border-gold aria-pressed:text-gold sm:px-2 sm:text-xs">
            {name}
            {name === "Achievements" && <NotificationBadge count={unread} label={achievementLabel(unread)} />}
          </button>)}
        </div>
      </div>
      {alert}
      <Suspense fallback={<DashboardSkeleton profile={profile} />}>
        <div className="relative">
          {!revealed && (data || !error) && (
            <div className={data ? styles.leaving : undefined} aria-hidden={data ? true : undefined}
              onAnimationEnd={event => {
                if (data && event.target === event.currentTarget) setRevealed(true);
              }}>
              <DashboardSkeleton profile={profile} />
            </div>
          )}
          {data && <div className={revealed ? undefined : styles.entering}>
            {achievements && <><RewardInbox /><Achievements preferences={data.preferences} completed={data.completedLevels} /></>}
            <Reports unread={unread} data={data} days={days} tab={tab} navigate={navigate} refresh={refresh} onSolved={completeExercise} />
          </div>}
        </div>
      </Suspense>
    </div>
  );
}

type Section = typeof tabs[number];

const Reports = memo(function Reports({ data, days, tab, navigate, refresh, onSolved, unread }: {
  unread: number;
  data: DashboardData;
  days: Insights["days"];
  tab: Section;
  navigate: (section: Section, duration?: Insights["days"], anchor?: string) => void;
  refresh: () => void;
  onSolved: (exercise: DashboardData["training"][number]) => void;
}) {
  const report = data.windows[days];
  const since = report.daily[0].date;
  const reviews = useMemo(() => data.recent.filter(game => game.day >= since), [data.recent, since]);
  const unassigned = reviews.some(game => !game.side);
  const longer = ([30,90] as const).find(n => days < n && data.windows[n].games);
  const empty = report.games ? undefined : (
    <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-purple/20 bg-linear-to-br from-purple/10 to-surface p-5 sm:p-6">
      <div>
        <h2 className="font-semibold">{tab} · No personal reviews in the last {days} days</h2>
        <p className="mt-1 max-w-xl text-sm leading-relaxed text-muted">
          {unassigned ? "Open a review and choose your side to unlock personal stats and practice puzzles."
            : "Review a game as White or Black to see trends, tactical chances and practice tips."}
        </p>
      </div>
      {unassigned && <button className="font-semibold text-purple" onClick={() => navigate("Profile",days,"reviews")}>View reviews →</button>}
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
      {report.games > 0 && <div hidden={tab !== "Performance"} className="space-y-6">
        <Performance key={days} section="Performance" report={report} />
      </div>}
      {report.games > 0 && tab === "Weaknesses" && <Performance key={days} section="Weaknesses" report={report} data={data} />}
      {tab === "Training" && <Training key={days} report={report} data={data} />}
    </div>
  );
});
