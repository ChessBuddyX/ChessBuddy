import { useState, type ReactNode } from "react";
import { TRIAL_LOCK_LABEL } from "@/types/access";
import { useAccess } from "@/app/AccessSession";
import { LockKeyhole, CalendarDays, Flame, Lightbulb, Radar, TrendingUp } from "lucide-react";
import { dateLabel } from "./Charts";
import { activityStats, volume, type ActivityDay, type ProfileReport } from "./profileData";
import s from "./Profile.module.css";

function point(index: number, radius: number) {
  const angle = index * Math.PI / 3;
  return {
    x: Math.round(152 + radius * Math.sin(angle)),
    y: Math.round(120 - radius * Math.cos(angle)),
  };
}

export function SkillRadar({ report: { indicators, prior, days } }: { report: ProfileReport }) {
  const access = useAccess();
  if (access?.limited || !indicators.radar.length || !prior.radar.length) {
    return <section className={s.panel} aria-label="Skill radar">
      <h4><Radar size={18} />Skill radar</h4>
      <div className="grid flex-1 place-content-center justify-items-center gap-3 py-12 text-sm text-muted">
        <LockKeyhole size={28} />{TRIAL_LOCK_LABEL} on the Activity Map
      </div>
    </section>;
  }
  const radar = indicators.radar.map((item, i) => ({ ...item, previous: prior.radar[i].score }));
  const shape = (scores: number[]) => scores.map((score, index) => {
    const { x, y } = point(index, score * .91);
    return `${x},${y}`;
  }).join(" ");
  return <section className={s.panel} aria-label="Skill radar">
    <div className={s.row}>
      <h4><Radar size={18} />Skill radar</h4>
      <span>Last {days} days</span>
    </div>
    <div className={s.radar}>
      <svg viewBox="0 0 304 240" aria-hidden="true">
        {[100, 75, 50, 25].map(n => <polygon key={n} points={shape(radar.map(() => n))}
          stroke="var(--rule)" fill="var(--purple)" fillOpacity=".035" />)}
        {radar.map(({ label }, i) => {
          const edge = point(i, 91);
          const text = point(i, 111);
          return <g key={label}>
            <line x1="152" y1="120" x2={edge.x} y2={edge.y} stroke="var(--rule)" />
            <text {...text} textAnchor="middle" dy=".35em" fill="var(--sub)" fontSize="12">{label}</text>
          </g>;
        })}
        {(["previous", "score"] as const).map(key => {
          const current = key === "score";
          const scores = radar.map(skill => skill[key]);
          const color = current ? "var(--purple)" : "var(--sub)";
          return <g key={key}>
            {scores.every(value => value !== null) && <polygon points={shape(scores)}
              fill={current ? color : "none"} fillOpacity=".22" stroke={color} strokeWidth={current ? 2.5 : 1.5}
              strokeDasharray={current ? undefined : "4 4"} strokeLinejoin="round" />}
            {scores.map((score, i) => {
              if (score === null) return null;
              const { x, y } = point(i, score * .91);
              return <circle key={i} cx={x} cy={y} r="4" fill={current ? color : "var(--base)"}
                stroke={current ? "var(--base)" : color} strokeWidth="2" />;
            })}
          </g>;
        })}
      </svg>
      <table aria-label="Skill scores out of 100">
        <thead><tr><th>Skill</th><th>Now</th><th>Prior</th></tr></thead>
        <tbody>{radar.map(({ label, score, previous }) => <tr key={label}>
          <th scope="row">{label}</th><td>{score ?? "—"}</td><td>{previous ?? "—"}</td>
        </tr>)}</tbody>
      </table>
    </div>
  </section>;
}

export function ImprovementReport({ report, focus }: { report: ProfileReport; focus: ReactNode }) {
  const metrics = [
    { name: "Accuracy", key: "accuracy" },
    { name: "Tactical success", key: "tactics" },
    { name: "Blunders / 100 moves", key: "blunderRate" },
  ] as const;
  return <section className={s.panel} aria-label="Improvement report">
    <h4><TrendingUp size={18} />Improvement report</h4>
    <p className={s.subtitle}>{report.prior.games
      ? `${report.games} ${report.games === 1 ? "game" : "games"} compared with ${report.prior.games} in the previous ${report.days} days`
      : `No games to compare in the previous ${report.days} days.`}</p>
    <table className={s.improvement}>
      <thead><tr><th>Metric</th><th>Prior</th><th>Now</th><th>Change</th></tr></thead>
      <tbody>{metrics.map(({ name, key }) => {
        const rate = key === "blunderRate";
        const unit = rate ? "" : "%";
        const now = report.indicators[key];
        const prior = report.prior[key];
        const change = now === null || prior === null ? null : Math.round((now - prior) * 10) / 10;
        const format = (value: number | null) => value === null ? "—" : value.toFixed(1) + unit;
        return <tr key={key}>
          <th scope="row">{name}</th><td>{format(prior)}</td><td>{format(now)}</td>
          <td>{change === null ? "—" : <span data-better={change === 0 ? undefined : rate ? change < 0 : change > 0}>
            {change > 0 ? "+" : ""}{change.toFixed(1)}{!rate && " pts"}
          </span>}</td>
        </tr>;
      })}</tbody>
    </table>
    <div className={s.focus}>
      <strong><Lightbulb size={16} />Recommended focus</strong>
      <p>{focus}</p>
    </div>
  </section>;
}

