"use client";

import { memo, useCallback, useEffect, useRef, useState } from "react";
import {
  Activity, Check, ChevronLeft, ChevronRight, CodeXml, Download, Pause, Play, RefreshCw,
  Radio, Search, ShieldCheck, UserRound, UserRoundPlus, Users, X,
} from "lucide-react";
import { isDeveloper, userRoles, type DeveloperRole, type UserRole } from "@/types/user";
import { useConfirmation } from "@/app/components/ActionDialog";
import Avatar from "../../Avatar";
import {
  areas, labels, pageSize, sorts, statuses, type Directory, type DirectoryAccount as Account, type Filters,
} from "@/lib/userDirectory";
import c from "../console.module.css";
import s from "./users.module.css";

const icons = { user: UserRound, member: UserRound, dev: CodeXml, admin: ShieldCheck };
const date = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
const number = new Intl.NumberFormat("en-US");
const online = (a: Account) => a.area !== "Offline";

function lastSeen(a: Account, now: number) {
  if (online(a)) return "Now";
  if (a.seen === null) return "Unknown";
  const minutes = Math.floor((now - a.seen) / 60000);
  if (minutes < 1) return "Just now";
  if (minutes < 60) return minutes + "m ago";
  if (minutes < 1440) return Math.floor(minutes / 60) + "h ago";
  return Math.floor(minutes / 1440) + "d ago";
}

function Identity({ account, owner }: { account: Account; owner: string }) {
  const id = account.id.length > 10 ? "…" + account.id.slice(-8) : account.id;
  return <span className={s.identity}>
    <Avatar i={parseInt(account.id.slice(-5), 16)} />
    <span><strong>{account.username}</strong><small title={account.id}>{id}{account.id === owner && " · You"}</small></span>
  </span>;
}

function Role({ role }: { role: UserRole }) {
  const Icon = icons[role];
  return <span className={s.role} data-role={role}><Icon size={14} />{labels[role]}</span>;
}

function Presence({ account }: { account: Account }) {
  return <span className={s.presence} data-online={online(account)}>{account.area}</span>;
}

const DirectoryRows = memo(function DirectoryRows({ rows, owner, now, live, open }: {
  rows: Directory["rows"]; owner: string; now: number; live: boolean; open: (id: string) => void;
}) {
  return <tbody>
    {rows.map(a => <tr key={a.id}>
      <td><button aria-label={"View " + a.username} onClick={() => open(a.id)}><Identity account={a} owner={owner} /></button></td>
      <td><Role role={a.role} /></td>
      <td><Presence account={a} /></td>
      <td>{number.format(a.rating)}</td><td>{date.format(a.joined)}</td>
      {!live && <td>{lastSeen(a, now)}</td>}
      <td><ChevronRight size={16} /></td>
    </tr>)}
  </tbody>;
});

