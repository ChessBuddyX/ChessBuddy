import { useRef, useState } from "react";
import { useAccess } from "@/app/AccessSession";
import OriginMenu from "@/app/components/OriginMenu";
import { ChartNoAxesCombined, ChartPie, ChevronLeft, ChevronRight } from "lucide-react";
import { palette } from "@/app/components/review/classification";
import type { Insights } from "@/backend/lib/training/insights";
import type { MoveClassification } from "@/types/game-review";

export const panel = "min-w-0 rounded-xl bg-surface p-4 sm:p-5 xl:p-6";
const formatter = new Intl.DateTimeFormat("en", { day: "numeric", month: "short", timeZone: "UTC" });
export function dateLabel(day: string) {
  return formatter.format(new Date(day));
}

export function percentage(value: number, total: number) {
  return total ? Math.round(1000 * value / total) / 10 + "%" : "—";
}

const metrics = {
  accuracy: { label: "Accuracy", color: "var(--purple)", unit: "%" },
  tactics: { label: "Tactical success", color: "var(--green)", unit: "%" },
  errors: { label: "Mistakes & blunders", color: "var(--negative)", unit: "" },
  games: { label: "Games reviewed", color: "var(--gold)", unit: "" },
};
type Metric = keyof typeof metrics;
const metricOptions = Object.keys(metrics) as Metric[];

