"use client";

import { useRef, useState, type CSSProperties } from "react";
import { ChessKnight, CircleGauge, Columns3, LayoutGrid, PanelsTopLeft, Orbit, X } from "lucide-react";
import type { DashboardData } from "@/app/api/dashboard/route";
import type { Insights } from "@/backend/lib/training/insights";
import Performance, { Practice } from "../(main)/dashboard/Performance";
import s from "./page.module.css";
import Compact, { type CompactStyle } from "./Compact";

const presets = { Dials: CircleGauge, Orbit, Ledger: Columns3, Bento: LayoutGrid, Pocket: PanelsTopLeft };

export default function WeaknessPreview({ report, recent }: { report: Insights; recent: DashboardData["recent"] }) {
  const [style, choose] = useState<CompactStyle | "Dials">("Dials");
  const [move, showMove] = useState<string>();
  const dialog = useRef<HTMLDialogElement>(null);
  const category = report.tactics.find(t => t.events.some(e => e.nodeId === move));
  const event = category?.events.find(e => e.nodeId === move);
  const handled = 100 * (report.opportunities - report.missed) / report.opportunities;
  const gauges = {
    "--handled": handled + "%",
    "--handled-label": '"' + Math.round(handled) + '%"',
    "--strongest": Math.max(...report.phases.map(phase => phase.accuracy ?? 0)) + "%",
    "--first-try": 100 * report.firstTry / report.personalSolved + "%",
  } as CSSProperties;
  return <main className={s.lab} data-style={style} style={gauges}>
    <div className={s.frame}>
      <header className={s.toolbar}>
        <div className={s.brand}>
          <span><ChessKnight size={26}/></span>
          <div>
            <h1>Weaknesses</h1>
            <p>Sample data · {report.games} games · {report.days} days</p>
          </div>
        </div>
        <div className={s.selector} role="group" aria-label="Preview style">
          {Object.entries(presets).map(([name, Icon]) =>
            <button type="button" key={name} aria-pressed={style === name} onClick={() => {
              choose(name as keyof typeof presets);
              window.scrollTo({ top: 0, behavior: "instant" });
            }}>
              <Icon size={16} aria-hidden/>{name}
            </button>)}
        </div>
      </header>
      <div className={s.content} onClickCapture={click => {
        // Sample review IDs have no corresponding game in the user's library.
        const link = click.target instanceof Element && click.target.closest<HTMLAnchorElement>('a[href^="/games/sample-"]');
        if (!link) return;
        click.preventDefault();
        showMove(new URL(link.href).searchParams.get("nodeId") ?? undefined);
        dialog.current?.showModal();
      }}>
        {style === "Dials" ? <Performance section="Weaknesses" report={report} data={{recent}}/> :
          <Compact variant={style} report={report} recent={recent}/>}
        <Practice report={report} data={{rating: 1240, nextHouse: 12, pending: 6}}/>
      </div>
      <dialog aria-label="Sample move" ref={dialog} className={s.move}>
        <button type="button" aria-label="Close sample" onClick={() => dialog.current?.close()}><X size={20}/></button>
        {event && <>
          <p>Sample game · {recent.find(g => g.id === event.gameId)?.title}</p>
          <h2>Move {event.move} · {event.missed ? "Missed" : "Handled"}</h2>
          <p>Played <b>{event.played}</b> · Best <b>{event.best}</b></p>
          <p>{category?.advice}</p>
        </>}
      </dialog>
    </div>
  </main>;
}
