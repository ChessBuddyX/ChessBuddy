import { useState, type ReactNode } from "react";
import Link from "next/link";
import { CalendarDays, Check, Trophy } from "lucide-react";
import { achievementLabel } from "@/app/components/AchievementNotices";
import { NotificationBadge } from "@/app/components/NotificationBadge";
import type { DashboardData } from "@/app/api/dashboard/route";
import type { Period } from "@/backend/lib/training/insights";
import { dateLabel } from "./Charts";
import { Plan } from "./Overview";
import ProfileView, { PracticeCard } from "./ProfileView";
import s from "./Profile.module.css";

type Recent = DashboardData["recent"][number];

function ReviewRow({ game }: { game: Recent }) {
  const result = game.outcome && { wins: "Win", draws: "Draw", losses: "Loss" }[game.outcome];
  return <Link className={s.reviewRow} href={"/games/" + game.id + "/review"} prefetch={false}>
    <span className={s.matchup}>
      <strong>{game.title || "Untitled game"}&nbsp;<span aria-hidden="true">↗</span></strong>
      <small>{dateLabel(game.day)} · Depth {game.depth}</small>
    </span>
    <span className={s.opening}>{game.opening || "—"}</span>
    <b data-result={result}>{result ?? (game.side === "study" ? "Study" : "—")}</b>
    <em>{game.accuracy == null ? "—" : game.accuracy.toFixed(1) + "%"}</em>
  </Link>;
}

export function RecentReviews({ reviews }: { reviews: Recent[] }) {
  const [count, setCount] = useState(5);
  return <section id="reviews" className={s.recent}>
    <h4><CalendarDays size={17} />Recent reviews</h4>
    {reviews.length === 0 && <p>Review a game to see it here.</p>}
    {reviews.slice(0, count).map(game => <ReviewRow key={game.id} game={game} />)}
    {reviews.length > count && <button className="mt-3 font-semibold text-purple" onClick={() => setCount(count + 10)}>
      Show more games · {reviews.length - count} remaining
    </button>}
  </section>;
}

export default function Profile({ data, days, reviews, unread, navigate, refresh, onSolved, empty }: {
  data: DashboardData;
  days: Period;
  reviews: Recent[];
  unread: number;
  navigate: (section: "Profile" | "Training" | "Weaknesses" | "Achievements", days?: Period) => void;
  refresh: () => void;
  onSolved: (exercise: DashboardData["training"][number]) => void;
  empty?: ReactNode;
}) {
  const report = data.windows[days];
  const weakness = report.tactics.find(tactic => tactic.missed);
  const focus = <>
    {weakness ? `${weakness.label} · You missed ${weakness.missed} of ${weakness.total} chances.`
      : report.skills[0]?.advice ?? "Review more games to identify recurring mistakes."}
    {report.games > 0 && <button className="block" onClick={() => navigate("Weaknesses")}>Explore weaknesses →</button>}
  </>;
  const trophy = <button className={s.awardsButton} aria-label={unread ? "View " + achievementLabel(unread) : "View achievements"}
    onClick={() => navigate("Achievements")}>
    <Trophy size={18} />
    <span className="lg:hidden"><NotificationBadge count={unread} label={achievementLabel(unread)} /></span>
  </button>;
  const practice = <Plan key={data.username + "/" + data.activity.at(-1)?.date} data={data} refresh={refresh} onSolved={onSolved}
    renderTasks={(tasks, open) => <PracticeCard done={tasks.filter(task => task.done).length} total={tasks.length}>
      {tasks.map(({ name, done, drill, href }) => {
        const label = <>
          <span aria-hidden="true">{done && <Check size={14} strokeWidth={3} />}</span>
          {name}
        </>;
        const description = name + (done ? ", completed" : ", pending");
        return drill
          ? <button key={drill.slot} data-done={done} aria-label={description} onClick={() => open(drill)}>{label}</button>
          : <Link key={name} href={href} data-done={done} aria-label={description}>{label}</Link>;
      })}
      <small>{data.due} puzzles due · {data.pending} in personal queue</small>
      <button className={s.trainingLink} onClick={() => navigate("Training")}>Open training →</button>
    </PracticeCard>}
  />;
  return <ProfileView
    player={{ preferences: data.preferences, username: data.username ?? "Player", role: data.role ?? "user", rating: data.rating, completedLevels: data.completedLevels }}
    report={report} activity={data.activity} changePeriod={value => navigate("Profile", value)} trophy={trophy}
    practice={practice} reviews={<RecentReviews reviews={reviews} />} focus={focus}
    empty={empty && <div className={s.empty}>{empty}</div>}
  />;
}
