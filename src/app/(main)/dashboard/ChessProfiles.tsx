import { playerStorage } from "@/app/playerStorage";
import { useRef, useState } from "react";
import { z } from "zod";
import { Check, ChessKnight, ChessPawn, Eye, EyeOff, Pencil, Plus, Trash2, X } from "lucide-react";
import s from "./ProfileFlip.module.css";

const samples = {
  "Chess.com": { Blitz: 1460, Rapid: 1592, Bullet: 1270, Daily: 1524 },
  Lichess: { Blitz: 1738, Rapid: 1843, Bullet: 1620, Classical: 1755, Correspondence: 1810 },
};
const sites = ["Chess.com", "Lichess"] as const;
type Site = typeof sites[number];
type Account = {
  name: string;
  sample: boolean;
  ratings: Record<string, number>;
  hidden: string[];
};

function SiteIcon({ site }: { site: Site }) {
  return site === "Chess.com" ? <ChessPawn className={s.pawn} size={19} /> : <ChessKnight className={s.knight} size={19} />;
}

const savedAccounts = z.partialRecord(z.enum(sites), z.object({
  name: z.string().max(50),
  sample: z.literal(false),
  ratings: z.record(z.string(), z.number()),
  hidden: z.array(z.string()),
}));

function AccountEditor({ site, current, close, save, demo }: {
  demo: boolean;
  site: Site;
  current?: Account;
  close: () => void;
  save: (account?: Account) => void;
}) {
  const [name, setName] = useState(current?.name ?? "");
  const [draft, setDraft] = useState(current);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const pending = useRef<AbortController | null>(null);
  const username = name.trim();
  const matched = draft && draft.name === username;
  function load(ratings: Account["ratings"], sample: boolean) {
    const handle = username || "knightshift";
    setName(handle);
    setError("");
    setDraft({ name: handle, sample, ratings, hidden: draft?.hidden ?? [] });
  }
  async function findRatings() {
    const controller = new AbortController();
    pending.current = controller;
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/profile/ratings", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ site, username }), signal: controller.signal,
      });
      const data = await response.json();
      if (!response.ok || !data.ratings) setError(data.error ?? "Unable to load ratings.");
      else load(data.ratings, false);
    } catch {
      if (!controller.signal.aborted) setError("Unable to load ratings. Check your connection.");
    } finally {
      setBusy(false);
    }
  }
  return <form className={s.editor} aria-label={site + " profile"} onSubmit={e => {
    e.preventDefault();
    if (!busy && username) void findRatings();
  }}>
    <div className={s.row}>
      <strong><SiteIcon site={site} />{site}</strong>
      <button type="button" className={s.icon} aria-label="Cancel" onClick={() => { pending.current?.abort(); close(); }}><X size={16} /></button>
    </div>
    <label className={s.field}>Username
      <input autoFocus type="text" name="username" autoComplete="off" autoCapitalize="none" spellCheck={false}
        value={name} onChange={e => { setName(e.target.value); setError(""); }} disabled={busy}
        required pattern="[a-zA-Z0-9_\-]+" maxLength={50} placeholder="Enter username" />
    </label>
    <button type="submit" className={s.action} disabled={busy || !username}>
      {busy ? "Looking up…" : matched && !draft.sample ? "Refresh ratings" : "Find ratings"}
    </button>
    {!matched && <small>“Find ratings” sends the username to {site} for a public lookup.</small>}
    {error && <p className={s.error} role="alert">{error}</p>}
    {!matched && username && <button type="button" className={s.textButton}
      disabled={busy || !/^[a-zA-Z0-9_-]+$/.test(username)}
      onClick={() => save({ name: username, sample: false, ratings: {}, hidden: [] })}>Add username only</button>}
    {demo && (!matched || error) && <button type="button" className={s.textButton} disabled={busy}
      onClick={() => load(samples[site], true)}>Try sample ratings</button>}
    {matched && <fieldset disabled={busy} className={s.fields}>
      <legend>{draft.sample ? "Sample ratings · " : ""}Show on card</legend>
      {["Username", ...Object.keys(draft.ratings)].map(key => {
        const visible = !draft.hidden.includes(key);
        return <button key={key} type="button" aria-pressed={visible} aria-label={"Show " + key}
          onClick={() => setDraft({ ...draft, hidden: visible ? [...draft.hidden, key] : draft.hidden.filter(k => k !== key) })}>
          {visible ? <Eye size={15} /> : <EyeOff size={15} />}{key}
          <b>{key === "Username" ? "" : draft.ratings[key]}</b>
        </button>;
      })}
      {!Object.keys(draft.ratings).length && <small>No ratings available yet.</small>}
      <button type="button" className={s.action} onClick={() => save(draft)}><Check size={15} />Save profile</button>
    </fieldset>}
    {current && <button type="button" className={s.remove} disabled={busy} onClick={() => save()}>
      <Trash2 size={14} />Remove profile
    </button>}
  </form>;
}

export function ChessProfiles({ editing, edit, storageKey }: {
  editing?: Site; edit: (site?: Site) => void; storageKey?: string;
}) {
  const [accounts, setAccounts] = useState<Partial<Record<Site, Account>>>(() => {
    if (!storageKey) return {};
    try { return savedAccounts.parse(JSON.parse(playerStorage.getItem(storageKey) ?? "{}")); }
    catch { return {}; }
  });
  if (editing) return <AccountEditor key={editing} site={editing} current={accounts[editing]} demo={!storageKey}
    close={() => edit()} save={account => {
      const next = { ...accounts, [editing]: account };
      setAccounts(next);
      if (storageKey) {
        try { playerStorage.setItem(storageKey, JSON.stringify(next)); }
        catch { /* Keep edits for this visit when storage is unavailable. */ }
      }
      edit();
    }} />;
  return <div className={s.accounts}>
    {sites.map(site => {
      const account = accounts[site];
      const ratings = account && Object.entries(account.ratings).filter(([key]) => !account.hidden.includes(key));
      return <section key={site} className={s.account} aria-label={site + " profile"}>
        <div className={s.row}>
          <strong><SiteIcon site={site} />{site}</strong>
          {account && <button className={s.icon} aria-label={"Edit " + site + " profile"} onClick={() => edit(site)}>
            <Pencil size={14} />
          </button>}
        </div>
        {!account ? <button className={s.add} aria-label={"Add " + site + " username"} onClick={() => edit(site)}>
          <Plus size={15} />Add username
        </button> : <>
          {!account.hidden.includes("Username") && <b>@{account.name}</b>}
          {ratings?.length ? <dl>
            {ratings.map(([key, value]) => <div key={key}><dt>{key}</dt><dd>{value}</dd></div>)}
          </dl> : <small>{Object.keys(account.ratings).length ? "Ratings hidden" : "No ratings added"}</small>}
          {account.sample && !!ratings?.length && <small>Sample ratings</small>}
        </>}
      </section>;
    })}
  </div>;
}

export type { Site };
