import OriginMenu from "@/app/components/OriginMenu";
import { useState } from "react";
import Link from "next/link";
import { useAccess } from "@/app/AccessSession";
import { TRIAL_ENDED_MESSAGE } from "@/types/access";
import { LockKeyhole, ArrowUpRight, BookOpen, Clock3, Trophy, ChevronDown, ChevronRight, Layers, Lightbulb, Puzzle, ScanSearch, Swords } from "lucide-react";
import type { DashboardData } from "@/app/api/dashboard/route";
import type { Insights } from "@/backend/lib/training/insights";
import { MoveQuality, panel, percentage } from "./Charts";
import { ReviewButton, Tactics, type Games } from "./Tactics";

const heading = "flex items-center gap-2 text-sm font-semibold";
const muted = "text-sm leading-relaxed text-muted";

function Focus({ report, games }: { report: Insights; games: Games }) {
  const tactic = report.tactics.find((item) => item.missed);
  const limited = useAccess()?.limited;
  const phases = limited ? [] : report.phases.filter((phase) => phase.moves).sort((a, b) => a.accuracy! - b.accuracy!);
  const weakest = phases[0];
  const strongest = phases.at(-1);
  const skill = report.skills[0];
  const priority = tactic ?? skill;
  return (
    <section className={panel}>
      <h2 className="flex items-center gap-2 text-sm font-semibold"><Lightbulb className="text-gold" size={16} />Next focus</h2>
      {priority && <div className="mt-5">
        <h3 className="text-lg font-semibold tracking-tight">{priority.label} <span className="text-xs font-medium text-gold-soft">
          · {tactic ? tactic.missed + " missed" : skill.score + "/100"}
        </span></h3>
        <p className={muted + " mt-2.5"}>{priority.advice}</p>
        {tactic && <ReviewButton category={tactic} games={games}
          className="mt-3 inline-flex min-h-10 cursor-pointer items-center gap-1 text-sm font-semibold text-gold hover:underline">
          {limited || tactic.events.length < tactic.total ? "Preview chances" :
            "Review all " + tactic.total + (tactic.total === 1 ? " chance" : " chances")} <ChevronRight size={15} />
        </ReviewButton>}
      </div>}
      {!priority && !weakest && <p className="mt-4 text-sm text-muted">Review more games to get a recommendation.</p>}
      {weakest && <div className="mt-5 border-t border-border pt-5">
        <p className="text-xs font-semibold capitalize">{weakest.name} · {weakest.accuracy}% accuracy</p>
        <p className={muted + " mt-2.5"}>{weakest.advice}</p>
      </div>}
      {strongest && strongest.accuracy !== weakest.accuracy && (
        <div className="mt-5 flex items-center justify-between gap-3 rounded-xl bg-green/5 p-4">
          <div>
            <p className="text-xs text-green">Strongest phase</p>
            <p className="mt-1.5 text-xs font-medium"><span className="capitalize">{strongest.name}</span> · {strongest.moves} moves</p>
          </div>
          <strong className="text-base text-green">{strongest.accuracy}%</strong>
        </div>
      )}
      {report.games < 3 && <p className="mt-2 text-xs text-gold-soft">Early results from {report.games} {report.games === 1 ? "game" : "games"}.</p>}
    </section>
  );
}

