import Link from "next/link";
import { ArrowUpRight, BookOpen, ChevronDown, ChevronRight, Layers, Lightbulb, Puzzle, ScanSearch, Swords } from "lucide-react";
import type { DashboardData } from "@/app/api/dashboard/route";
import type { Insights } from "@/backend/lib/training/insights";
import { MoveQuality, panel, Trend } from "./Charts";
import { Tactics } from "./Tactics";

const heading = "flex items-center gap-2 text-sm font-semibold";
const muted = "text-xs leading-relaxed text-muted";

function Focus({ report }: { report: Insights }) {
  const tactic = report.tactics.find((item) => item.missed);
  const phases = report.phases.filter((phase) => phase.moves).sort((a, b) => a.accuracy! - b.accuracy!);
  const weakest = phases[0];
  const strongest = phases.at(-1);
  const skill = report.skills[0];
  const priority = tactic ?? skill;
  return (
    <section className="min-w-0 rounded-2xl border border-gold/20 bg-linear-to-br from-gold/10 via-surface to-surface p-4 sm:p-5">
      <h2 className="flex items-center gap-2 text-[11px] font-semibold tracking-widest text-gold uppercase"><Lightbulb size={15} />Next focus</h2>
      {priority && <div className="mt-3">
        <h3 className="font-semibold">{priority.label} <span className="text-xs font-medium text-gold-soft">
          · {tactic ? tactic.missed + " missed" : skill.score + "/100"}
        </span></h3>
        <p className={muted + " mt-1"}>{priority.advice}</p>
        {tactic && <button type="button" className="mt-2 inline-flex cursor-pointer items-center gap-1 text-xs font-semibold text-gold hover:underline"
          onClick={() => {
            const section = document.getElementById("tactics-" + tactic.type);
            if (section instanceof HTMLDetailsElement) {
              section.open = true;
              section.querySelector<HTMLButtonElement>('[data-filter="All"]')?.click();
              section.querySelector("summary")?.focus({ preventScroll: true });
              section.scrollIntoView({ block: "start" });
            }
          }}>Review all {tactic.total} {tactic.total === 1 ? "chance" : "chances"} <ChevronRight size={13} /></button>}
      </div>}
      {weakest && <div className="mt-3 border-t border-border pt-3">
        <p className="text-xs font-semibold capitalize">{weakest.name} · {weakest.accuracy}% accuracy</p>
        <p className={muted + " mt-1"}>{weakest.advice}</p>
      </div>}
      {strongest && strongest.accuracy !== weakest.accuracy && (
        <div className="mt-3 flex items-center justify-between gap-2 rounded-xl bg-green/5 px-3 py-2">
          <div>
            <p className="text-[11px] text-green">Strongest phase</p>
            <p className="text-xs font-medium"><span className="capitalize">{strongest.name}</span> · {strongest.moves} moves</p>
          </div>
          <strong className="text-base text-green">{strongest.accuracy}%</strong>
        </div>
      )}
      {report.games < 3 && <p className="mt-2 text-[11px] text-gold-soft">Early results from {report.games} {report.games === 1 ? "game" : "games"}.</p>}
    </section>
  );
}

export function Practice({ report, data }: { report: Insights; data: DashboardData }) {
  return (
    <section className="flex flex-wrap items-center justify-between gap-x-5 gap-y-3 rounded-2xl border border-purple/25 bg-linear-to-r from-purple/15 to-surface px-4 py-3 sm:px-5">
      <div>
        <h2 className={heading}><Puzzle size={16} className="text-purple" />Practice from your games</h2>
        <p className="mt-1 text-xs text-muted">{data.pending ?
          `${data.pending} queued · Next personal puzzle at house ${data.nextHouse}` :
          "Personal puzzles appear in matching rating levels, with three regular houses between them."}</p>
      </div>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
        {[
          ["Rating", data.rating], ["Solved", report.personalSolved],
          ["First try, no hints", report.firstTry + " / " + report.personalSolved],
        ].map(([label, value]) => <div key={label}>
          <p className="text-[11px] text-muted">{label}</p>
          <strong className="text-sm">{value}</strong>
        </div>)}
        <Link href="/puzzles?tab=practice" className="flex items-center gap-1 rounded-lg bg-gold px-3 py-2 text-xs font-bold text-black hover:bg-gold-soft">
          Practice <ChevronRight size={14} />
        </Link>
      </div>
    </section>
  );
}

function Bar({ score }: { score: number | null }) {
  return <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
    <div className="h-full rounded-full bg-linear-to-r from-violet-500 to-purple" style={{ width: (score ?? 0) + "%" }} />
  </div>;
}

