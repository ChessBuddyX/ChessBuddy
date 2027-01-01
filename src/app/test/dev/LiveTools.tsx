import { useEffect, useRef, useState } from "react";
import { Bell, Play, RotateCcw } from "lucide-react";
import { useConfirmation } from "@/app/components/ActionDialog";
import { roles, features, type Delivery, type LiveControls, type Overlay } from "@/lib/developer";
import { chapters, levels } from "@/app/components/puzzles/village";
import { noticeItems, noticeTitle, RewardCelebration } from "@/app/components/RewardCelebration";
import { bots } from "@/lib/bots";
import { medals } from "@/lib/botMastery";
import { presets, rewards, unlocked, type Mode, type Reward } from "./demo";
import s from "./console.module.css";

export type Choice = { items: Reward[]; mode?: Mode };
const deliveryLabels = { unread: "Mark as unread", popup: "Show achievement popup", animation: "Play unlock animation", sound: "Play sound" };
const defaults: Delivery = { sound: true, popup: true, animation: true, unread: true };

export function RewardDialog({ choice, live, close }: { choice: Choice; live: LiveControls; close: () => void }) {
  const { items, mode } = choice;
  const { view, run } = live;
  const [delivery, setDelivery] = useState(defaults);
  const [silent, setSilent] = useState(false);
  const [time, setTime] = useState("");
  const [preview, play] = useState(0);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = dialog.current;
    el?.showModal();
    return () => el?.close();
  }, []);
  const ids = items.map(item => item.id);
  const verb = mode === "Auto" ? "Restore automatic access" : mode ?? "Send notification";
  const includesAwards = items.some(i => i.category === "Cards" || i.category === "Badges");
  const canNotify = !mode || mode === "Unlock" && items.some(item => !unlocked(item, view.account));
  return <dialog ref={dialog} aria-label={verb} onCancel={close} className={s.dialog}>
    <form className={s.form} onSubmit={e => {
      e.preventDefault();
      const options = { ...delivery, popup: includesAwards && delivery.popup, at: time ? new Date(time).getTime() : undefined };
      if (mode) run({ action: "rewards", mode, ids, delivery: canNotify && !silent ? options : undefined });
      else run({ action: "send", ids, delivery: options });
      close();
    }}>
      <h2>{verb}</h2>
      <p>Destination · {view.target === "real" ? "My account" : "Simulated account"}</p>
      <RewardCelebration items={items} key={preview} sound={preview > 0 && delivery.sound} animation={preview > 0 && delivery.animation} />
      {canNotify && <div className={s.options}>
        {mode && <label><input type="checkbox" checked={silent} onChange={e => setSilent(e.target.checked)} />Silent unlock</label>}
        {!silent && <>
          {Object.entries(deliveryLabels).filter(([key]) => includesAwards || key === "unread").map(([key, label]) => <label key={key}>
            <input type="checkbox" checked={!!delivery[key as keyof Delivery]}
              onChange={e => setDelivery({ ...delivery, [key]: e.target.checked })} />{label}
          </label>)}
          <label>Deliver at (local time, optional)
            <input type="datetime-local" value={time} onChange={e => setTime(e.target.value)} />
          </label>
          <small>{mode ? "Only newly unlocked rewards will be sent." : "Sending again leaves ownership and dates unchanged."} Schedule up to 30 days ahead.</small>
        </>}
      </div>}
      <div className={s.actions}>
        {canNotify && !silent && <button type="button" className={s.secondary} onClick={() => play(preview + 1)}>Preview</button>}
        <button type="button" className={s.secondary} onClick={close}>Cancel</button>
        <button className={s.primary}>{mode === "Auto" ? "Restore" : verb}</button>
      </div>
    </form>
  </dialog>;
}