export function Practice({ report, data }: { report: Insights; data: Pick<DashboardData, "pending" | "nextHouse" | "rating"> }) {
  return (
    <section className={panel+" @container w-full space-y-5"}>
      <div>
        <h2 className={heading}><Puzzle size={16} className="text-purple" />Practice from your games</h2>
        <p className="mt-2 text-xs leading-relaxed text-muted">{data.pending ?
          `${data.pending} currently queued · Next personal puzzle at practice stage ${data.nextHouse}` :
          "Personal puzzles appear at your rating level after three regular practice stages."}</p>
      </div>
      <div className="grid w-full grid-cols-3 gap-x-2 gap-y-3 @min-[34rem]:grid-cols-[repeat(3,minmax(0,1fr))_auto] @min-[34rem]:gap-x-5">
        {[
          ["Current rating", data.rating], ["Solved · "+report.days+" days", report.personalSolved],
          ["First try, no hints", report.personalSolved ? report.firstTry + " / " + report.personalSolved : "—"],
        ].map(([label, value]) => <div key={label} className="flex flex-col justify-between">
          <p className="text-xs text-muted">{label}</p>
          <strong className="mt-1.5 block text-sm">{value}</strong>
        </div>)}
        <Link href="/puzzles?tab=practice" className="col-span-full flex min-h-11 items-center justify-center gap-2 self-center rounded-xl bg-primary px-5 py-2 text-sm font-bold text-primary-foreground hover:brightness-110 @min-[34rem]:col-auto">
          Practice <ChevronRight size={14} />
        </Link>
      </div>
    </section>
  );
}

function Bar({ score }: { score: number | null }) {
  if (score === null) return null;
  return <div className="h-2 overflow-hidden rounded-full bg-border">
    <div className="h-full rounded-full" style={{ width: score + "%", background: score >= 80 ? "var(--green)" : score >= 60 ? "var(--purple)" : "var(--quality-mistake)" }} />
  </div>;
}

