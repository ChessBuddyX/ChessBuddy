"use client";

import Link from "next/link";
import { BookOpen, CalendarDays, ScanSearch, Swords } from "lucide-react";
import type { ReactNode } from "react";
import { Locked, SampleRows, useGuest } from "./GuestProvider";

const spanishShortcuts = [
  { href: "/play", title: "Jugar", icon: Swords, detail: "Juega contra un bot o con otra persona" },
  { href: "/puzzles", title: "Problema diario", icon: CalendarDays, detail: "Encuentra la jugada ganadora" },
  { href: "/analysis", title: "Analizar una partida", icon: ScanSearch, detail: "Pega un PGN o configura una posición" },
  { href: "/openings", title: "Estudiar aperturas", icon: BookOpen, detail: "Explora líneas y practica respuestas" },
];

const shortcuts = [
  { href: "/play", title: "Play chess", icon: Swords, detail: "Challenge a bot or share a board" },
  { href: "/puzzles", title: "Daily puzzle", icon: CalendarDays, detail: "Find today's winning move" },
  { href: "/analysis", title: "Analyze a game", icon: ScanSearch, detail: "Paste a PGN or set up a position" },
  { href: "/openings", title: "Study openings", icon: BookOpen, detail: "Explore lines and practice replies" },
];

export function GuestDashboard() {
  const { prompt, language } = useGuest();
  const spanish = language === "es";
  return <div className="mx-auto max-w-5xl space-y-7 px-5 py-8 sm:p-10">
    <header className="space-y-3">
      <p className="text-sm font-semibold text-primary">{spanish ? "Sesión de invitado" : "Guest session"}</p>
      <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{spanish ? "¿Qué quieres jugar?" : "What would you like to play?"}</h1>
      <p className="text-sm text-muted">{spanish ? "Las partidas y el progreso no se guardan." : "Games and progress aren’t saved."} <button className="font-semibold text-primary hover:underline" onClick={() => prompt("account")}>{spanish ? "Inicia sesión o regístrate" : "Log in or sign up"}</button></p>
    </header>
    <div className="grid gap-4 sm:grid-cols-2">{(spanish ? spanishShortcuts : shortcuts).map(({ href, title, icon: Icon, detail }) =>
      <Link key={href} href={href} className="flex items-center gap-4 rounded-2xl border border-border bg-surface p-5 hover:border-primary/60">
        <span className="rounded-2xl bg-primary/10 p-3 text-primary"><Icon /></span>
        <span><strong className="block text-lg">{title}</strong><span className="text-sm text-muted">{detail}</span></span>
      </Link>)}</div>
    <h2 className="text-sm font-semibold text-muted">{spanish ? "Vista previa · Datos de ejemplo" : "Account previews · Sample data"}</h2>
    <div className="grid gap-4 sm:grid-cols-2">
      <Locked feature="performance">
        <div className="flex h-56 items-end gap-2 p-6">{[31,45,50,43,57,52,70,64,82,90].map(n =>
          <span key={n} className="flex-1 rounded-t-lg bg-primary/60" style={{height: n + "%"}} />)}</div>
      </Locked>
      <Locked feature="achievements"><SampleRows rows={["First victory", "Seven-day streak", "Bot mastery"]}/></Locked>
    </div>
  </div>;
}

export function GuestGames({ children }: { children: ReactNode }) {
  const { guest } = useGuest();
  if (!guest) return children;
  return <div className="mx-auto max-w-3xl space-y-5 px-5 py-10">
    <h1 className="text-3xl font-bold tracking-tight">My Games</h1>
    <p className="text-muted">Save, import and review games in your personal library. Here’s a sample.</p>
    <Locked feature="games" title="Unlock your game library">
      <SampleRows rows={["Sicilian Defense · 32 moves", "London System · 45 moves", "Chess.com import · 24 moves", "Rook endgame · Analysis"]}/>
    </Locked>
    <Link href="/analysis" className="inline-block font-semibold text-primary hover:underline">Analyze a PGN or FEN without saving →</Link>
  </div>;
}
