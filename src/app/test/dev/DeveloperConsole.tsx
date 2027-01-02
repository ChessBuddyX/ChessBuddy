"use client";

import { apiFetch } from "@/app/clientRequests";
import { useEffect, useRef, useState } from "react";
import { Camera, Check, ChevronRight, Menu, PanelLeft, RotateCcw, Search, SquareTerminal, X } from "lucide-react";
import { flushSync } from "react-dom";
import { MatrixBackground, SignalPanel, reveal, terminalIcons } from "./TerminalEffects";
import fx from "./effects.module.css";
import { Buddy } from "@/app/components/ToTChat";
import { useConfirmation } from "@/app/components/ActionDialog";
import { notifyScopeChange } from "@/app/components/DeveloperEntry";
import { simulationKey } from "@/app/playerStorage";
import LiveUsers from "@/app/dev/users/LiveUsers";
import type { Command, Target, View, LiveControls } from "@/lib/developer";
import { RewardDialog, ProgressEditor, NotificationCenter, WorkspaceTools, type Choice } from "./LiveTools";
import { href, Navigation, ToolSearch, useDestination } from "./navigation";
import { Catalog, Overview } from "./Rewards";
import { Tools } from "./Tools";
import s from "./console.module.css";

const descriptions: Record<string, string> = {
  Overview: "Changes are saved to the selected account. Auto follows earned progress.",
  "Unlock Manager": "Choose Auto to follow progression, or force an item to unlock or lock.",
  Progression: "Set progression overrides without deleting actual solves or game results.",
  Achievements: "Grant or revoke rewards and preview unread notifications.",
  "Animation Playground": "Replay a reward or reaction without changing your collection.",
  "Chess Sandbox": "Preview a board position from a FEN string.",
  "AI & Buddies": "Compare buddy reactions using sample coaching messages.",
  "Account Simulation": "Test a separate player across ChessBuddy.",
  "Feature Flags": "Enable experimental options for this account.",
  "Dev Cosmetics": "Preview and apply profile styling.",
  "Save States": "Save progress, overrides, flags and cosmetics. Game records and notification history stay separate.",
  "Developer Utilities": "Inspect ownership and restore previous developer changes.",
  "Notification Center": "Review deliveries, resend rewards or cancel a scheduled notification.",
};

type Modal = "Search tools" | "Navigation" | "Save state";