function Phases({ report }: { report: Insights }) {
  const locked = useAccess()?.limited || !report.phases.length;
  return (
    <section className={panel}>
      <h2 className={heading}><Layers className="text-purple" size={16} />Game phases</h2>
      {locked ? <div className="mt-5 flex flex-col items-center gap-3 rounded-xl bg-background/60 px-4 py-8 text-center text-sm text-muted">
        <LockKeyhole size={24} aria-hidden />
        <strong>Game phases locked</strong>
        <p>{TRIAL_ENDED_MESSAGE}</p>
      </div> : <>
      <p className={muted + " mt-2.5"}>Accuracy weighted by moves. Open a phase to see its lowest-scoring game.</p>
      {report.phases.map((phase) => (
        <div key={phase.name} className="mt-6">
          <div className="mb-3 grid grid-cols-[1fr_auto] items-center gap-2 text-sm">
            {phase.moves ? <Link href={"/games/" + phase.gameId + "/review#phases"} className="flex items-center gap-1 font-semibold capitalize hover:text-purple">
              {phase.name}<ArrowUpRight size={12} />
            </Link> : <span className="capitalize">{phase.name}</span>}
            <span className="col-span-2 row-start-2 text-muted">{phase.moves ? phase.moves + " moves · " + phase.errors + " errors" : "No moves"}</span>
            <b className="min-w-12 text-right">{phase.accuracy === null ? "—" : phase.accuracy + "%"}</b>
          </div>
          <Bar score={phase.accuracy} />
        </div>
      ))}
      </>}
      <h3 className="mt-7 flex items-center gap-2 border-t border-border pt-6 text-xs font-semibold"><Swords size={14} className="text-purple" />Performance by color</h3>
      <div className="mt-4 grid grid-cols-[repeat(auto-fit,minmax(min(100%,9rem),1fr))] gap-3">
        {report.bySide.map((s) => <div key={s.side} className="rounded-xl bg-background/60 p-3.5 sm:p-4">
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <span className={`size-2.5 rounded-full border border-cream/70 ${s.side === "white" ? "bg-cream" : "bg-black"}`} />
            <span className="capitalize">{s.side}</span>
            <b className="ml-auto">{s.accuracy === null ? "—" : s.accuracy + "%"}</b>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-muted">{s.games} {s.games === 1 ? "game" : "games"} · {s.errors} errors</p>
          {s.wins + s.draws + s.losses > 0 && <p className="mt-1 text-xs font-medium">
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
        ? "Scores out of 100, lowest first. Select a skill for a practice tip."
        : "No positional scores available for this period."}</p>
      {!report.skills.length && <Link className="text-purple underline" href="/games">Review another game →</Link>}
      {report.skills.map((skill) => (
        <details key={skill.label} className="group border-b border-border last:border-none">
          <summary className="flex cursor-pointer list-none items-center gap-3 py-3.5 text-xs [&::-webkit-details-marker]:hidden">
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
          {skill.details.length > 0 && <dl className="mb-4 grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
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
  const [sort, setSort] = useState<"errors"|"games"|"accuracy">("errors");
  const [limit,setLimit] = useState(6);
  const rows = [...report.openings].sort((a,b) => (b[sort] ?? 0)-(a[sort] ?? 0));
  const first = rows[0];
  return (
    <section className={panel}>
      <h2 className={heading}><BookOpen size={16} className="text-purple" />Opening repertoire</h2>
      {first ? <>
        <p className={muted + " mt-2.5"}>Win rates use finished games. Open a report for your lowest accuracy game or study a position on the board.</p>
        <div className="my-4 flex flex-wrap items-center gap-3">Rank by
          <OriginMenu label="Rank by" value={sort} options={["errors", "games", "accuracy"] as const}
            format={key => ({ errors: "Most errors", games: "Most games", accuracy: "Highest accuracy" })[key]}
            onSelect={setSort} className="w-48 max-w-full" />
        </div>
        <div>
          <div className="sm:hidden">
            {rows.slice(0,limit).map(row => <details className="border-b border-border py-2" key={row.name}>
              <summary className="cursor-pointer font-semibold">
                {row.name}
                <span className="mt-1 flex flex-wrap justify-between gap-1 text-xs font-normal text-muted">
                  <span>{row.games} games</span><span>{percentage(row.wins,row.wins+row.draws+row.losses)} wins</span><span>{row.accuracy}% accuracy</span>
                </span>
              </summary>
              <p className="mt-3 text-sm">{row.wins} W / {row.draws} D / {row.losses} L &middot; {row.errors} errors</p>
              <div className="flex flex-wrap justify-between gap-2 text-purple">
                <Link href={"/games/"+row.gameId+"/review"}>Review game</Link>
                {row.example && <Link prefetch={false} href={"/games/"+row.example.gameId+"?nodeId="+encodeURIComponent(row.example.nodeId)}>Study {row.example.move}</Link>}
              </div>
            </details>)}
          </div>
          <table className="w-full text-right text-xs max-sm:hidden">
            <thead className="max-sm:sr-only  bg-surface-elevated text-xs text-muted">
              <tr><th className="rounded-l-lg p-2 text-left font-medium">Opening · Side</th>
                <th className="p-2 font-medium">Games</th><th className="p-2 font-medium">W / D / L</th>
                <th className="p-1 font-medium">Win %</th><th className="p-2 font-medium">Errors</th><th className="rounded-r-lg p-1 font-medium">Accuracy</th></tr>
            </thead>
            <tbody className="max-sm:block">{rows.slice(0,limit).map((row) => <tr key={row.name} className="relative border-b border-border last:border-none hover:bg-purple/5 max-sm:grid max-sm:grid-cols-3 max-sm:gap-x-3 max-sm:gap-y-4 max-sm:py-5 max-sm:text-left max-sm:first:pt-1">
              <td className="text-left font-medium leading-relaxed break-words max-sm:col-span-3 sm:py-4 sm:pl-2">
                <Link href={"/games/" + row.gameId + "/review"} className="hover:text-purple">{row.name.split(" · ")[0]} ↗</Link>
                <span className="ml-2 text-muted">{row.name.split(" · ")[1]}</span>
                {row.example && <Link prefetch={false}
                  href={"/games/" + row.example.gameId + "?nodeId=" + encodeURIComponent(row.example.nodeId)}
                  className="mt-2 block text-xs text-purple hover:underline">
                  Study move {row.example.move} · {row.example.games} {row.example.games === 1 ? "game" : "games"} →
                </Link>}
              </td>
              <td className="sm:p-2"><span className="mb-1.5 block text-xs text-muted sm:hidden">Games</span>{row.games}</td>
              <td className="text-muted sm:p-2"><span className="mb-1 block sm:hidden">W / D / L</span>{row.wins} / {row.draws} / {row.losses}</td>
              <td className="sm:p-1"><span className="mb-1.5 block text-xs text-muted sm:hidden">Win rate</span>{percentage(row.wins, row.wins + row.draws + row.losses)}</td>
              <td className={"sm:p-2 " + (row.errors ? "text-rose-300" : "")}><span className="mb-1 block text-muted sm:hidden">Errors</span>{row.errors}</td>
              <td className="font-semibold sm:p-2"><span className="mb-1.5 block text-xs font-normal text-muted sm:hidden">Accuracy</span>{row.accuracy}%</td>
            </tr>)}</tbody>
          </table>
          {rows.length > limit && <button className="text-purple" onClick={() => setLimit(limit+10)}>More openings · {rows.length-limit} remaining</button>}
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
      <p className={muted + " mt-2"}>Games with a lead of at least three pawns through the opponent’s reply.</p>
      <div className="mt-5 flex flex-wrap items-center gap-4 rounded-xl bg-background/60 p-3.5 sm:p-4">
        <strong className="text-3xl">{percentage(wins, ahead)}</strong>
        <p className="text-xs">{ahead ? wins + " wins from " + ahead + " winning positions" : eligible ? "No sustained leads recorded" : "No finished games with evaluations"}</p>
      </div>
      {ahead > 0 && <div className="mt-4 grid grid-cols-3 gap-2 text-sm">
        <span>{wins} won</span><span>{draws} drawn</span><span>{losses} lost</span>
      </div>}
      {behind > 0 && <p className="mt-3 text-muted">{comebacks} comebacks from {behind} games behind</p>}
    </section>
  );
}

function Pressure({ report }: { report: Insights }) {
  const { low, normal, games } = report.pressure;
  const rate = (row: typeof low) => (row.mistakes+row.blunders)/row.moves;
  return (
    <section className={panel}>
      <h2 className={heading}><Clock3 size={16} className="text-purple" />Time pressure</h2>
      {games ? <>
        <p className={muted + " mt-2"}>Time left before your move · {games} {games === 1 ? "game" : "games"} with clocks. Errors include mistakes and blunders.</p>
        <div className="mt-5 grid grid-cols-[repeat(auto-fit,minmax(min(100%,9rem),1fr))] gap-3">
          {[low,normal].map((row,i) => (
            <div key={i} className="rounded-xl bg-background/60 p-3.5 sm:p-4">
              <p className="text-xs text-muted">{i ? "Over 30s" : "30s or less"}</p>
              {rate(row)>rate(i ? low : normal) && <b className="text-xs text-rose-300">Higher error rate</b>}
              <p className="my-2 text-base font-semibold">{percentage(row.mistakes + row.blunders, row.moves)} <span className="text-xs font-normal text-muted">errors</span></p>
              <p className="text-xs text-muted">{row.moves} moves · {row.blunders} blunders</p>
            </div>
          ))}
        </div>
      </> : <p className={muted + " mt-3"}>No usable clocks for this period. <Link className="text-purple underline" href="/games">Import a timed game</Link> with a clock reading on each move.</p>}
    </section>
  );
}

export function Training({ report, data }: { report: Insights; data: DashboardData }) {
  return <>
    <Practice report={report} data={data} />
    {report.games > 0 && <div className="grid items-start gap-5 sm:gap-6 lg:grid-cols-2">
      <Focus report={report} games={new Map(data.recent.map(game => [game.id, game]))} />
      <Skills report={report} />
    </div>}
  </>;
}

export default function Performance({ report, data, section }: {
  report: Insights;
  data?: Pick<DashboardData, "recent">;
  section?: "Performance" | "Weaknesses";
}) {
  return (
    <>
      {section !== "Weaknesses" && <>
        <div className="grid items-start gap-5 sm:gap-6 md:grid-cols-2">
          <Conversion report={report} />
          <Pressure report={report} />
        </div>
        <Openings report={report} />
        <div className="grid items-start gap-5 sm:gap-6 md:grid-cols-2">
          <Phases report={report} />
          <MoveQuality report={report} />
        </div>
      </>}
      {section !== "Performance" && <Tactics report={report} games={new Map(data?.recent.map(game => [game.id, game]))} />}
    </>
  );
}
