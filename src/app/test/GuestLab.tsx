import { useRef, useState } from "react";
import { ArrowDown, ArrowRight, ArrowUp, Bookmark, Check, LockKeyhole, X, MessagesSquare, ChartSpline, BookOpen } from "lucide-react";
import s from "./page.module.css";

const prompts = [
  { icon: Bookmark, action: "Save game", title: "Keep this game", detail: "Save all 32 moves to My Games so you can replay them on any device." },
  { icon: ChartSpline, action: "Game review", title: "Where did the game turn?", detail: "Review your missed chances and see which moves would have kept your advantage." },
  { icon: BookOpen, action: "Opening lines", title: "Explore every variation", detail: "Unlock the remaining lines in the Sicilian Defense and practice each reply on the board." },
  { icon: MessagesSquare, action: "Ask Coach", title: "Ask about this position", detail: "Get an explanation of your move and a plan for the next few turns." },
];

function LockedPreview({ title, onUnlock, children }: {
  title: string;
  onUnlock: () => void;
  children: React.ReactNode;
}) {
  return (
    <article className={s.lockedCard}>
      <div className={s.sample} inert>{children}</div>
      <button className={s.lockOverlay} aria-haspopup="dialog" onClick={onUnlock}>
        <span className={s.lockBadge}><LockKeyhole /></span>
        <strong>{title}</strong>
        <span className={s.unlock}>Log in or sign up <ArrowRight /></span>
      </button>
    </article>
  );
}

export default function GuestLab() {
  const dialog = useRef<HTMLDialogElement>(null);
  const [choice, select] = useState(0);
  const [message, report] = useState("");
  const prompt = prompts[choice];

  function open(index: number) {
    select(index);
    report("");
    dialog.current?.showModal();
  }

  function finish(action: string) {
    dialog.current?.close();
    report(action === "Guest" ? "Continuing as guest. Your position is unchanged." :
      "Preview only. " + action + " would return you to “" + prompt.action + "”.");
  }

  function content(modal: boolean) {
    return <>
      <span className={s.seal}><LockKeyhole /></span>
      <h3 id={modal ? "prompt-title" : undefined}>{prompt.title}</h3>
      <p>{prompt.detail}</p>
      <div className={s.benefits}><span><Check /> Save games</span><span><Check /> Track progress</span></div>
      <button className={s.primary} onClick={() => finish("Sign up")}>Create free account</button>
      <button className={s.secondary} onClick={() => finish("Log in")}>Log in</button>
      <button className={s.skip} onClick={() => finish("Guest")}>Continue as guest</button>
    </>;
  }

  return <>
    <section id="login" aria-labelledby="login-title">
      <div className={s.heading}>
        <div><h2 id="login-title"><span>02</span> Login prompt</h2>
          <p>Choose an action to preview the message a guest would see.</p></div>
        <a href="#locked">Locked cards <ArrowDown /></a>
      </div>
      <div className={s.stage}>
        <div className={s.actions}>
          {prompts.map(({ icon: Icon, action }, i) =>
            <button key={action} aria-pressed={choice === i} onClick={() => { select(i); report(""); }}>
              <Icon />{action}
            </button>)}
          <button className={s.primary} onClick={() => open(choice)}>Open as dialog</button>
          <p>Preview only. No account will be created.</p>
        </div>
        <div className={s.prompt}>{content(false)}</div>
      </div>
    </section>
    <section id="locked" aria-labelledby="locked-title">
      <div className={s.heading}>
        <div><h2 id="locked-title"><span>03</span> Locked cards</h2>
          <p>Try each locked action to see its login prompt.</p></div>
        <a href="#experiments">Back up <ArrowUp /></a>
      </div>
      <div className={s.concepts}>
        <LockedPreview title="Game review" onUnlock={() => open(1)}>
          <small><ChartSpline /> Accuracy · 86.4%</small>
          <div className={s.chart}>
            {[35,42,38,54,46,72,64,31,23,48,57,52,72,86,81,94].map((height,i) =>
              <i key={i} style={{ height: height + "%" }} />)}
          </div>
          <ul className={s.lines}>
            <li>Best moves <b>18</b></li>
            <li>Missed chances <b>2</b></li>
          </ul>
        </LockedPreview>
        <LockedPreview title="More opening lines" onUnlock={() => open(2)}>
          <small><BookOpen /> Sicilian Defense</small>
          <ul className={s.lines}>
            {["Najdorf · Poisoned Pawn", "Dragon · Yugoslav Attack", "Accelerated Dragon", "Sveshnikov", "Scheveningen", "Kan"].map(line =>
              <li key={line}>{line}<ArrowRight /></li>)}
          </ul>
        </LockedPreview>
        <LockedPreview title="Ask Coach" onUnlock={() => open(3)}>
          <small><MessagesSquare /> Personal coaching</small>
          <div className={s.chat}>
            <p>Why was trading queens a mistake here?</p>
            <p>Your queen was putting pressure on the back rank. Look at the open file.</p>
            <p>Could I play Re1 instead?</p>
          </div>
        </LockedPreview>
      </div>
    </section>
    <dialog ref={dialog} className={s.prompt} aria-labelledby="prompt-title">
      <button className={s.closePrompt} aria-label="Close" onClick={() => dialog.current?.close()}><X /></button>
      {content(true)}
    </dialog>
    {message && <button role="status" className={s.notice} onClick={() => report("")}>{message} <X /></button>}
  </>;
}
