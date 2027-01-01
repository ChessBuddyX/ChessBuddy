"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Camera, Check, ChevronRight, Menu, PanelLeft, RotateCcw, Search, SquareTerminal, X } from "lucide-react";
import { flushSync } from "react-dom";
import { MatrixBackground, SignalPanel, reveal, terminalIcons } from "./TerminalEffects";
import fx from "./effects.module.css";
import { Buddy } from "@/app/components/ToTChat";
import { initialAccount, type Account } from "./demo";
import { href, Navigation, ToolSearch, useDestination } from "./navigation";
import { Catalog, Overview } from "./Rewards";
import { Progression, Tools } from "./Tools";
import s from "./console.module.css";

const descriptions: Record<string, string> = {
  Overview: "Changes apply only to the demo account and reset on refresh.",
  "Unlock Manager": "Choose Auto to follow progression, or force an item to unlock or lock.",
  Progression: "Adjust the demo account’s progress to test automatic rewards.",
  Achievements: "Grant or revoke rewards and preview unread notifications.",
  "Animation Playground": "Replay a reward or reaction without changing your collection.",
  "Chess Sandbox": "Preview a board position from a FEN string.",
  "AI & Buddies": "Compare buddy reactions using sample coaching messages.",
  "Account Simulation": "Preview the profile with a different role. Your permissions stay the same.",
  "Feature Flags": "These switches are stored in demo snapshots only.",
  "Dev Cosmetics": "Customize the demo profile.",
  "Save States": "Restore an account preset or a snapshot from this session. Refreshing clears saved states.",
  "Developer Utilities": "Inspect the local demo state and reset reward overrides.",
};

type Modal = "Search tools" | "Navigation" | "Save state" | "Reset demo";

export default function ConsoleLab({ users }: { users?: ReactNode }) {
  const { section, page } = useDestination(!!users);
  const [account, setAccount] = useState(initialAccount);
  const [saved, setSaved] = useState<{ name: string; account: Account }[]>([]);
  const [collapsed, setCollapsed] = useState(false);
  const [hackerMode, setHackerMode] = useState(false);
  const switchRef = useRef<HTMLButtonElement>(null);
  const [modal, setModal] = useState<Modal | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const [notice, setNotice] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const close = () => setModal(null);

  useEffect(() => {
    function shortcut(event: KeyboardEvent) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setModal(current => current ? null : "Search tools");
      }
    }
    document.addEventListener("keydown", shortcut);
    return () => {
      document.removeEventListener("keydown", shortcut);
      clearTimeout(timer.current);
    };
  }, []);

  useEffect(() => {
    const element = dialog.current;
    if (modal) element?.showModal();
    return () => element?.close();
  }, [modal]);

  useEffect(() => { window.scrollTo(0, 0); }, [page]);

  function announce(message: string) {
    setNotice(message);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setNotice(""), 2500);
  }
  function update(patch: Partial<Account>, message?: string) {
    setAccount(current => ({ ...current, ...patch }));
    if (message) announce(message);
  }

  const demo = { account, update };
  const icons = hackerMode ? terminalIcons : undefined;
  const navigation = { current: section.name, page, icons };
  const saving = modal === "Save state";
  return <div className={s.console + " " + fx.lab} data-collapsed={collapsed} data-hacker={hackerMode}>
    {hackerMode && <MatrixBackground />}
    <aside className={s.side}><Navigation key={section.name} {...navigation} /></aside>
    <div className={s.surface}>
      <header className={s.bar}>
        <button className={s.desktopToggle} aria-label="Toggle sidebar" aria-expanded={!collapsed}
          onClick={() => setCollapsed(!collapsed)}><PanelLeft size={19} /></button>
        <button className={s.mobileToggle} aria-label="Open navigation" onClick={() => setModal("Navigation")}><Menu size={21} /></button>
        <span className={s.separator} />
        <a href={href("Overview", !!users)} className={s.crumb}><span>Developer </span>Console</a>
        <ChevronRight className={s.trail} size={15} />
        <strong className={s.trail}>{section.name}</strong>
        <button className={s.search} onClick={() => setModal("Search tools")} aria-label="Search tools">
          <Search size={16} /><span>Search tools…</span><kbd>Ctrl K</kbd>
        </button>
        <button ref={switchRef} type="button" className={s.hackerToggle + " " + fx.switchButton} role="switch" aria-label="Hacker mode"
          aria-checked={hackerMode} onClick={() => {
            if (hackerMode) setHackerMode(false);
            else reveal(switchRef.current, () => flushSync(() => setHackerMode(true)));
          }}>
          <SquareTerminal size={17} aria-hidden />
          <span aria-hidden />
        </button>
        <span className={s.demo}>Demo mode</span>
        <a href={href("Account Simulation", !!users)} className={s.avatar} aria-label="Demo profile" title={account.role + " view"}>
          <Buddy name="Jade Ronin" mood="idle" />
        </a>
      </header>

      <main className={s.main}>
        {users ?? <>
          <div className={s.heading}>
            <div>
              <h1>{section.name}</h1>
              <p>{descriptions[section.name]}</p>
            </div>
            <div className={s.actions}>
              <button className={s.secondary} onClick={() => setModal("Reset demo")}><RotateCcw size={16} /> Reset demo</button>
              <button className={s.primary} onClick={() => setModal("Save state")}><Camera size={17} /> Save state</button>
            </div>
          </div>
          {hackerMode && <SignalPanel account={account} page={page} />}
          {section.children.length > 0 && <nav aria-label={section.name} className={s.tabs}>
            {section.children.map(child => <a key={child} href={href(child)}
              aria-current={page === child ? "page" : undefined}>{child}</a>)}
          </nav>}
          {page === "Overview" ? <Overview {...demo} icons={icons} />
            : section.name === "Progression" ? <Progression {...demo} page={page} />
            : section.children.length ? <Catalog key={page} {...demo} page={page} />
            : <Tools page={page} saved={saved} {...demo} />}
        </>}
      </main>
    </div>

    {modal && <dialog ref={dialog} aria-label={modal} className={s.dialog} data-drawer={modal === "Navigation"}
      onCancel={close} onClick={event => { if (event.target === event.currentTarget) close(); }}>
      {modal === "Navigation" ? <Navigation {...navigation} close={close} />
        : modal === "Search tools" ? <ToolSearch close={close} fromUsers={!!users} />
        : <form className={s.form} onSubmit={event => {
          event.preventDefault();
          if (saving) {
            const name = String(new FormData(event.currentTarget).get("name")).trim();
            setSaved([{ name, account }, ...saved]);
            announce("Snapshot saved in Save States");
          } else update(initialAccount, "Demo account reset");
          close();
        }}>
          <h2>{modal}</h2>
          {saving ? <label>Snapshot name
            <input name="name" required pattern=".*\S.*" maxLength={45} defaultValue={"Snapshot " + (saved.length + 1)} />
          </label> : <p>Restore the starting demo account? Saved snapshots will stay available until you refresh.</p>}
          <div className={s.actions}>
            <button type="button" className={s.secondary} onClick={close}>Cancel</button>
            <button className={s.primary}>{modal}</button>
          </div>
        </form>}
    </dialog>}
    {notice && <div role="status" className={s.toast}><Check size={16} />{notice}
      <button aria-label="Dismiss" onClick={() => setNotice("")}><X size={15} /></button></div>}
  </div>;
}
