import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, CalendarClock, ChevronDown } from "lucide-react";
import { focusNames, type Revision, type TrainingData } from "@/lib/learnTraining";
import { scheduledBoard } from "@/lib/learnRevisions";
import { DAYS } from "@/lib/repetition";
import { libraryId } from "@/lib/learnPuzzles";
import s from "./ReviewSchedule.module.css";

export function reviewDate(date: string) {
  return new Date(date).toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
}

export function reviewLabel(item: Revision) {
  return "Review " + (item.step + 1) + " of " + DAYS.length + (item.step % 2 && item.variation ? " · Variation" : "");
}

// Refresh an open overview when a deadline passes. A round in progress keeps
// the same assignments even if the player leaves the tab open overnight.
export function useReviewClock(data: TrainingData | undefined, playing: boolean) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (playing || !data?.revisions?.length) return;
    const next = data.revisions.find(item => Date.parse(item.dueAt) > now);
    if (!next) return;
    const refresh = () => setNow(Date.now());
    const delay = Math.min(2_000_000_000, Math.max(0, Date.parse(next.dueAt) - Date.now()));
    const timer = window.setTimeout(refresh, delay + 10);
    window.addEventListener("focus", refresh);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("focus", refresh);
    };
  }, [data, playing, now]);
  return now;
}

export function ReviewSchedule({ items, now, guest, suffix }: { items: Revision[]; now: number; guest: boolean; suffix: string }) {
  const due = items.filter(item => Date.parse(item.dueAt) <= now);
  const first = items[0];
  const description = due.length ? due.length + (due.length === 1 ? " review due" : " reviews due")
    : first ? "Next review · " + reviewDate(first.dueAt) : "Spaced reviews";
  return <details className={s.schedule}>
    <summary>
      <CalendarClock size={20}/>
      <strong>{description}</strong>
      <span>{items.length ? items.length + " scheduled" : "How it works"}</span>
      <ChevronDown size={16}/>
    </summary>
    <p>After a hint, a move reveal or a wrong move, revisit the idea on days 1, 3, 7 and 30. Reviews 2 and 4 use a related board when available. Solve unaided to advance. Needing help restarts the schedule.</p>
    {guest && <p>Guest reviews last for this session. Sign in to keep future reviews.</p>}
    {first && <ul aria-label="Scheduled reviews">
      {items.map(item => {
        const board = scheduledBoard(item);
        const ready = Date.parse(item.dueAt) <= now;
        return <li key={item.exerciseId}>
          <div><strong>{libraryId(item.exerciseId) ? "Library puzzle" : board?.title}</strong><small>{focusNames[item.focus]} · {reviewLabel(item)}</small></div>
          <div className={s.steps} aria-label={item.step + " reviews completed"}>
            {DAYS.map((day, i) => <span key={day} data-done={i < item.step} aria-current={i === item.step ? "step" : undefined}>{day}d</span>)}
          </div>
          {ready ? <Link href={"/learn?tab=personal-training&focus=" + item.focus + suffix}>
            Review {focusNames[item.focus].toLowerCase()} <ArrowRight size={14}/>
          </Link> : <time dateTime={item.dueAt}>{reviewDate(item.dueAt)}</time>}
        </li>;
      })}
    </ul>}
  </details>;
}