export function NotificationCenter({ view, run, choose }: LiveControls) {
  const [now, setNow] = useState(() => Date.now());
  const [filter, select] = useState("All");
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), view.cleared ? 250 : 1000);
    return () => clearInterval(timer);
  }, [view.cleared]);
  const status = (n: typeof view.notices[number]) => n.at > now ? "Scheduled" : n.unread ? "Unread" : "Read";
  const list = view.notices.filter(n => status(n) !== "Read" || now - (n.readAt ?? n.at) < 7 * 86400000);
  const matches = (name: string) => name === "All" ? list : list.filter(n => status(n) === name);
  const batch = view.cleared;
  return <section className={s.box}>
    <div className={s.actions}>
      <a className={s.primary} href="#bulk-actions"><Bell size={16}/>Choose rewards to send</a>
      <button className={s.secondary} onClick={() => run({ action: "notice", operation: "read" })}>Mark all as read</button>
      <button className={s.secondary} disabled={!matches("Read").length} onClick={() => run({ action: "notice", operation: "clear" })}>Clear all read</button>
    </div>
    <small>Read notifications expire after seven days. Clearing history keeps your rewards.</small>
    {batch && batch.until > now && <div role="status" className={s.actions}>
      {batch.notices.length} cleared
      <button className={s.secondary} onClick={() => run({ action: "notice", operation: "undo", id: batch.token })}>
        Undo ({Math.ceil((batch.until - now) / 1000)}s)
      </button>
    </div>}
    <div role="group" aria-label="Filter notifications" className={s.actions}>
      {["All", "Unread", "Read", "Scheduled"].map(name =>
        <button key={name} className={name === filter ? s.primary : s.secondary}
          aria-pressed={name === filter} onClick={() => select(name)}>{name} ({matches(name).length})</button>)}
    </div>
    {!matches(filter).length && <p>No notifications in this view.</p>}
    {matches(filter).map(n => {
      const items = noticeItems(n.ids);
      return <div className={s.setting + " " + s.wrap} key={n.id}>
        <div><strong>{noticeTitle(items)}</strong>
          <small>{status(n)} · {new Date(n.at).toLocaleString()}</small>
          {items.length > 1 && <details><summary>View items</summary>{items.map(i => <small key={i.id}>{i.category} · {i.name}</small>)}</details>}
        </div>
        <div className={s.actions}>
          <button className={s.secondary} disabled={items.some(i => !unlocked(i, view.account))} onClick={() => choose(items)}>Resend</button>
          {n.at <= now && <button className={s.secondary} onClick={() => run({ action: "notice", operation: n.unread ? "read" : "unread", id: n.id })}>
            Mark {n.unread ? "read" : "unread"}
          </button>}
          <button className={s.secondary} onClick={() => run({ action: "notice", operation: "clear", id: n.id })}>
            {n.at > now ? "Cancel scheduled" : "Delete"}
          </button>
        </div>
      </div>;
    })}
  </section>;
}

export function ProgressEditor({ page, view, run }: LiveControls & { page: string }) {
  const { account } = view;
  const [draft, edit] = useState(account);
  const [notify, setNotify] = useState(true);
  const { requestConfirmation, confirmation } = useConfirmation();
  const key = page === "Puzzle Village" ? "completed" : page === "Puzzle Rating" ? "rating" : "streak";
  const max = { completed: levels.length, rating: 3500, streak: 365 }[key];
  const mastery = page === "Bot Mastery";
  return <section className={s.box}>
    <h2>{page}</h2>
    {mastery ? <>
      <p>Choose how many badges to grant in order. The original game results are preserved.</p>
      {bots.map((bot, i) => <label key={bot.id} className={s.setting}>{bot.name}
        <select value={draft.mastery[i]} onChange={e => edit({ ...draft,
          mastery: draft.mastery.map((v, j) => j === i ? Number(e.target.value) : v) })}>
          <option value={0}>No badges</option>
          {medals.map((m, j) => <option key={m.name} value={j+1}>{j+1} · {m.name}</option>)}
        </select>
      </label>)}
    </> : <>
      <label className={s.slider}>
        <input type="range" aria-label={page} min={0} max={max} value={draft[key]}
          onChange={e => edit({ ...draft, [key]: Number(e.target.value) })} />
        <output>{draft[key]}</output>
      </label>
      {key === "completed" && <>
        <p>Levels are sequential. Choose the last completed level. Selecting it again resets that level.</p>
        <div className={s.actions}>{levels.map(level => <button className={level.number <= draft.completed ? s.primary : s.secondary}
          key={level.number} title={level.name} aria-pressed={level.number <= draft.completed}
          onClick={() => edit({ ...draft, completed: level.number === draft.completed ? level.number - 1 : level.number })}>{level.number}</button>)}</div>
        <div className={s.actions}>{chapters.map(c => <button className={s.secondary} key={c.number}
          onClick={() => edit({ ...draft, completed: c.last })}>Finish chapter {c.number}</button>)}</div>
      </>}
      <button className={s.secondary} onClick={() => edit({ ...draft, [key]: 0 })}>Set to zero</button>
    </>}
    <label className={s.check}><input type="checkbox" checked={notify} onChange={e => setNotify(e.target.checked)} />Notify for newly earned rewards</label>
    <div className={s.actions}>
      <button className={s.primary} onClick={() => {
        const reduced = mastery ? draft.mastery.some((v, i) => v < account.mastery[i]) : draft[key] < account[key];
        const apply = () => run({ action: "edit",
          patch: mastery ? { mastery: draft.mastery } : { [key]: draft[key] }, delivery: notify ? defaults : undefined });
        if (!reduced) return apply();
        requestConfirmation({
          title: "Reduce progress?", subject: view.username + " · " + page,
          message: "This reduces the displayed progress. Earned records will stay intact.",
          action: "Reduce", danger: true, onConfirm: apply,
        });
      }}>Apply progression</button>
      <button className={s.secondary} onClick={() => run({ action: "restoreProgress" })}>Restore earned progression</button>
    </div>
    {confirmation}
  </section>;
}