const monthName = new Intl.DateTimeFormat("en", { month: "long", timeZone: "UTC" });
const weekdays = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];

export function ActivityHeatmap({ days }: { days: ActivityDay[] }) {
  const [selected, select] = useState(days.length - 1);
  const [hover, preview] = useState<number>();
  const { active, best } = activityStats(days);
  const day = days[hover ?? selected];
  const months = new Map<string, number[]>();
  // Keep shorter periods together even when they cross a month boundary.
  const range = days.length <= 30 && days[0].date.slice(0, 7) !== days.at(-1)!.date.slice(0, 7)
    ? dateLabel(days[0].date) + " – " + dateLabel(days.at(-1)!.date) : undefined;
  days.forEach(({ date }, index) => {
    const month = range ?? monthName.format(new Date(date));
    if (!months.has(month)) months.set(month, []);
    months.get(month)!.push(index);
  });

  return <section className={s.panel} aria-label="Activity heatmap">
    <div className={s.row}>
      <h4><CalendarDays size={17} />Activity heatmap</h4>
      <div className={s.legend}>
        Less {[0, 1, 2, 3, 4, 5].map(n => <i key={n} data-heat={n} />)} More
      </div>
    </div>
    <div className={s.activity} data-months={months.size}>
      {Array.from(months, ([month, indices]) => (
        <div key={month} className={s.month} role="group" aria-label={month}>
          <strong>{month}</strong>
          {weekdays.map(name => <span key={name} aria-hidden="true">{name}</span>)}
          {indices.map(i => {
            const { date } = days[i];
            const value = volume(days[i]);
            const weekday = (new Date(date).getUTCDay() + 6) % 7;
            return <button key={date} data-heat={Math.min(value, 5)} data-day={i}
              style={{ gridColumn: weekday + 1 }}
              aria-label={`${dateLabel(date)}, ${value} ${value === 1 ? "activity" : "activities"}`}
              aria-pressed={selected === i} tabIndex={selected === i ? 0 : -1}
              onPointerEnter={e => { if (e.pointerType === "mouse") preview(i); }}
              onPointerLeave={() => preview(undefined)}
              onClick={() => { preview(undefined); select(i); }}
              onKeyDown={e => {
                const targets: Record<string, number> = {
                  ArrowLeft: i - 1, ArrowRight: i + 1, ArrowUp: i - 7, ArrowDown: i + 7,
                  Home: 0, End: days.length - 1,
                };
                if (!Object.hasOwn(targets, e.key)) return;
                e.preventDefault();
                const next = Math.min(days.length - 1, Math.max(0, targets[e.key]));
                preview(undefined);
                select(next);
                e.currentTarget.closest("section")?.querySelector<HTMLButtonElement>(`[data-day="${next}"]`)?.focus();
              }} />;
          })}
        </div>
      ))}
      <div className={s.stats}>
        <dl>
          <div><dt>Active days</dt><dd>{active}<small> / {days.length}</small></dd></div>
          <div><dt>Best streak</dt><dd><Flame size={19} />{best}<small>{best === 1 ? "day" : "days"}</small></dd></div>
        </dl>
        <div className={s.day} aria-live="polite">
          <strong>{dateLabel(day.date)}</strong>
          {(day.games > 0 || !day.studyReviews) && <span>{day.games} {day.games === 1 ? "game" : "games"} reviewed</span>}
          {day.studyReviews > 0 && <span>{day.studyReviews} study {day.studyReviews === 1 ? "review" : "reviews"}</span>}
          <span>{day.practice + day.personal} {day.practice + day.personal === 1 ? "house" : "houses"} solved</span>
          {day.daily && <span>Daily puzzle solved</span>}
          {day.recalls > 0 && <span>{day.recalls} revisited</span>}
        </div>
      </div>
    </div>
  </section>;
}
