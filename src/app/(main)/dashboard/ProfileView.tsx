import { Activity, useState, type ReactNode } from "react";
import {
  ChevronLeft, ChevronRight, CircleAlert, CodeXml, Crosshair, Flame, LayoutDashboard,
  ListChecks, Puzzle, Swords, Target, UserRound,
} from "lucide-react";
import { ChapterBadge } from "@/app/components/puzzles/VillageCard";
import { chapters, levels } from "@/app/components/puzzles/village";
import { availableBuddy } from "@/app/components/useBuddy";
import { heroes } from "@/app/warriors/WarriorArt";
import { Warrior } from "@/app/warriors/Warriors";
import { allowed, type Overlay } from "@/lib/developer";
import type { UserRole } from "@/types/user";
import { playerPlans } from "@/types/access";
import { Trend } from "./Charts";
import ProfileFlip from "./ProfileFlip";
import PeriodSwitch from "./PeriodSwitch";
import { ActivityHeatmap, ImprovementReport, SkillRadar } from "./ProfileInsights";
import { activityStats, type ActivityDay, type ProfileReport } from "./profileData";
import s from "./Profile.module.css";

const roleIcons = { guest: UserRound, user: UserRound, member: UserRound, dev: CodeXml };

type Player = {
  username: string;
  preferences?: Overlay;
  role: UserRole | "guest";
  rating: number;
  completedLevels: number;
  previewHandle?: string;
};

function PlayerIdentity({ username, subtitle, role, preferences }: Pick<Player, "username" | "role" | "preferences"> & { subtitle?: string }) {
  const label = role === "admin" ? "dev" : role;
  const Icon = roleIcons[label];
  return <div className={s.identity}>
    <h3 style={{ color: preferences?.color }}>{username}</h3>
    {preferences?.title && <span>{preferences.title}</span>}
    {subtitle && <span aria-live="polite">{subtitle}</span>}
    <strong className={s.role}><Icon size={14} />{label}</strong>
  </div>;
}

function PreviewCard({ player, streak }: { player: Player; streak: number }) {
  const { username, role, completedLevels, previewHandle } = player;
  const full = role !== "guest" && playerPlans[role] === "full";
  const options = heroes.filter(hero => availableBuddy(hero.name, completedLevels, full, player.preferences) === hero.name);
  const [avatar, choose] = useState("Ember Fox");
  const hero = options.find(item => item.name === avatar) ?? options[0];
  function cycle(step: number) {
    const index = options.findIndex(item => item.name === hero.name);
    const name = options[(index + step + options.length) % options.length].name;
    choose(name);
  }
  return <aside className={s.player} aria-label={previewHandle ? "Sample player profile" : "Player profile"}>
    {hero && <div className={s.portrait}>
      <button aria-label="Previous avatar" onClick={() => cycle(-1)}><ChevronLeft size={16} /></button>
      <div className={s.avatar}><Warrior hero={hero} mood="idle" /></div>
      <button aria-label="Next avatar" onClick={() => cycle(1)}><ChevronRight size={16} /></button>
    </div>}
    <PlayerIdentity preferences={player.preferences} username={username} role={role} subtitle={previewHandle ?? hero?.name} />
    <PlayerProgress player={player} streak={streak} />
  </aside>;
}

function PlayerProgress({ player, streak }: { player: Player; streak: number }) {
  const { rating, completedLevels, previewHandle } = player;
  return <>
    <dl className={s.records}>
      <div><dt>Puzzle rating</dt><dd><Puzzle size={16} />{rating.toLocaleString("en-US")}</dd></div>
      <div title="Consecutive active days in the last 90 days"><dt>Day streak</dt><dd><Flame size={17} />{streak}</dd></div>
    </dl>
    <div className={s.collection}>
      <h4>Chapter badges</h4>
      <div className={s.badges}>
        {chapters.slice(0, previewHandle ? 3 : chapters.length).map(chapter => {
          const locked = !allowed(player.preferences, "badge-" + chapter.number, completedLevels >= chapter.last);
          const label = chapter.title + (locked ? " locked" : " earned");
          return <span key={chapter.number} title={label} role="img" aria-label={label}>
            <ChapterBadge chapter={chapter} locked={locked} />
          </span>;
        })}
      </div>
      <span>{completedLevels} of {levels.length} levels complete</span>
    </div>
  </>;
}

