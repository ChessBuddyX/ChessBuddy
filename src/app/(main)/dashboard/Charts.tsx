import { useId, useState } from "react";
import { ChartNoAxesCombined, ChartPie, ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import type { Insights } from "@/backend/lib/training/insights";
import type { MoveClassification } from "@/types/game-review";

export const panel = "min-w-0 rounded-2xl border border-border bg-surface p-5 max-[360px]:px-4 sm:p-6 xl:p-7";
const formatter = new Intl.DateTimeFormat("en", { day: "numeric", month: "short", timeZone: "UTC" });
export function dateLabel(day: string) {
  return formatter.format(new Date(day));
}

export function percentage(value: number, total: number) {
  return total ? Math.round(1000 * value / total) / 10 + "%" : "—";
}

const metrics = {
  accuracy: { label: "Accuracy", color: "#b99bff", unit: "%" },
  tactics: { label: "Tactical success", color: "#60d9bf", unit: "%" },
  errors: { label: "Mistakes & blunders", color: "#ff9488", unit: "" },
  games: { label: "Games reviewed", color: "#facc15", unit: "" },
};
type Metric = keyof typeof metrics;

export function Trend({ report }: { report: Insights }) {
  const [metric, setMetric] = useState<Metric>("accuracy");
  const [selected, setSelected] = useState<number | null>(null);
  const id = useId();
  const { daily } = report;
  const { color, unit } = metrics[metric];
  const values = daily.map((day) => day.games || metric === "games" ? day[metric] : null);
  const last = daily.findLastIndex((day) => day.games > 0 && day[metric] !== null);
  const active = selected !== null && selected < daily.length ? selected : (last < 0 ? daily.length - 1 : last);
  const day = daily[active];
  const ceiling = unit ? 100 : Math.max(4, Math.ceil(Math.max(...values.map((n) => n ?? 0)) / 4) * 4);
  const x = (i: number) => (i + 0.5) * 100 / daily.length;
  const y = (n: number) => 100 - n / ceiling * 100;
  const label = (i: number) => values[i] === null ? daily[i].games ? "No chances" : "No reviews" : values[i] + unit;
  const intervals: number[][] = [];
  values.forEach((v, i) => {
    if (v === null) return;
    if (i === 0 || values[i - 1] === null) intervals.push([]);
    intervals.at(-1)!.push(i);
  });

  return (
    <section className={panel + " flex flex-col"}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-sm font-semibold"><ChartNoAxesCombined size={16} className="text-purple" />Performance</h2>
        <label className="relative">
          <select aria-label="Graph metric" value={metric}
            className="cursor-pointer appearance-none rounded-lg border border-border bg-surface-elevated py-1.5 pr-7 pl-2.5 text-xs font-medium"
            style={{ width: metric === "accuracy" ? "7rem" : "10.5rem" }}
            onChange={(e) => { setMetric(e.target.value as Metric); setSelected(null); }}>
            {Object.entries(metrics).map(([key, item]) => <option key={key} value={key}>{item.label}</option>)}
          </select>
          <ChevronDown size={13} className="pointer-events-none absolute top-1/2 right-2 -translate-y-1/2 text-muted" />
        </label>
      </div>
      <div role="group" aria-label={metrics[metric].label + " over " + report.days + " days"}
        className="relative mt-8 mr-3 mb-12 ml-9 min-h-40 flex-1 sm:min-h-48">
        {[0, 1, 2, 3, 4].map((tick) => (
          <div key={tick} className="absolute inset-x-0 border-t border-dashed border-white/10" style={{ bottom: tick * 25 + "%" }}>
            <span className="absolute right-full mr-2 -translate-y-1/2 text-[10px] text-muted">{tick * ceiling / 4}{unit}</span>
          </div>
        ))}
        {unit && <svg aria-hidden="true" className="absolute size-full overflow-visible" viewBox="0 0 100 100" preserveAspectRatio="none">
          <defs>
            <linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
              <stop stopColor={color} stopOpacity=".32" /><stop offset="1" stopColor={color} stopOpacity=".01" />
            </linearGradient>
          </defs>
          {intervals.map((run) => {
            // Do not connect days with no data. A lone review gets its own column.
            if (run.length === 1) {
              const i = run[0];
              return <rect key={i} x={x(i) - 25 / daily.length} width={50 / daily.length}
                y={y(values[i]!)} height={100 - y(values[i]!)} fill={`url(#${id})`} />;
            }
            const path = "M" + run.map((i) => x(i) + "," + y(values[i]!)).join(" L");
            return <g key={run[0]}>
              <path d={path + " V100 H" + x(run[0]) + " Z"} fill={`url(#${id})`} />
              <path d={path} vectorEffect="non-scaling-stroke" fill="none" stroke={color} strokeLinejoin="round" strokeWidth="2.4" />
            </g>;
          })}
        </svg>}
        <div className="absolute inset-0 flex">
          {daily.map((entry, i) => {
            const value = values[i];
            const current = active === i;
            const showTick = [0, 1, 2, 3, 4].some(n => i === Math.round(n * (daily.length - 1) / 4));
            return (
              <button key={entry.date} type="button" aria-pressed={current}
                aria-label={dateLabel(entry.date) + ", " + label(i) + ", " + entry.games + " games"}
                className="relative min-w-0 flex-1 cursor-pointer rounded-sm hover:bg-white/5 focus-visible:outline-gold"
                onFocus={() => setSelected(i)} onMouseEnter={() => setSelected(i)} onClick={() => setSelected(i)}>
                {current && <span className="absolute inset-y-0 left-1/2 border-l border-dashed border-gold/60" />}
                {value === null ? <span className="absolute bottom-0 left-1/2 h-0.5 w-1/2 max-w-3 -translate-x-1/2 bg-white/25" />
                  : unit ? <span className={`absolute left-1/2 -translate-x-1/2 translate-y-1/2 rounded-full border-surface ${current ? "size-3 border-2 ring-2 ring-gold/30" : report.days === 90 ? "size-1" : "size-2 border-2"}`}
                    style={{ bottom: value + "%", backgroundColor: current ? "var(--gold)" : color }} />
                  : <span className="absolute bottom-0 left-1/2 w-3/5 max-w-8 -translate-x-1/2 rounded-t-sm"
                    style={{ backgroundColor: current ? "var(--gold)" : color, height: "max(2px," + value / ceiling * 100 + "%)" }} />}
                {showTick && <span className={"absolute top-full mt-3 text-[10px] whitespace-nowrap text-muted " +
                  (i === 0 ? "left-0" : i === daily.length - 1 ? "right-0" : "left-1/2 -translate-x-1/2")}>
                  {dateLabel(entry.date)}
                </span>}
              </button>
            );
          })}
        </div>
      </div>
      <div className="flex items-center gap-1 rounded-xl bg-background/60 px-1 py-2 sm:px-2 text-xs text-muted">
        <button type="button" aria-label="Previous day" disabled={!active} onClick={() => setSelected(active - 1)}
          className="grid size-8 shrink-0 cursor-pointer place-items-center rounded-md hover:bg-white/5 disabled:cursor-default disabled:opacity-30"><ChevronLeft size={15} /></button>
        <div aria-live="polite" className="flex flex-1 flex-wrap justify-center gap-x-4 gap-y-2">
          <span className="font-semibold text-foreground">{dateLabel(day.date)}</span>
          <b style={{ color }}>{label(active)}</b>
          {metric !== "games" && day.games > 0 && <span>{day.games} {day.games === 1 ? "game" : "games"}</span>}
          {day.games > 0 && metric !== "errors" && <span>{day.errors} {day.errors === 1 ? "error" : "errors"}</span>}
          {day.opportunities > 0 && <span>{day.missed}/{day.opportunities} missed</span>}
        </div>
        <button type="button" aria-label="Next day" disabled={active === daily.length - 1} onClick={() => setSelected(active + 1)}
          className="grid size-8 shrink-0 cursor-pointer place-items-center rounded-md hover:bg-white/5 disabled:cursor-default disabled:opacity-30"><ChevronRight size={15} /></button>
      </div>
    </section>
  );
}

const palette: Record<MoveClassification, string> = {
  brilliant: "#51e3d5", great: "#6eacff", best: "#a3e6a4", good: "#93b65b",
  book: "#b99bff", inaccuracy: "#facc15", mistake: "#ff995c", blunder: "#ff6b82",
};

export function MoveQuality({ report }: { report: Insights }) {
  const [active, setActive] = useState<MoveClassification | null>(null);
  const keys = Object.keys(palette) as MoveClassification[];
  let sum = 0;
  const stops = keys.flatMap((key) => {
    const count = report.counts[key];
    if (!count) return [];
    const start = sum;
    sum += count;
    return [`${!active || active === key ? palette[key] : "#352b45"} ${start * 100 / report.moves}% ${sum * 100 / report.moves}%`];
  });
  return (
    <section className={panel + " @container flex flex-col"}>
      <div className="flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-sm font-semibold"><ChartPie size={16} className="text-purple" />Move quality</h2>
        <span className="text-xs text-muted">{report.moves} moves</span>
      </div>
      <div className="mt-6 flex flex-1 items-center justify-between gap-4 @min-[340px]:gap-6">
        <div className="grid aspect-square w-[41%] max-w-44 shrink-0 place-items-center rounded-full"
          style={{ background: stops.length ? "conic-gradient(" + stops.join(",") + ")" : "var(--surface-elevated)" }}>
          <div className="flex size-[80%] flex-col items-center justify-center rounded-full bg-surface">
            <strong className="text-base tracking-tight @min-[340px]:text-lg">{active ? percentage(report.counts[active], report.moves) : report.moves}</strong>
            <span className="text-[11px] text-muted capitalize">{active ?? "Moves"}</span>
          </div>
        </div>
        <div className="flex-1" onMouseLeave={() => setActive(null)}>
          {keys.map((key) => (
            <button key={key} type="button" aria-pressed={key === active}
              onMouseEnter={() => setActive(key)} onFocus={() => setActive(key)} onBlur={() => setActive(null)}
              onClick={() => setActive(key)}
              className="flex min-h-9 w-full cursor-pointer items-center gap-1.5 rounded-md px-1 text-xs text-muted capitalize aria-pressed:bg-white/5 aria-pressed:text-foreground">
              <span className="size-2 rounded-full" style={{ backgroundColor: palette[key] }} />{key}
              <b className="ml-auto text-foreground">{report.counts[key]}</b>
              <span className="hidden w-11 text-right text-[11px] @min-[335px]:block">{percentage(report.counts[key], report.moves)}</span>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