function Phases({ report }: { report: Insights }) {
  return (
    <section className={panel}>
      <h2 className={heading}><Layers className="text-purple" size={16} />Game phases</h2>
      <p className={muted + " mt-1"}>Accuracy weighted by moves. Open a phase to see its lowest-scoring game.</p>
      {report.phases.map((phase) => (
        <div key={phase.name} className="mt-4">
          <div className="mb-1.5 flex items-center gap-2 text-xs">
            {phase.moves ? <Link href={"/games/" + phase.gameId + "/review"} className="flex items-center gap-1 font-semibold capitalize hover:text-purple">
              {phase.name}<ArrowUpRight size={12} />
            </Link> : <span className="capitalize">{phase.name}</span>}
            <span className="ml-auto text-muted">{phase.moves ? phase.moves + " moves · " + phase.errors + " errors" : "No moves"}</span>
            <b className="min-w-12 text-right">{phase.accuracy === null ? "—" : phase.accuracy + "%"}</b>
          </div>
          <Bar score={phase.accuracy} />
        </div>
      ))}
      <h3 className="mt-5 flex items-center gap-2 border-t border-border pt-4 text-xs font-semibold"><Swords size={14} className="text-purple" />Performance by color</h3>
      <div className="mt-3 grid grid-cols-2 gap-2">
        {report.bySide.map((s) => <div key={s.side} className="rounded-xl bg-background/60 p-3">
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <span className={`size-2.5 rounded-full border border-cream/70 ${s.side === "white" ? "bg-cream" : "bg-black"}`} />
            <span className="capitalize">{s.side}</span>
            <b className="ml-auto">{s.accuracy === null ? "—" : s.accuracy + "%"}</b>
          </div>
          <p className="mt-1.5 text-[11px] text-muted">{s.games} {s.games === 1 ? "game" : "games"} · {s.errors} errors</p>
          {s.wins + s.draws + s.losses > 0 && <p className="mt-1 text-[11px] font-medium">
            <span className="text-green">{s.wins} W</span> · {s.draws} D · <span className="text-rose-300">{s.losses} L</span>
          </p>}
        </div>)}
      </div>
    </section>
  );
}

function Skills({ report }: { report: Insights }) {
  return (
    <section className={panel}>
      <h2 className={heading}><ScanSearch size={16} className="text-purple" />Positional skills</h2>
      <p className={muted + " mt-1"}>{report.skills.length
        ? "Average scores out of 100. Expand a skill for the scores behind it and a practice tip."
        : "No positional scores available for this period."}</p>
      {report.skills.map((skill) => (
        <details key={skill.label} className="group border-b border-border last:border-none">
          <summary className="flex cursor-pointer list-none items-center gap-3 py-3.5 text-xs [&::-webkit-details-marker]:hidden">
            <div className="min-w-0 flex-1">
              <div className="mb-2 flex items-center gap-2">
                <b className="font-semibold">{skill.label}</b>
                <span className="ml-auto text-muted">{skill.games} {skill.games === 1 ? "game" : "games"}</span>
                <b className="min-w-8 text-right">{skill.score}</b>
              </div>
              <Bar score={skill.score} />
            </div>
            <ChevronDown size={14} className="text-muted group-open:rotate-180" />
          </summary>
          {skill.details.length > 0 && <dl className="mb-2 grid grid-cols-1 gap-2 text-xs sm:grid-cols-2">
            {skill.details.map((item) => <div key={item.name} className="flex justify-between gap-1 rounded-lg bg-background/70 p-2">
              <dt className="text-muted">{item.name}</dt><dd className="font-semibold">{item.score}</dd>
            </div>)}
          </dl>}
          <p className={muted + " pb-3"}>{skill.advice}</p>
        </details>
      ))}
    </section>
  );
}

function Openings({ report }: { report: Insights }) {
  const first = report.openings[0];
  return (
    <section className={panel}>
      <h2 className={heading}><BookOpen size={16} className="text-purple" />Openings to revisit</h2>
      {first ? <>
        <p className={muted + " mt-1"}>Ranked by mistakes and blunders in the opening. Select a row to review a game.</p>
        <div className="mt-3 max-h-72 overflow-auto">
          <table className="w-full text-right text-xs">
            <thead className="sticky top-0 bg-surface-elevated text-[11px] text-muted">
              <tr><th className="rounded-l-lg p-2 text-left font-medium">Opening · Side</th>
                <th className="p-2 font-medium">Games</th><th className="hidden p-2 font-medium sm:table-cell">Moves</th>
                <th className="p-2 font-medium">Errors</th><th className="rounded-r-lg p-2 font-medium">Accuracy</th></tr>
            </thead>
            <tbody>{report.openings.map((row) => <tr key={row.name} className="relative border-b border-border last:border-none hover:bg-white/5">
              <td className="p-2.5 pl-2 text-left font-medium">
                <Link href={"/games/" + row.gameId + "/review"} className="hover:text-purple after:absolute after:inset-0">{row.name}</Link>
              </td>
              <td className="p-2 text-muted">{row.games}</td>
              <td className="hidden p-2 text-muted sm:table-cell">{row.moves}</td>
              <td className={row.errors ? "p-2 text-rose-300" : "p-2"}>{row.errors}</td>
              <td className="p-2 font-semibold">{row.accuracy}%</td>
            </tr>)}</tbody>
          </table>
        </div>
      </> : <p className={muted + " mt-2"}>No named openings in these games.</p>}
    </section>
  );
}

export default function Performance({ report, data }: { report: Insights; data?: DashboardData }) {
  const games = new Map(data?.recent.map((game) => [game.id, game]));
  return (
    <>
      <div className="grid gap-3 lg:grid-cols-[minmax(0,1.55fr)_minmax(300px,1fr)]">
        <Trend report={report} />
        <MoveQuality report={report} />
      </div>
      <div className="grid items-start gap-3 lg:grid-cols-[minmax(0,1.55fr)_minmax(290px,1fr)]">
        <Tactics report={report} games={games} />
        <Focus report={report} />
      </div>
      {data && <Practice report={report} data={data} />}
      <div className="grid gap-3 md:grid-cols-2">
        <Phases report={report} />
        <Skills report={report} />
      </div>
      <Openings report={report} />
    </>
  );
}