export function Trend({ report }: { report: Pick<Insights, "daily"> }) {
  const [choice, setMetric] = useState<Metric>("accuracy");
  const [selected, setSelected] = useState<number | null>(null);
  const [hover, setHover] = useState<number>();
  const [zoom, setZoom] = useState(false);
  const drag = useRef<{ x: number; y: number; start: number; horizontal: boolean } | null>(null);
  const { daily } = report;
  const limited = useAccess()?.limited || daily[0]?.games == null;
  const locked = (key: string) => limited && (key === "errors" || key === "games");
  const metric = locked(choice) ? "accuracy" : choice;
  const { color, unit } = metrics[metric];
  const values = daily.map(day => metric === "errors" && !day.games ? null : day[metric] ?? null);
  const measured = values.filter((v): v is number => v !== null);
  const last = values.findLastIndex(n => n !== null);
  const active = selected ?? (last < 0 ? daily.length - 1 : last);
  const start = zoom ? Math.max(0, Math.min(active-3, daily.length-7)) : 0;
  const visible = values.slice(start, zoom ? start+7 : daily.length);
  const index = hover ?? active;
  const day = daily[index];
  const floor = unit && measured.length ? Math.max(0, Math.floor((Math.min(...measured)-5)/10)*10) : 0;
  const ceiling = unit ? Math.min(100, Math.ceil((Math.max(35,...measured)+5)/10)*10) : Math.ceil(Math.max(4,...measured)/4)*4;
  const x = (i:number) => (i + .5)*100/visible.length;
  const y = (v:number) => (ceiling-v)*100/(ceiling-floor);
  const label = (i:number) => values[i] === null ? daily[i].accuracy != null ? "No chances" : "No reviews" : values[i]+unit;
  function pick(e: React.MouseEvent<HTMLDivElement>, origin = start) {
    const rect = e.currentTarget.getBoundingClientRect();
    return origin + Math.max(0,Math.min(visible.length-1,Math.floor((e.clientX-rect.left)*visible.length/rect.width)));
  }
  function select(i:number) {
    setHover(undefined);
    setSelected(Math.max(0, Math.min(i,daily.length-1)));
  }
  const sum = measured.reduce((a,b) => a+b,0);
  return <section className={panel+" flex flex-col"}>
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h2 className="flex items-center gap-2 font-semibold"><ChartNoAxesCombined size={18} className="text-purple"/>Daily trends</h2>
      <OriginMenu<Metric> label="Graph metric" value={metric} options={metricOptions}
        className="dashboard-metric relative min-w-0 w-52 max-w-full max-lg:w-full"
        format={key => metrics[key].label} isLocked={locked}
        onSelect={key => { setMetric(key); setSelected(null); setHover(undefined); }} />
    </div>
    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-sm">
      <span>{!measured.length ? "No measured chances" : unit ? "Daily average · "+(sum/measured.length).toFixed(1)+"% · "+measured.length+" days" : "Total · "+sum}</span>
      <button className="font-medium text-purple" aria-pressed={zoom} onClick={() => setZoom(!zoom)}>{zoom ? "Full period" : "Zoom to 7 days"}</button>
    </div>
    <div role="slider" aria-label={metrics[metric].label+" by day"} aria-valuemin={1} aria-valuemax={daily.length}
      aria-valuenow={active+1} aria-valuetext={dateLabel(daily[active].date)+" "+label(active)} tabIndex={0}
      onKeyDown={e => {
        const keys:Record<string,number> = {ArrowLeft:active-1,ArrowRight:active+1,ArrowUp:active+1,ArrowDown:active-1,Home:0,End:daily.length-1};
        if(Object.hasOwn(keys,e.key)){ e.preventDefault(); select(keys[e.key]); }
      }}
      onPointerDown={e => {
        if (e.pointerType !== "mouse" && e.isPrimary) {
          drag.current = { x: e.clientX, y: e.clientY, start, horizontal: false };
          e.currentTarget.setPointerCapture(e.pointerId);
        }
      }}
      onPointerMove={e => {
        if (e.pointerType === "mouse") return setHover(pick(e));
        const gesture = drag.current;
        if (!gesture || !e.isPrimary) return;
        const dx = Math.abs(e.clientX - gesture.x);
        if (!gesture.horizontal && dx > 5 && dx > Math.abs(e.clientY - gesture.y)) gesture.horizontal = true;
        if (gesture.horizontal) setHover(pick(e, gesture.start));
      }}
      onPointerUp={e => {
        if (e.isPrimary && drag.current?.horizontal) select(pick(e, drag.current.start));
        drag.current = null;
      }}
      onPointerCancel={() => { drag.current = null; setHover(undefined); }}
      onMouseLeave={() => setHover(undefined)}
      onClick={e => select(pick(e))}
      className="trend-plot @container relative mt-6 touch-pan-y touch-pinch-zoom select-none mr-3 mb-12 ml-12 min-h-44 flex-1 cursor-crosshair">
      {hover != null && <span className="pointer-events-none absolute -top-6 left-1/2 z-10 -translate-x-1/2 whitespace-nowrap rounded-md bg-background px-2 text-sm font-semibold">{dateLabel(day.date)} / {label(index)}</span>}
      {[0,1,2,3,4].map(n => <div key={n} className="pointer-events-none absolute inset-x-0 border-t border-dashed border-border" style={{top:n*25+"%"}}>
        <span className="absolute right-full mr-2 -translate-y-1/2 whitespace-nowrap text-xs text-muted">{ceiling-n*(ceiling-floor)/4}{unit}</span>
      </div>)}
      {unit && <svg aria-hidden className="pointer-events-none absolute size-full overflow-visible" viewBox="0 0 100 100" preserveAspectRatio="none">
        {visible.map((v,i) => {
          const prev = visible[i-1];
          return v != null && prev != null && <line key={i} x1={x(i-1)} x2={x(i)} y1={y(prev)} y2={y(v)} stroke={color} strokeWidth="2" vectorEffect="non-scaling-stroke"/>;
        })}
      </svg>}
      {visible.map((v,i) => {
        const current = start+i === index;
        return <div key={i} className="pointer-events-none absolute inset-y-0" style={{left:x(i)+"%",width:0}}>
          {current && <span className="absolute inset-y-0 left-1/2 border-l border-dashed border-gold"/>}
          {v === null ? <span className="absolute bottom-0 left-1/2 h-px w-1 max-w-3 -translate-x-1/2 bg-muted"/> :
            <span className={"absolute left-1/2 -translate-x-1/2 " + (unit ? " -translate-y-1/2 rounded-full "+(current ? "size-3 ring-2 ring-surface" : visible.length>30 ? "size-1" : "size-2") : "bottom-0 w-3/5 max-w-8 rounded-t")}
              style={{background:current ? "var(--gold)" : color,...(unit ? {top:y(v)+"%"} : {height:100-y(v)+"%",width:60/visible.length+"cqw"})}}/>}
        </div>;
      })}
      <div className="pointer-events-none absolute inset-x-0 top-full mt-3 flex justify-between text-xs text-muted">
        {[0,Math.floor(visible.length/2),visible.length-1].map(i => <span key={i}>{dateLabel(daily[start+i].date)}</span>)}
      </div>
    </div>
    <div className="flex items-center justify-between gap-1">
      <button aria-label="Previous day" className="grid size-10 place-items-center disabled:opacity-40" disabled={!active} onClick={() => select(active-1)}><ChevronLeft/></button>
      <OriginMenu label="Inspect day" value={active} options={daily.map((_, i) => i)}
        className="dashboard-day relative min-w-0 flex-1" maxHeight={186}
        format={i => `${dateLabel(daily[i].date)} · ${label(i)}`} onSelect={select} />
      <button aria-label="Next day" className="grid size-10 place-items-center disabled:opacity-40" disabled={active===daily.length-1} onClick={() => select(active+1)}><ChevronRight/></button>
    </div>
    <p aria-live="polite" className="mt-2 min-h-12 text-center text-sm text-muted">
      {dateLabel(day.date)} · <b style={{color}}>{label(index)}</b>
      {!limited && <> · {day.games} {day.games === 1 ? "game" : "games"} · {day.errors} {day.errors === 1 ? "error" : "errors"}</>}
      {day.opportunities > 0 && " · "+day.missed+"/"+day.opportunities+" missed"}
    </p>
  </section>;
}

