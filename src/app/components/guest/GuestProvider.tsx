"use client";

import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { LockKeyhole, X } from "lucide-react";
import { finishGuestSession } from "../../playerStorage";
import AuthForm from "../auth/AuthForm";

const translated = {
  account: ["Tu cuenta de ChessBuddy", "Guarda partidas y sigue tu progreso en cualquier dispositivo."],
  games: ["Mis partidas", "Guarda e importa partidas y consulta tus análisis."],
  save: ["Guardar partida", "Inicia sesión para guardar tus jugadas y variantes."],
  review: ["Revisar partida", "Guarda esta partida y descubre errores y oportunidades."],
  coach: ["Pregunta al entrenador", "Recibe consejos y explicaciones sobre tus jugadas."],
  explorer: ["Explorador de aperturas", "Consulta la frecuencia y el porcentaje de victorias de cada jugada."],
  lines: ["Desbloquea todas las líneas", "Practica todas las variantes de esta apertura."],
  mastery: ["Dominio de los bots", "Registra victorias y consigue medallas."],
  achievements: ["Logros", "Sigue tu progreso y desbloquea recompensas."],
  progress: ["Progreso", "Consigue una racha y ejercicios personalizados. Los intentos como invitado no se guardan."],
  rush: ["Desbloquea partidas más largas", "Inicia sesión para jugar a Puzzle Rush durante 3 o 5 minutos."],
  performance: ["Tu rendimiento", "Sigue tu puntuación, precisión e historial."],
} as const;

const features = {
  account: ["Your ChessBuddy account", "Save your games, track progress and continue on another device."],
  games: ["My Games", "Keep a personal library of games, import from Chess.com and revisit your analysis."],
  save: ["Save your game", "Keep your moves and variations in My Games. You can finish saving after you sign in."],
  review: ["Game review", "Save this game and review missed chances, mistakes and your best moves."],
  coach: ["Ask Coach", "Get a personal explanation of your moves and advice on what to practice next."],
  explorer: ["Opening explorer", "Explore live move frequencies and win rates for this position."],
  lines: ["Unlock every opening line", "Practice all variations and test yourself on the full opening."],
  mastery: ["Bot mastery", "Track victories against each opponent and earn mastery badges."],
  achievements: ["Achievements", "Keep track of your milestones, unlock rewards and build your collection."],
  progress: ["Training progress", "Build a streak and get practice tailored to your play. Guest attempts aren’t saved."],
  rush: ["Unlock longer runs", "Sign in to play 3-minute and 5-minute Puzzle Rush."],
  performance: ["Your performance", "Track your rating, accuracy and playing history over time."],
} as const;
export type Feature = keyof typeof features;
type Language = "en" | "es";
type Access = { language: Language; setLanguage: (value: Language) => void; guest: boolean; prompt: (feature: Feature) => void };
const AccessContext = createContext<Access>({ language: "en", setLanguage: () => {}, guest: false, prompt: () => {} });
export const useGuest = () => useContext(AccessContext);

export function GuestProvider({ initialGuest, simulation, children }: { initialGuest: boolean; simulation: boolean; children: ReactNode }) {
  const [language, setLanguage] = useState<Language>("en");
  const spanish = language === "es";
  const [guest, setGuest] = useState(initialGuest);
  const [feature, setFeature] = useState<Feature>("account");
  const [mode, setMode] = useState<"login" | "signup">();
  const popup = useRef<HTMLDialogElement>(null);
  const router = useRouter();
  const prompt = useCallback((next: Feature) => {
    setFeature(next);
    setMode(undefined);
    popup.current?.showModal();
  }, []);
  const close = useCallback(() => popup.current?.close(), []);
  const signedIn = useCallback(() => {
    close();
    finishGuestSession();
    setLanguage("en");
    setGuest(false);
    router.refresh();
  }, [close, router]);
  const access = useMemo(() => ({ guest, prompt, language, setLanguage }), [guest, prompt, language]);
  const [title, detail] = (spanish ? translated : features)[feature];
  const button = "block w-full cursor-pointer rounded-xl border border-border p-3 text-sm font-semibold hover:brightness-110";

  return <AccessContext.Provider value={access}>
    {children}
    {guest && <dialog ref={popup} aria-label={mode === "login" ? "Log in" : mode === "signup" ? "Create account" : title}
      onClose={() => setMode(undefined)}
      className="fixed inset-0 m-auto max-h-[92dvh] w-[min(25rem,92vw)] overflow-y-auto rounded-3xl border border-border bg-surface p-6 text-foreground shadow-2xl backdrop:bg-black/55 backdrop:backdrop-blur-sm">
      <button aria-label="Close" className="absolute top-3 right-3 cursor-pointer rounded-full p-2 text-muted hover:bg-surface-elevated" onClick={close}><X size={18}/></button>
      {mode && !simulation ? <AuthForm key={mode} mode={mode} onSwitch={setMode} onSuccess={signedIn} /> : <div className="space-y-3 text-center">
        <span className="mx-auto grid size-14 place-items-center rounded-full bg-primary/10 text-primary"><LockKeyhole /></span>
        <h2 className="text-2xl font-bold tracking-tight">{title}</h2>
        <p className="pb-3 text-sm leading-6 text-muted">{detail}</p>
        {simulation && mode ? <p className="text-sm">Guest preview · Exit simulation to use your account.</p> : <>
          <button className={button + " bg-primary text-primary-foreground"} onClick={() => setMode("signup")}>{spanish ? "Crear cuenta gratis" : "Create free account"}</button>
          <button className={button + " bg-surface-elevated"} onClick={() => setMode("login")}>{spanish ? "Iniciar sesión" : "Log in"}</button>
        </>}
      </div>}
      <button className="mt-3 w-full cursor-pointer py-2 text-sm font-medium text-muted hover:text-foreground" onClick={close}>{spanish ? "Continuar como invitado" : "Continue as Guest"}</button>
    </dialog>}
  </AccessContext.Provider>;
}

export function Locked({ feature, children, title }: {
  feature: Feature; children: ReactNode; title?: string;
}) {
  const { prompt, language } = useGuest();
  return <div className="relative isolate grid overflow-hidden rounded-2xl border border-border bg-surface">
    <div inert className="pointer-events-none col-start-1 row-start-1 min-w-0 select-none">{children}</div>
    <button type="button" aria-haspopup="dialog" onClick={() => prompt(feature)}
      className="relative col-start-1 row-start-1 flex min-h-44 w-full cursor-pointer flex-col items-center justify-center gap-2 bg-radial from-surface/90 to-surface/25 p-4 text-center backdrop-blur-[3px] hover:from-surface/95 focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-primary">
      <span className="grid size-11 place-items-center rounded-full border border-primary/25 bg-surface-elevated text-primary shadow-md"><LockKeyhole size={20}/></span>
      <strong className="text-lg tracking-tight text-foreground">{title ?? (language === "es" ? translated : features)[feature][0]}</strong>
      <span className="rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground">{language === "es" ? "Inicia sesión o regístrate" : "Log in or sign up"}</span>
    </button>
  </div>;
}

export function SampleRows({ rows }: { rows: string[] }) {
  return <ul className="grid gap-3 p-5 text-sm text-muted">{rows.map((row, i) =>
    <li key={row} className="flex items-center gap-3 rounded-xl bg-surface-elevated p-3">
      <span className="rounded-md bg-primary/15 px-2 py-1 font-mono text-primary">0{i + 1}</span>{row}
    </li>)}</ul>;
}