function Metrics({ report }: { report: ProfileReport }) {
  const { games, results: { wins, draws, losses }, mistakes, blunders, inaccuracies, opportunities, missed } = report;
  const { accuracy, tactics } = report.indicators;
  const best = Math.max(...report.daily.map(day => day.accuracy ?? 0));
  const unknown = games - wins - draws - losses;
  const cards = [
    { icon: Swords, title: "Games reviewed", value: games, note: `${wins} W · ${draws} D · ${losses} L` + (unknown ? ` · ${unknown} unknown` : ""),
      delta: report.prior.games ? games - report.prior.games : null },
    { icon: Target, title: "Avg. accuracy", value: accuracy === null ? "—" : accuracy.toFixed(1) + "%",
      note: accuracy === null ? "No reviews" : "Best day " + best + "%" },
    { icon: CircleAlert, title: "Blunders", value: blunders,
      note: mistakes + " mistakes" + (inaccuracies == null ? "" : ` · ${inaccuracies} inaccuracies`),
      delta: report.priorBlunders != null && report.prior.games ? blunders - report.priorBlunders : null },
    { icon: Crosshair, title: "Tactical success", value: tactics === null ? "—" : tactics + "%",
      note: opportunities ? `${opportunities - missed} of ${opportunities} chances` : "No measured chances" },
  ];
  return <div className={s.metrics}>
    {cards.map(({ icon: Icon, title, value, note, delta }) => (
      <div key={title}>
        <h4><Icon size={16} />{title}</h4>
        <strong>{value}</strong><span>{note}</span>
        {delta != null && <span className="block">{delta > 0 ? "+" : ""}{delta} vs prior period</span>}
      </div>
    ))}
  </div>;
}

export function PracticeCard({ done, total, children }: { done: number; total: number; children: ReactNode }) {
  return <section className={s.practice}>
    <div className={s.row}>
      <h4><ListChecks size={18} />Today’s practice</h4>
      <strong>{done}/{total}</strong>
    </div>
    <div className={s.track}><div style={{ width: 100 * done / total + "%" }} /></div>
    {children}
  </section>;
}

type ProfileProps = {
  player: Player;
  report: ProfileReport;
  activity: ActivityDay[];
  changePeriod: (days: ProfileReport["days"]) => void;
  trophy: ReactNode;
  practice: ReactNode;
  reviews: ReactNode;
  focus: ReactNode;
  empty?: ReactNode;
  preview?: { layout: string; controls: ReactNode; awards: ReactNode };
};

export default function ProfileView({ player, report, activity, changePeriod, trophy, practice,
  reviews, focus, empty, preview }: ProfileProps) {
  const { days } = report;
  const Title = preview ? "h3" : "h1";
  const streak = player.preferences?.streak ?? activityStats(activity).streak;
  const sideCard = <ProfileFlip key={player.username} username={preview ? undefined : player.username}
    completed={player.completedLevels}
    identity={<PlayerIdentity preferences={player.preferences} username={player.username} role={player.role} subtitle={player.previewHandle} />}
    progress={<PlayerProgress player={player} streak={streak} />} />;
  return <div className={s.profile} data-dashboard-lab={preview ? "" : undefined}>
    <div className={s.body} data-layout={preview?.layout ?? "Side card"}>
      {preview?.controls}
      <div className={s.layout}>
        {preview ? <>
          <Activity mode={preview.layout === "Side card" ? "visible" : "hidden"}>{sideCard}</Activity>
          {preview.layout !== "Side card" && <PreviewCard player={player} streak={streak} />}
        </> : sideCard}
        <div className={s.overview}>
          <div className={s.toolbar}>
            <Title className={s.title}><LayoutDashboard size={21} />{preview ? "Overview" : "Profile"}</Title>
            <PeriodSwitch days={days} onChange={changePeriod} preview={!!preview} />
            {trophy}
          </div>
          {preview?.awards}
          <Metrics report={report} />
          <div className={s.middle}>
            <div className={s.chart}>{empty ?? <Trend key={days} report={report} />}</div>
            {practice}
          </div>
        </div>
      </div>
      <div className={s.comparison}>
        <SkillRadar report={report} />
        <ImprovementReport report={report} focus={focus} />
      </div>
      <ActivityHeatmap key={days} days={activity.slice(-days)} />
      {reviews}
    </div>
  </div>;
}