export function WorkspaceTools({ page, view, run, switchTarget }: LiveControls & { page: string; switchTarget: () => void }) {
  const { account, settings, username } = view;
  const [role, setRole] = useState<typeof roles[number]>(roles.find(item => item === view.simulating) ?? "User");
  const [title, setTitle] = useState(account.title);
  const [color, setColor] = useState(account.color);
  const edit = (patch: Overlay) => run({ action: "edit", patch });
  if (page === "Account Simulation") return <section className={s.box}>
    <h2>Simulated account</h2>
    <p>Use the Simulation workspace to prepare rewards, progress and notifications. Starting switches all tabs in this browser to a separate practice player until exit or verification expiry.</p>
    {view.target === "real" ? <button className={s.primary} onClick={switchTarget}>Select simulation workspace</button> : <>
      <label className={s.setting}>View account as
        <select value={role} onChange={e => setRole(roles.find(r => r === e.target.value) ?? "User")}>
          {roles.map(name => <option key={name}>{name}</option>)}
        </select>
      </label>
      <p>Guest uses temporary data. User and Member have full player access. Dev preview never grants new privileges.</p>
      <button className={s.primary} onClick={() => run({ action: "start", role })}><Play size={16} />Start simulation</button>
    </>}
  </section>;
  if (page === "Dev Cosmetics") return <section className={s.box}>
    <div><h2 style={{ color }}>{username}</h2><p>{title || account.role}</p></div>
    <label className={s.setting}>Profile title<input value={title} maxLength={32} onChange={e => setTitle(e.target.value)} /></label>
    <label className={s.setting}>Username color<input type="color" value={color} onChange={e => setColor(e.target.value)} /></label>
    <div className={s.actions}>
      <button className={s.primary} onClick={() => edit({ title, color })}>Apply to profile</button>
      <button className={s.secondary} onClick={() => run({ action: "restoreAppearance" })}>Restore defaults</button>
    </div>
  </section>;
  if (page === "Feature Flags") return <section className={s.box}>
    <h2>Account preferences</h2>
    {features.map((feature, i) => {
      const on = account.flags.includes(feature);
      return <div className={s.setting} key={feature}>
        <div>{feature}<small>{["Longer piece movement", "Longer coaching explanations", "Preview all chapter themes in Settings"][i]}</small></div>
        <button className={s.secondary} role="switch" aria-label={feature} aria-checked={on}
          onClick={() => edit({ flags: on ? account.flags.filter(f => f !== feature) : [...account.flags, feature] })}>{on ? "On" : "Off"}</button>
      </div>;
    })}
    <button className={s.secondary} onClick={() => edit({ flags: [] })}>Restore defaults</button>
  </section>;
  if (page === "Save States") return <section className={s.box}>
    <h2>Snapshots · {view.snapshots.length} / 20</h2>
    {view.snapshots.map(snapshot => <div key={snapshot.id} className={s.setting + " " + s.wrap}>
      <strong>{snapshot.name}</strong>
      <div className={s.actions}>
        <button className={s.secondary} onClick={() => run({ action: "restore", id: snapshot.id })}>Restore</button>
        <button className={s.secondary} onClick={() => run({ action: "delete", id: snapshot.id })}>Delete</button>
      </div>
    </div>)}
    <h2>Presets</h2>
    <div className={s.actions}>{Object.keys(presets).map(name => <button key={name} className={s.secondary}
      onClick={() => run({ action: "preset", name })}>{name}</button>)}</div>
  </section>;
  const report = JSON.stringify({ username, settings, natural: view.natural, account, earnedAt: view.earnedAt,
    notifications: view.notices, ownership: rewards.map(item => ({ id: item.id, name: item.name, requirement: item.requirement, unlocked: unlocked(item, account) })) }, null, 2);
  return <section className={s.box}>
    <div className={s.actions}>
      <a className={s.primary} download="developer-state.json" href={"data:application/json;charset=utf-8," + encodeURIComponent(report)}>Export JSON</a>
      <button className={s.secondary} onClick={() => run({ action: "clearOverrides" })}>Clear overrides</button>
      <button className={s.secondary} onClick={() => run({ action: "reset" })}>Reset developer changes</button>
      <button className={s.secondary} disabled={!view.backup} onClick={() => run({ action: "rollback" })}><RotateCcw size={16} />Undo last change</button>
    </div>
    <pre className={s.json}>{report}</pre>
  </section>;
}
