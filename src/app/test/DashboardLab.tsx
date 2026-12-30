"use client";

import { useId, useState } from "react";
import { Award, CalendarDays, Check, ChevronDown, PanelLeft, PanelTop, Rows2, Trophy } from "lucide-react";
import { dateLabel, Trend } from "../(main)/dashboard/Charts";
import { ActivityHeatmap, ImprovementReport, SkillRadar } from "../(main)/dashboard/ProfileInsights";
import { userRoles, type UserRole } from "@/types/user";
import { NewTag, NotificationBadge } from "../components/NotificationBadge";
import ReportToolbar from "../(main)/dashboard/ReportToolbar";
import ProfileView, { PracticeCard } from "../(main)/dashboard/ProfileView";
import s from "../(main)/dashboard/Profile.module.css";
import { activity, focus, reports } from "./dashboardSample";

const layouts = [
  { name: "Side card", icon: PanelLeft },
  { name: "Banner", icon: PanelTop },
  { name: "Compact", icon: Rows2 },
] as const;
const reviews = [
  { opponent: "MossKnight", opening: "Italian Game", result: "Win", score: 91, tip: "The rook on the open file kept Black’s king on the back rank." },
  { opponent: "QuietBishop", opening: "Caro-Kann Defense", result: "Draw", score: 88, tip: "Trading the last pair of rooks left an equal pawn ending." },
  { opponent: "RookPilot", opening: "Queen’s Gambit", result: "Loss", score: 85, tip: "Check the knight fork on e6 before moving the queen." },
];
const rewards = ["Level 12 card", "Chapter II badge", "Bronze bot medal"];
const tabs = ["Profile", "Performance", "Weaknesses", "Training", "Achievements"] as const;
type Tab = typeof tabs[number];

function Practice() {
  const tasks = ["Solve the daily puzzle", "Complete 3 houses", "Practice knight forks", "Review a missed tactic"];
  const [done, update] = useState([true, true, false, false]);
  const count = done.filter(Boolean).length;
  return <PracticeCard done={count} total={tasks.length}>
    {tasks.map((task, i) => <button key={task} aria-pressed={done[i]}
      onClick={() => update(done.map((value, j) => i === j ? !value : value))}>
      <span>{done[i] && <Check size={14} strokeWidth={3} />}</span>{task}
    </button>)}
  </PracticeCard>;
}

function RecentGames() {
  return <section className={s.recent}>
    <h4><CalendarDays size={17} />Recent reviews</h4>
    {reviews.map(game => <details key={game.opponent}>
      <summary>
        <strong>{game.opponent}</strong><span>{game.opening}</span>
        <b data-result={game.result}>{game.result}</b>{game.score}%<ChevronDown size={16} />
      </summary>
      <p>{game.tip}</p>
    </details>)}
  </section>;
}

export default function DashboardLab() {
  const [tab, setTab] = useState<Tab>("Performance");
  const [layout, setLayout] = useState<typeof layouts[number]["name"]>("Side card");
  const [role, setRole] = useState<UserRole>("member");
  const player = { username: "Mira Chen", previewHandle: "@knightshift", rating: 1500, completedLevels: 12, role };
  const [days, setDays] = useState<keyof typeof reports>(30);
  const report = reports[days];
  const [showAwards, toggle] = useState(false);
  const [seen, markSeen] = useState(false);
  const awardsId = useId();
  const controls = <div className={s.controls}>
      <div className={s.switches} role="group" aria-label="Profile layout">
        {layouts.map(({ name, icon: Icon }, i) => <button key={name} aria-pressed={name === layout} onClick={() => setLayout(name)}>
          <Icon size={16} /><small>2{"ABC"[i]}</small>{name}
        </button>)}
      </div>
      <label>Preview role
        <select value={role} onChange={e => setRole(e.target.value as UserRole)}>
          {userRoles.map(value => <option key={value} value={value}>{value}</option>)}
        </select>
      </label>
    </div>;
  const trophy = <button className={s.awardsButton} aria-expanded={showAwards} aria-controls={awardsId}
    aria-label={seen || showAwards ? "Sample achievements" : `Sample achievements, ${rewards.length} new`} onClick={() => {
      toggle(!showAwards);
      if (showAwards) markSeen(true);
    }}>
    <Trophy size={18} />
    <NotificationBadge count={seen || showAwards ? 0 : rewards.length} />
  </button>;
  const awards = <section hidden={!showAwards} id={awardsId} className={s.awards}>
    {rewards.map(reward => <div key={reward}><Award size={21} />{reward}{!seen && <NewTag />}</div>)}
  </section>;
  return <>
    <nav aria-label="Dashboard preview" className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-border pb-2 text-xs">
      <div className="hidden flex-1 justify-between lg:flex lg:max-w-2xl">
        {tabs.map(name => <button key={name} aria-pressed={tab === name} onClick={() => setTab(name)}
          className="border-b-2 border-transparent px-2 py-2.5 text-muted hover:text-foreground aria-pressed:border-gold aria-pressed:text-gold">
          {name}
        </button>)}
      </div>
      <select aria-label="Dashboard section" value={tab} onChange={e => setTab(e.target.value as Tab)}
        className="rounded-xl bg-surface p-2 font-semibold lg:hidden">
        {tabs.map(name => <option key={name}>{name}</option>)}
      </select>
      <p className="text-muted">{dateLabel(report.daily[0].date)} – {dateLabel(report.daily[days - 1].date)} · UTC</p>
    </nav>
    {tab !== "Profile" && <div className={s.profile} data-dashboard-lab="">
      <div className={s.body}>
        <ReportToolbar section={tab} days={days} changePeriod={setDays} preview />
        {tab === "Performance" && <div className={s.chart}><Trend key={days} report={report} /></div>}
        {tab === "Weaknesses" && <div className={s.comparison}>
          <SkillRadar report={report} />
          <ImprovementReport report={report} focus={focus[days]} />
        </div>}
        {tab === "Training" && <ActivityHeatmap key={days} days={activity.slice(-days)} />}
        {tab === "Achievements" && <div className={s.awards}>
          {rewards.map((reward, i) => {
            const earned = report.daily.at(-[2, 14, 45][i]);
            return earned && <div key={reward}><Award size={21} />{reward}<small>{dateLabel(earned.date)}</small></div>;
          })}
        </div>}
      </div>
    </div>}
    <div hidden={tab !== "Profile"}>
      <ProfileView
        player={player}
        report={report} activity={activity} changePeriod={setDays} trophy={trophy}
        practice={<Practice />} reviews={<RecentGames />} focus={focus[days]}
        preview={{ layout, controls, awards }}
      />
    </div>
  </>;
}
