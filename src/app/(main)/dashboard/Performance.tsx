import Link from "next/link";
import { ArrowUpRight, BookOpen, Clock3, Trophy, ChevronDown, ChevronRight, Layers, Lightbulb, Puzzle, ScanSearch, Swords } from "lucide-react";
import type { DashboardData } from "@/app/api/dashboard/route";
import type { Insights } from "@/backend/lib/training/insights";
import { MoveQuality, panel, percentage } from "./Charts";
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
    <section className="min-w-0 rounded-2xl border border-gold/20 bg-linear-to-br from-gold/10 via-surface to-surface p-5 max-[360px]:px-4 sm:p-6 xl:p-7">
      <h2 className="flex items-center gap-2 text-[11px] font-semibold tracking-widest text-gold uppercase"><Lightbulb size={15} />Next focus</h2>
      {priority && <div className="mt-5">
        <h3 className="font-semibold">{priority.label} <span className="text-xs font-medium text-gold-soft">
          · {tactic ? tactic.missed + " missed" : skill.score + "/100"}
        </span></h3>
        <p className={muted + " mt-2.5"}>{priority.advice}</p>
        {tactic && <button type="button" className="mt-4 inline-flex cursor-pointer items-center gap-1 text-xs font-semibold text-gold hover:underline"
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
      {weakest && <div className="mt-5 border-t border-border pt-5">
        <p className="text-xs font-semibold capitalize">{weakest.name} · {weakest.accuracy}% accuracy</p>
        <p className={muted + " mt-2.5"}>{weakest.advice}</p>
      </div>}
      {strongest && strongest.accuracy !== weakest.accuracy && (
        <div className="mt-5 flex items-center justify-between gap-3 rounded-xl bg-green/5 p-4">
          <div>
            <p className="text-[11px] text-green">Strongest phase</p>
            <p className="mt-1.5 text-xs font-medium"><span className="capitalize">{strongest.name}</span> · {strongest.moves} moves</p>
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
    <section className="flex flex-wrap items-center justify-between gap-x-8 gap-y-5 rounded-2xl border border-purple/25 bg-linear-to-r from-purple/15 to-surface p-5 max-[360px]:px-4 sm:p-6 xl:p-7">
      <div>
        <h2 className={heading}><Puzzle size={16} className="text-purple" />Practice from your games</h2>
        <p className="mt-2 max-w-prose text-xs leading-relaxed text-muted">{data.pending ?
          `${data.pending} queued · Next personal puzzle at house ${data.nextHouse}` :
          "Personal puzzles appear in matching rating levels, with three regular houses between them."}</p>
      </div>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-4 max-sm:w-full max-sm:justify-between sm:gap-x-8">
        {[
          ["Rating", data.rating], ["Solved", report.personalSolved],
          ["First try, no hints", report.firstTry + " / " + report.personalSolved],
        ].map(([label, value]) => <div key={label}>
          <p className="text-[11px] text-muted">{label}</p>
          <strong className="mt-1.5 block text-sm">{value}</strong>
        </div>)}
        <Link href="/puzzles?tab=practice" className="flex min-h-11 items-center justify-center gap-2 rounded-xl bg-gold px-5 py-2 max-sm:w-full text-xs font-bold text-black hover:bg-gold-soft">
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
      <p className={muted + " mt-2.5"}>Accuracy weighted by moves. Open a phase to see its lowest-scoring game.</p>
      {report.phases.map((phase) => (
        <div key={phase.name} className="mt-6">
          <div className="mb-3 flex flex-wrap items-center gap-2 text-xs">
            {phase.moves ? <Link href={"/games/" + phase.gameId + "/review"} className="flex items-center gap-1 font-semibold capitalize hover:text-purple">
              {phase.name}<ArrowUpRight size={12} />
            </Link> : <span className="capitalize">{phase.name}</span>}
            <span className="ml-auto text-muted">{phase.moves ? phase.moves + " moves · " + phase.errors + " errors" : "No moves"}</span>
            <b className="min-w-12 text-right">{phase.accuracy === null ? "—" : phase.accuracy + "%"}</b>
          </div>
          <Bar score={phase.accuracy} />
        </div>
      ))}
      <h3 className="mt-7 flex items-center gap-2 border-t border-border pt-6 text-xs font-semibold"><Swords size={14} className="text-purple" />Performance by color</h3>
      <div className="mt-4 grid grid-cols-2 gap-3">
        {report.bySide.map((s) => <div key={s.side} className="rounded-xl bg-background/60 p-3.5 sm:p-4">
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <span className={`size-2.5 rounded-full border border-cream/70 ${s.side === "white" ? "bg-cream" : "bg-black"}`} />
            <span className="capitalize">{s.side}</span>
            <b className="ml-auto">{s.accuracy === null ? "—" : s.accuracy + "%"}</b>
          </div>
          <p className="mt-2 text-[11px] leading-relaxed text-muted">{s.games} {s.games === 1 ? "game" : "games"} · {s.errors} errors</p>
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
      <p className={muted + " mt-2.5"}>{report.skills.length
        ? "Average scores out of 100. Expand a skill for the scores behind it and a practice tip."
        : "No positional scores available for this period."}</p>
      {report.skills.map((skill) => (
        <details key={skill.label} className="group border-b border-border last:border-none">
          <summary className="flex cursor-pointer list-none items-center gap-3 py-5 text-xs [&::-webkit-details-marker]:hidden">
            <div className="min-w-0 flex-1">
              <div className="mb-3 flex flex-wrap items-center gap-2">
                <b className="font-semibold">{skill.label}</b>
                <span className="ml-auto text-muted">{skill.games} {skill.games === 1 ? "game" : "games"}</span>
                <b className="min-w-8 text-right">{skill.score}</b>
              </div>
              <Bar score={skill.score} />
            </div>
            <ChevronDown size={14} className="text-muted group-open:rotate-180" />
          </summary>
          {skill.details.length > 0 && <dl className="mb-4 grid grid-cols-1 gap-3 text-xs sm:grid-cols-2 lg:grid-cols-1 2xl:grid-cols-2">
            {skill.details.map((item) => <div key={item.name} className="flex justify-between gap-1 rounded-lg bg-background/70 p-2">
              <dt className="text-muted">{item.name}</dt><dd className="font-semibold">{item.score}</dd>
            </div>)}
          </dl>}
          <p className={muted + " pb-5"}>{skill.advice}</p>
        </details>
      ))}
    </section>
  );
}

function Openings({ report }: { report: Insights }) {
  const first = report.openings[0];
  return (
    <section className={panel}>
      <h2 className={heading}><BookOpen size={16} className="text-purple" />Opening repertoire</h2>
      {first ? <>
        <p className={muted + " mt-2.5"}>Ranked by opening errors. Win rates use finished games. Select an opening to review your lowest accuracy game.</p>
        <div className="mt-5 max-h-96 overflow-auto">
          <table className="w-full text-right text-xs max-sm:block">
            <thead className="max-sm:sr-only sm:sticky top-0 bg-surface-elevated text-[11px] text-muted">
              <tr><th className="rounded-l-lg p-2 text-left font-medium">Opening · Side</th>
                <th className="p-2 font-medium">Games</th><th className="hidden p-2 font-medium sm:table-cell">W / D / L</th>
                <th className="p-1 font-medium">Win %</th><th className="hidden p-2 font-medium sm:table-cell">Errors</th><th className="rounded-r-lg p-1 font-medium">Accuracy</th></tr>
            </thead>
            <tbody className="max-sm:block">{report.openings.map((row) => <tr key={row.name} className="relative border-b border-border last:border-none hover:bg-white/5 max-sm:grid max-sm:grid-cols-3 max-sm:gap-x-3 max-sm:gap-y-4 max-sm:py-5 max-sm:text-left max-sm:first:pt-1">
              <td className="text-left font-medium leading-relaxed [overflow-wrap:anywhere] max-sm:col-span-3 sm:py-4 sm:pl-2">
                <Link href={"/games/" + row.gameId + "/review"} className="hover:text-purple">{row.name}</Link>
                {row.example && <Link prefetch={false}
                  href={"/games/" + row.example.gameId + "?nodeId=" + encodeURIComponent(row.example.nodeId)}
                  className="mt-2 block text-[11px] text-purple hover:underline">
                  Study move {row.example.move} · {row.example.games} {row.example.games === 1 ? "game" : "games"} →
                </Link>}
              </td>
              <td className="sm:p-2"><span className="mb-1.5 block text-[11px] text-muted sm:hidden">Games</span>{row.games}</td>
              <td className="hidden p-2 text-muted sm:table-cell">{row.wins} / {row.draws} / {row.losses}</td>
              <td className="text-green sm:p-1"><span className="mb-1.5 block text-[11px] text-muted sm:hidden">Win rate</span>{percentage(row.wins, row.wins + row.draws + row.losses)}</td>
              <td className={"hidden p-2 sm:table-cell " + (row.errors ? "text-rose-300" : "")}>{row.errors}</td>
              <td className="font-semibold sm:p-2"><span className="mb-1.5 block text-[11px] font-normal text-muted sm:hidden">Accuracy</span>{row.accuracy}%</td>
            </tr>)}</tbody>
          </table>
        </div>
      </> : <p className={muted + " mt-2"}>No named openings in these games.</p>}
    </section>
  );
}

function Conversion({ report }: { report: Insights }) {
  const { wins, draws, losses, behind, comebacks, eligible } = report.conversion;
  const ahead = wins + draws + losses;
  return (
    <section className={panel}>
      <h2 className={heading}><Trophy size={16} className="text-gold" />Winning position conversion</h2>
      <p className={muted + " mt-2"}>A lead of at least three pawns in the engine evaluation, held through the opponent’s reply. Each game counts once per category.</p>
      <div className="mt-5 flex flex-wrap items-center gap-4 rounded-xl bg-background/60 p-3.5 sm:p-4">
        <strong className="text-lg text-green">{percentage(wins, ahead)}</strong>
        <p className="text-xs">{ahead ? wins + " wins from " + ahead + " winning positions" : eligible ? "No sustained leads recorded" : "No finished games with evaluations"}</p>
      </div>
      <div className="mt-5 flex flex-wrap justify-between gap-3 text-xs leading-relaxed">
        <span>{draws} drawn</span><span>{losses} lost</span><span>{comebacks} wins from {behind} games behind</span>
      </div>
    </section>
  );
}

function Pressure({ report }: { report: Insights }) {
  const { low, normal, games } = report.pressure;
  return (
    <section className={panel}>
      <h2 className={heading}><Clock3 size={16} className="text-purple" />Time pressure</h2>
      {games ? <>
        <p className={muted + " mt-2"}>Time left before your move · {games} {games === 1 ? "game" : "games"} with clocks. Errors include mistakes and blunders.</p>
        <div className="mt-5 grid grid-cols-2 gap-3">
          {[low,normal].map((row,i) => (
            <div key={i} className="rounded-xl bg-background/60 p-3.5 sm:p-4">
              <p className="text-xs text-muted">{i ? "Over 30s" : "30s or less"}</p>
              <p className="my-2 text-base font-semibold">{percentage(row.mistakes + row.blunders, row.moves)} <span className="text-[11px] font-normal text-muted">errors</span></p>
              <p className="text-[11px] text-muted">{row.moves} moves · {row.blunders} blunders</p>
            </div>
          ))}
        </div>
      </> : <p className={muted + " mt-3"}>No usable clocks for this period. Import and review a live Chess.com game or a PGN with [%clk] annotations. Older imports may lack clock data.</p>}
    </section>
  );
}

export default function Performance({ report, data, section }: {
  report: Insights;
  data?: DashboardData;
  section?: "Performance" | "Weaknesses";
}) {
  const games = new Map(data?.recent.map((game) => [game.id, game]));
  return (
    <>
      {section !== "Weaknesses" && <>
        <div className="grid gap-5 sm:gap-6 md:grid-cols-2">
          <Conversion report={report} />
          <Pressure report={report} />
        </div>
        <Openings report={report} />
        <div className="grid gap-5 sm:gap-6 md:grid-cols-2">
          <Phases report={report} />
          <MoveQuality report={report} />
        </div>
      </>}
      {section !== "Performance" && <div className="grid items-start gap-5 sm:gap-6 lg:grid-cols-[minmax(0,1.55fr)_minmax(290px,1fr)]">
        <Tactics report={report} games={games} />
        <div className="min-w-0 space-y-5 sm:space-y-6">
          <Focus report={report} />
          <Skills report={report} />
        </div>
      </div>}
    </>
  );
}
