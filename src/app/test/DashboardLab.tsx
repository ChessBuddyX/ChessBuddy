"use client";

import OriginMenu from "@/app/components/OriginMenu";
import { useId, useState } from "react";
import { Award, CalendarDays, Check, ChevronDown, PanelLeft, PanelTop, Rows2, Trophy } from "lucide-react";
import { userRoles, type UserRole } from "@/types/user";
import { NewTag, NotificationBadge } from "../components/NotificationBadge";
import ProfileView, { PracticeCard } from "../(main)/dashboard/ProfileView";
import s from "../(main)/dashboard/Profile.module.css";
import { activity, focus, reports } from "../../../tests/dashboardSample";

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
      <div className="flex items-center gap-2">Preview role
        <OriginMenu<UserRole> label="Preview role" value={role} options={userRoles} onSelect={setRole} />
      </div>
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
  return <ProfileView
    player={player}
    report={report} activity={activity} changePeriod={setDays} trophy={trophy}
    practice={<Practice />} reviews={<RecentGames />} focus={focus[days]}
    preview={{ layout, controls, awards }}
  />;
}