function Profile({ account, now, admin, owner, close, save, busy, pending, error, preview }: {
  owner: string; busy: boolean; pending?: boolean; error: string; preview: boolean;
  account: Account; now: number; admin: boolean; close: () => void; save: (role: UserRole) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [role, select] = useState(account.role);
  const { requestConfirmation, confirmation } = useConfirmation();
  function changeRole() {
    if (busy || role === account.role) return;
    if (preview) return save(role);
    const effect = isDeveloper(account.role)
      ? "This ends their developer session and any simulation." +
        (isDeveloper(role) ? "" : " It also removes their developer passkey registration.")
      : isDeveloper(role) ? "They’ll need to enroll a passkey to open the developer console." : "This changes their real account.";
    requestConfirmation({
      title: "Change role?", icon: ShieldCheck, subject: account.username,
      message: "Change from " + labels[account.role] + " to " + labels[role] + "? " + effect,
      action: "Change role", onConfirm: () => save(role),
    });
  }
  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return <dialog ref={dialog} className={c.dialog} aria-label={account.username + " profile"}
    onCancel={close} onClick={e => { if (e.target === e.currentTarget) close(); }}>
    <div className={c.form}>
      <div className={s.line}>
        <Identity account={account} owner={owner} />
        <button onClick={close} className={c.iconButton} aria-label="Close profile"><X size={19} /></button>
      </div>
      <div className={s.details}>
        <div className={s.line}><Role role={account.role} /><Presence account={account} /></div>
        {account.id.length > 10 && <p>User ID · {account.id}</p>}
        {admin && <p>{account.email}</p>}
        <p>Joined {date.format(account.joined)} · Last seen {lastSeen(account, now).toLowerCase()}</p>
      </div>
      <dl className={s.facts}>
        <div><dt>Puzzle rating</dt><dd>{number.format(account.rating)}</dd></div>
        <div><dt>Puzzles solved</dt><dd>{account.solved}</dd></div>
        <div><dt>Levels completed</dt><dd>{account.levels}</dd></div>
        <div><dt>Saved games</dt><dd>{account.games}</dd></div>
      </dl>
      {admin && account.id !== owner ? <form className={s.editor} onSubmit={e => {
        e.preventDefault();
        changeRole();
      }}>
        <label>Account role
          <select value={role} onChange={e => select(e.target.value as UserRole)}>
            {userRoles.map(key => <option value={key} key={key}>{labels[key]}</option>)}
          </select>
        </label>
        <button className={c.primary} disabled={busy || pending || role === account.role}>
          {busy ? "Saving…" : pending ? "Refreshing…" : "Change role"}
        </button>
      </form> : <p>{admin ? "You can’t change your own role." : "Read-only profile"}</p>}
      {error && <p role="alert" className={s.error}>{error}</p>}
    </div>
    {confirmation}
  </dialog>;
}

type Props = {
  data: Directory;
  filters: Filters;
  setFilters: (filters: Filters) => void;
  save: (account: Account, role: UserRole) => Promise<void>;
  exportRows: () => Promise<Blob>;
  pending?: boolean;
  refresh?: () => void;
  preview?: {
    paused: boolean;
    setPaused: (value: boolean) => void;
    setViewer: (viewer: DeveloperRole) => void;
  };
};

export default function DirectoryView({ data, filters, setFilters, preview, refresh, pending, save, exportRows }: Props) {
  const { now, viewer, owner, rows, count } = data;
  const { live, query, role, status, sort, page } = filters;
  const [selected, setSelected] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const openAccount = useCallback((id: string) => {
    setSelected(id);
    setError("");
  }, []);
  const admin = viewer === "admin";
  const current = rows.find(a => a.id === selected);
  const metrics = [
    ["Total users", data.total, Users, "var(--purple)", ""],
    ["Online now", data.online, Radio, "var(--green)", "Online"],
    ["Active in 24h", data.recent, Activity, "var(--primary)", "Active in 24h"],
    ["New in 7 days", data.joined, UserRoundPlus, "var(--flame)", "New in 7 days"],
  ] as const;
  const pages = Math.max(1, Math.ceil(count / pageSize));
  const index = Math.min(pages - 1, page);
  const offset = index * pageSize;
  const filtered = query || role || status;

  function update(change: Partial<Filters>) {
    const next = { ...filters, page: 0, ...change };
    if ((Object.keys(next) as (keyof Filters)[]).some(key => next[key] !== filters[key])) setFilters(next);
    setError("");
    setSelected("");
    setNotice("");
  }

  function reset(status = "", activity = live) {
    update({ query: "", role: "", status, live: activity });
  }

  async function exportCsv() {
    if (!admin || busy) return;
    setBusy(true);
    setError("");
    try {
      const file = await exportRows();
      const link = document.createElement("a");
      link.href = URL.createObjectURL(file);
      link.download = preview ? "chessbuddy-sample-users.csv" : "chessbuddy-users.csv";
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not export users.");
    } finally { setBusy(false); }
  }

  async function change(account: Account, role: UserRole) {
    if (!admin || busy || pending || owner === account.id) return;
    setBusy(true);
    setError("");
    try {
      await save(account, role);
      setSelected("");
      setNotice(account.username + " changed from " + labels[account.role] + " to " + labels[role] + ".");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not change role.");
    } finally { setBusy(false); }
  }

  return <>
    <div className={c.heading + " " + s.heading}>
      <div><h1>Users</h1><p>{preview ? "Sample accounts and simulated activity. Changes reset on reload."
        : "Real accounts · Online means active in the last 90 seconds."}</p></div>
      <div className={c.actions}>
        {preview ? <label className={s.viewer}>View as
          <select aria-label="Preview role" value={viewer} onChange={e => {
            preview.setViewer(e.target.value as DeveloperRole);
            reset();
          }}>
            <option value="dev">Dev</option><option value="admin">Admin</option>
          </select>
        </label> : <button className={c.secondary} disabled={pending} onClick={refresh}>
          <RefreshCw size={15} />{pending ? "Updating…" : "Refresh"}
        </button>}
        {admin && !live && <button className={c.primary} onClick={exportCsv} disabled={!count || busy || pending}
          title={"Export all " + count + " matching accounts"}><Download size={16} />Export CSV</button>}
      </div>
    </div>
    <section className={s.metrics} aria-label="User totals">
      {metrics.map(([label, value, Icon, color, filter]) =>
        <button className={c.panel} key={label} onClick={() => reset(filter, false)}>
          <span style={{ color }}><Icon size={20} /></span>
          <span>{label}<strong>{number.format(value)}</strong></span>
        </button>)}
    </section>
    <div className={s.tabs}>
      <button aria-pressed={!live} onClick={() => reset("", false)}><Users size={16} />Directory</button>
      <button aria-pressed={live} onClick={() => reset("", true)}><Radio size={17} />Live activity
        <span>{data.online}</span></button>
    </div>
    {live && <section className={s.activity} aria-label="Activity by feature">
      <div className={s.line}>
        <h2>Online by feature</h2>
        {preview ? <button className={c.secondary} onClick={() => preview.setPaused(!preview.paused)}>
          {preview.paused ? <Play size={14} /> : <Pause size={14} />}{preview.paused ? "Resume" : "Pause"} simulation
        </button> : <small>Updates every 15 seconds</small>}
      </div>
      <div className={s.areas}>
        {areas.map(area => <button key={area} aria-pressed={area === status}
          onClick={() => update({ status: area === status ? "" : area })}>
          {area}<strong>{data.byArea[area] ?? 0}</strong>
        </button>)}
      </div>
    </section>}
    {error && !current && <p role="alert" className={s.error}>{error}</p>}
    {notice && <div role="status" className={s.notice}><Check size={16} />{notice}
      <button aria-label="Dismiss" onClick={() => setNotice("")}><X size={15} /></button></div>}
    <section className={c.panel} aria-label={live ? "Online users" : "User directory"}>
      <div className={s.tools}>
        <label className={c.find + " " + s.search}><Search size={17} />
          <input type="search" maxLength={254} aria-label="Search users" placeholder={admin ? "Search username, email or ID" : "Search username or ID"}
            value={query} onChange={e => update({ query: e.target.value })} />
        </label>
        <select aria-label="Filter by role" value={role} onChange={e => update({ role: e.target.value })}>
          <option value="">All roles</option>
          {userRoles.filter(key => admin || key !== "admin").map(key => <option key={key} value={key}>{labels[key]}</option>)}
        </select>
        {!live && <select aria-label="Filter by status" value={status} onChange={e => update({ status: e.target.value })}>
          <option value="">All statuses</option>
          {statuses.map(name => <option key={name}>{name}</option>)}
        </select>}
        <select aria-label="Sort users" value={sort} onChange={e => update({ sort: e.target.value })}>
          {sorts.map(name => <option key={name}>{name}</option>)}
        </select>
        {filtered && <button className={s.clear} onClick={() => reset()}>Clear filters</button>}
      </div>
      <table className={s.table} aria-busy={!!pending} inert={!!pending || busy}>
        <thead><tr>
          <th>User</th><th>Role</th><th>Activity</th><th>Puzzle rating</th><th>Joined</th>
          {!live && <th>Last seen</th>}<th aria-label="Profile" />
        </tr></thead>
        <DirectoryRows rows={rows} owner={owner} now={now} live={live} open={openAccount} />
      </table>
      {!count && <p className={s.empty}>{filtered ? "No matching users." : "No users online."}</p>}
      <footer className={s.footer}>
        <span>{count ? offset + 1 + "–" + Math.min(offset + pageSize, count) + " of " : ""}
          {count} {count === 1 ? "user" : "users"}</span>
        <button className={c.secondary} aria-label="Previous page" disabled={!index} onClick={() => update({ page: index - 1 })}><ChevronLeft size={16} /></button>
        <span>{index + 1} / {pages}</span>
        <button className={c.secondary} aria-label="Next page" disabled={index + 1 >= pages} onClick={() => update({ page: index + 1 })}><ChevronRight size={16} /></button>
      </footer>
    </section>
    {current && <Profile key={current.id + current.role} account={current} admin={admin} now={now} owner={owner} preview={!!preview}
      busy={busy} pending={pending} error={error} save={role => change(current, role)} close={() => { setSelected(""); setError(""); }} />}
  </>;
}