const endpoint = "/api/dev/workspace";
export default function DeveloperConsole({ lock, users = false }: { lock: () => void; users?: boolean }) {
  const { section, page } = useDestination(users);
  const [target, setTarget] = useState<Target>(simulationKey ? "simulation" : "real");
  const [view, setView] = useState<View>();
  const [loadingError, setLoadingError] = useState("");
  const [busy, setBusy] = useState(false);
  const { requestConfirmation, confirmation } = useConfirmation();
  const [choice, setChoice] = useState<Choice>();
  const [version, refresh] = useState(0);
  const lastRead = useRef(0);
  useEffect(() => {
    if (users) return;
    lastRead.current = Infinity;
    const controller = new AbortController();
    apiFetch(endpoint + "?target=" + target, { cache: "no-store", signal: controller.signal })
      .then(async response => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.message);
        if (!controller.signal.aborted) {
          setView(previous => previous && previous.target === data.target && previous.revision > data.revision ? previous : data);
          setLoadingError("");
        }
      }).catch(error => {
        if (!controller.signal.aborted) setLoadingError(error.message || "Unable to load the account.");
      }).finally(() => {
        if (!controller.signal.aborted) lastRead.current = Date.now();
      });
    return () => controller.abort();
  }, [target, version, users]);
  useEffect(() => {
    if (busy || users) return;
    const reload = () => refresh(n => n + 1);
    const onFocus = () => { if (Date.now() - lastRead.current >= 5000) reload(); };
    const channel = typeof BroadcastChannel === "undefined" ? null : new BroadcastChannel("cb-rewards");
    if (channel) channel.onmessage = reload;
    window.addEventListener("focus", onFocus);
    const timer = page === "Notification Center" ? setInterval(reload, 60000) : undefined;
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", onFocus);
      channel?.close();
    };
  }, [busy, page, users]);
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
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k" && !document.querySelector("dialog[open][data-action-dialog]")) {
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
  function run(command: Command) {
    if (busy || !view || view.target !== target) return;
    const destructive = ["restore", "preset", "rollback", "reset", "delete", "clearOverrides", "restoreProgress", "restoreAppearance"].includes(command.action);
    if (destructive) {
      const summary = command.action === "reset" ? "Remove all developer settings, overrides and notifications"
        : command.action === "delete" ? "Permanently delete this snapshot"
        : command.action === "preset" ? "Replace the current settings with " + command.name
        : command.action === "restore" ? "Replace the current settings with this snapshot"
        : command.action === "rollback" ? "Undo the last developer change"
        : command.action === "restoreAppearance" ? "Remove profile styling"
        : command.action === "restoreProgress" ? "Remove all progression overrides"
        : "Remove all forced unlocks and locks";
      return requestConfirmation({
        title: command.action === "delete" ? "Delete snapshot?" : "Apply changes?",
        subject: view.username + (target === "real" ? " · Real account" : " · Simulation"),
        message: summary + "?", danger: true, action: command.action === "delete" ? "Delete" : "Apply",
        onConfirm: () => void execute(command, view),
      });
    }
    void execute(command, view);
  }
  async function execute(command: Command, view: View) {
    setBusy(true);
    try {
      const response = await apiFetch(endpoint, { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ command, target, revision: view.revision }) });
      const data = await response.json();
      if (!response.ok) {
        if (response.status === 409) refresh(n => n + 1);
        throw new Error(data.message || "Could not save.");
      }
      if (command.action === "start") {
        notifyScopeChange();
        window.location.replace("/dashboard");
        return;
      }
      setView(data);
      if (typeof BroadcastChannel !== "undefined") {
        const channel = new BroadcastChannel("cb-rewards");
        channel.postMessage("refresh");
        channel.close();
      }
      announce(command.action === "send" ? "Notification saved" : "Saved to " + view.username);
    } catch (error) { announce(error instanceof Error ? error.message : "Unable to save."); }
    finally { setBusy(false); }
  }
  if (!users && (!view || view.target !== target || loadingError)) return <main className="m-auto grid gap-4 p-6 text-center">
    <p role="status">{loadingError || "Loading developer workspace..."}</p>
    {loadingError && <button onClick={() => refresh(n => n + 1)}>Retry</button>}
    <button onClick={lock}>Lock and exit</button>
  </main>;
  const icons = hackerMode ? terminalIcons : undefined;
  const navigation = { current: section.name, page, lock, icons };
  const center = page === "Notification Center" || page === "Notifications";
  let workspace, rewardDialog;
  if (view && !users) {
    const account = view.account;
    const live: LiveControls = { view, run, choose: (items, mode) => setChoice({ items, mode }) };
    const props = { account, live, update: () => {} };
    rewardDialog = choice && <RewardDialog choice={choice} live={live} close={() => setChoice(undefined)} />;
    workspace = <>
      <div className={s.heading}>
        <div>
          <h1>{center ? "Notification Center" : section.name}</h1>
          <p>{descriptions[section.name]}</p>
        </div>
        <div className={s.actions}>
          <select aria-label="Editing account" disabled={!!view.simulating} value={target}
            onChange={e => setTarget(e.target.value as Target)}>
            <option value="real">My account</option><option value="simulation">Simulation</option>
          </select>
          <button className={s.secondary} aria-label="Reload account" onClick={() => refresh(n => n + 1)}><RotateCcw size={16} /></button>
          <button className={s.primary} onClick={() => setModal("Save state")}><Camera size={17} /> Save state</button>
        </div>
      </div>
      {hackerMode && <SignalPanel account={{ ...account, unread: view.notices.filter(n => n.unread).map(n => n.id) }} page={page} live />}
      {section.children.length > 0 && <nav aria-label={section.name} className={s.tabs}>
        {section.children.filter(child => child !== "Notifications").map(child => <a key={child} href={href(child)}
          aria-current={page === child ? "page" : undefined}>{child}</a>)}
      </nav>}
      <div className={s.scope}>
        <strong>{target === "real" ? "My account" : "Simulation"} / {view.username}</strong>
        {busy ? "Saving..." : target === "real" || view.simulating ? <a href="/dashboard">Open dashboard</a> : <a href="#account-simulation">Start simulation</a>}
      </div>
      {center ? <NotificationCenter {...live} />
        : page === "Overview" ? <Overview {...props} icons={icons} />
        : section.name === "Progression" ? <ProgressEditor key={page + view.revision} {...live} page={page} />
        : section.children.length ? <Catalog key={page} {...props} page={page} />
        : ["Animation Playground", "AI & Buddies", "Chess Sandbox"].includes(page) ? <Tools page={page} saved={[]} {...props} />
        : <WorkspaceTools key={page + view.revision} page={page} {...live} switchTarget={() => setTarget("simulation")} />}
      {page === "Developer Utilities" && <AccessHistory key={view.revision} />}
    </>;
  }
  return <div className={s.console + " " + fx.lab} data-collapsed={collapsed} data-hacker={hackerMode}>
    {hackerMode && <MatrixBackground />}
    <aside className={s.side}><Navigation key={section.name} {...navigation} /></aside>
    <div className={s.surface}>
      <header className={s.bar}>
        <button className={s.desktopToggle} aria-label="Toggle sidebar" aria-expanded={!collapsed}
          onClick={() => setCollapsed(!collapsed)}><PanelLeft size={19} /></button>
        <button className={s.mobileToggle} aria-label="Open navigation" onClick={() => setModal("Navigation")}><Menu size={21} /></button>
        <span className={s.separator} />
        <a href={href("Overview", users, true)} className={s.crumb}><span>Developer </span>Console</a>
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
        <span className={s.demo}>{view?.simulating || "Verified"}</span>
        <a href={href("Account Simulation", users, true)} className={s.avatar} aria-label="Account simulation" title={view ? view.account.role + " view" : "Account simulation"}>
          <Buddy name="Jade Ronin" mood="idle" />
        </a>
      </header>

      <main className={s.main} inert={busy} aria-busy={busy}>
        {users ? <LiveUsers /> : workspace}
      </main>
    </div>

    {confirmation}
    {rewardDialog}
    {modal && <dialog ref={dialog} aria-label={modal} className={s.dialog} data-drawer={modal === "Navigation"}
      onCancel={close} onClick={event => { if (event.target === event.currentTarget) close(); }}>
      {modal === "Navigation" ? <Navigation {...navigation} close={close} />
        : modal === "Search tools" ? <ToolSearch live fromUsers={users} close={close} />
        : <form className={s.form} onSubmit={event => {
          event.preventDefault();
          run({ action: "save", name: String(new FormData(event.currentTarget).get("name")).trim() });
          close();
        }}>
          <h2>{modal}</h2>
          <label>Snapshot name
            <input name="name" required maxLength={45} defaultValue={"Snapshot " + ((view?.snapshots.length ?? 0) + 1)} />
          </label>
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

function AccessHistory() {
  const [events, setEvents] = useState<{ at: string; action: string }[]>();
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    apiFetch("/api/dev/activity", { cache: "no-store", signal: controller.signal })
      .then(response => {
        if (!response.ok) throw new Error();
        return response.json();
      })
      .then(data => setEvents(data.events))
      .catch(() => { if (!controller.signal.aborted) setFailed(true); });
    return () => controller.abort();
  }, []);
  return <section className={s.box}>
    <h2>Developer access history</h2>
    {failed ? <p role="alert">Access history unavailable. Verify your session again.</p>
      : !events ? <p role="status">Loading history…</p> : events.map(({ at, action }, i) =>
        <div key={i} className={s.setting}><span>{action}</span>
          <small>{new Date(at).toLocaleString()}</small></div>)}
  </section>;
}
