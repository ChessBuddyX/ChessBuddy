import { useState, type ReactNode } from "react";
import Link from "next/link";
import axios from "axios";
import { CalendarDays, Check, ChevronDown, RefreshCw, Trophy } from "lucide-react";
import { refreshPractice } from "@/app/hooks/review/verifyPuzzles";
import { achievementLabel } from "@/app/components/AchievementNotices";
import { NotificationBadge } from "@/app/components/NotificationBadge";
import type { DashboardData } from "@/app/api/dashboard/route";
import type { Period } from "@/backend/lib/training/insights";
import { dateLabel } from "./Charts";
import { Plan } from "./Overview";
import ProfileView, { PracticeCard } from "./ProfileView";
import s from "./Profile.module.css";

type Recent = DashboardData["recent"][number];

function ReviewRow({ game, reload }: { game: Recent; reload: () => void }) {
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
  const result = game.outcome && { wins: "Win", draws: "Draw", losses: "Loss" }[game.outcome];
  return <details open={!game.side}>
    <summary>
      <strong>{game.opponent || game.title || "Untitled game"}</strong>
      <span>{game.opening || dateLabel(game.day)}</span>
      <b data-result={result}>{changed ? "Unsaved" : result ?? (game.side === "study" ? "Study" : "—")}</b>
      <em>{game.accuracy == null ? "—" : game.accuracy.toFixed(1) + "%"}</em>
      <ChevronDown size={16} />
    </summary>
    <div className={s.reviewControls}>
      <Link href={"/games/" + game.id + "/review"}>
        <strong>{game.title || "View game"} ↗</strong>
        <small className="block text-muted">{dateLabel(game.day)} · Depth {game.depth}</small>
      </Link>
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
      {(busy || message) && <span role="status" className={failed ? "text-rose-300" : "text-green"}>
        {busy ? "Checking saved positions…" : message}
      </span>}
    </div>
  </details>;
}

function RecentReviews({ reviews, reload }: { reviews: Recent[]; reload: () => void }) {
  const [count, setCount] = useState(5);
  return <section id="reviews" className={s.recent}>
    <h4><CalendarDays size={17} />Recent reviews</h4>
    {reviews.length === 0 && <p>Review a game to see it here.</p>}
    {reviews.some(game => !game.side) && <p>Choose your side to include your moves in personal stats and practice. Study only excludes a game from both.</p>}
    {reviews.slice(0, count).map(game => <ReviewRow key={game.id} game={game} reload={reload} />)}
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
      <button className={s.trainingLink} onClick={() => navigate("Training")}>Open training plan →</button>
    </PracticeCard>}
  />;
  return <ProfileView
    player={{ username: data.username ?? "Player", role: data.role ?? "user", rating: data.rating, completedLevels: data.completedLevels }}
    report={report} activity={data.activity} changePeriod={value => navigate("Profile", value)} trophy={trophy}
    practice={practice} reviews={<RecentReviews reviews={reviews} reload={refresh} />} focus={focus}
    empty={empty && <div className={s.empty}>{empty}</div>}
  />;
}