export function MoveQuality({ report }: { report: Insights }) {
  const [selected, setActive] = useState<MoveClassification | null>(null);
  const [hover, setHover] = useState<MoveClassification | null>(null);
  const active = hover ?? (selected && report.counts[selected] ? selected : null);
  const keys = (Object.keys(palette) as MoveClassification[]).filter(key => report.counts[key]);
  let sum = 0;
  const stops = keys.flatMap((key) => {
    const count = report.counts[key];
    if (!count) return [];
    const start = sum;
    sum += count;
    return [`${!active || active === key ? palette[key] : "var(--border)"} ${start * 100 / report.moves}% ${sum * 100 / report.moves}%`];
  });
  return (
    <section className={panel + " @container flex flex-col"}>
      <div className="flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-sm font-semibold"><ChartPie size={16} className="text-purple" />Move quality</h2>
        <span className="text-xs text-muted">{report.moves} moves</span>
      </div>
      <div className="mt-6 flex flex-1 flex-col items-center justify-center gap-5 @min-[400px]:flex-row">
        <div className="grid aspect-square w-40 @min-[400px]:w-[38%] max-w-44 shrink-0 place-items-center rounded-full"
          style={{ background: stops.length ? "conic-gradient(" + stops.join(",") + ")" : "var(--surface-elevated)" }}>
          <div className="flex size-[80%] flex-col items-center justify-center rounded-full bg-surface">
            <strong className="text-base tracking-tight @min-[340px]:text-lg">{active ? percentage(report.counts[active], report.moves) : report.moves}</strong>
            <span className="text-xs text-muted capitalize">{active ?? "Moves"}</span>
          </div>
        </div>
        <div className="w-full flex-1" onMouseLeave={() => setHover(null)}>
          {keys.map((key) => (
            <button key={key} type="button" aria-pressed={key === selected}
              onPointerEnter={e => { if (e.pointerType === "mouse") setHover(key); }}
              onClick={() => { setHover(null); setActive(selected === key ? null : key); }}
              className="flex min-h-9 w-full cursor-pointer items-center gap-1.5 rounded-md px-1 text-xs text-muted capitalize aria-pressed:bg-purple/15 aria-pressed:text-foreground">
              <span className="size-2 rounded-full" style={{ backgroundColor: palette[key] }} />{key}
              <b className="ml-auto text-foreground">{report.counts[key]}</b>
              <span className="w-14 text-right text-xs">{percentage(report.counts[key], report.moves)}</span>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
