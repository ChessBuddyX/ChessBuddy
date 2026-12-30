"use client";
import { useState, useEffect, useRef, type ReactNode } from "react";
import { useTheme } from "@/app/useTheme";
import { themes } from "@/app/themes";
import Avatar from "@/app/test/Avatar";
import {
  Sun,
  Moon,
  ChessKnight,
  Users,
  Activity,
  ShieldBan,
  Flag,
  Download,
  Settings2,
  Search,
  SlidersHorizontal,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Ellipsis,
  History,
  ShieldCheck,
  X,
  Radio,
  ArrowUpDown,
  Crown,
  Ban,
  Check,
  Lock,
} from "lucide-react";

// Local UI fixture only. Never trust client-side roles or send secrets to this page.
const roles = ["Player", "Dev", "Admin"];
const modes = [
  "Playing",
  "Online",
  "Offline",
  "Puzzles",
  "Offline",
  "Idle",
  "Offline",
  "Matchmaking",
  "Online",
  "Offline",
];
const names =
  "KnightOwl SicilianFox PawnStorm LunaBlitz RookNinja BishopBlue CheckmateKai CastleKing EnPassant QueenBee ArcticAce MarbleKnight BlackFile NovaGambit SkyRook RedPanda TacticTiger KingFisher SoloPawn QuietMove OpenFile RapidRay MistyKnight ChessMint PixelRook SilverFox WinterWolf NightShift CopperCat SwiftBishop".split(
    " ",
  );
const day = 86400000;
const date = (n: number) =>
  new Date(n).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
const fmt = (n: number) => n.toLocaleString("en-US");
const seed = Date.UTC(2026, 11, 30, 9);
const initial = Array.from({ length: 1264 }, (_, i) => {
  const name = names[i % names.length] + (i < names.length ? "" : i);
  const banned = i % 50 === 4,
    deleted = i === 29;
  const mode = banned || deleted ? "Offline" : modes[i % 10];
  return {
    i,
    id: "U-" + (10842 - i),
    name,
    email: name.toLowerCase() + "@example.com",
    role: i === 7 || i % 100 === 13 ? 2 : i % 100 === 6 ? 1 : 0,
    mode,
    deleted,
    until: banned ? (i % 100 === 4 ? seed + day * 3 : Infinity) : 0,
    seen: seed - (i + 3) * 210000,
    joined: seed - (21 + ((i * 47) % 700)) * day,
    provider: i % 3 ? "Email" : "Google",
    rating:
      [1842, 2156, 1634, 1920, 1458, 2011, 1765, 2320][i] ??
      800 + ((i * 163) % 1600),
    games: 327 + ((i * 79) % 2400),
    puzzles: 128 + ((i * 53) % 900),
    balance: 320 + (i % 50),
    premium: i % 5 === 1,
    badges: ["First win", "Puzzle streak"],
    blocks: [] as string[],
    sessions: mode === "Offline" ? 0 : 1,
    history: banned ? ["Ban issued · Repeated harassment"] : ([] as string[]),
    notes: [] as string[],
    matches: [] as string[],
  };
});
type User = (typeof initial)[number];
const cases = [
  "Abusive chat",
  "Suspected engine use",
  "Ban appeal",
  "Rating manipulation",
  "Account impersonation",
  "Spam in chat",
  "Ban appeal",
  "Data export request",
  "Account deletion request",
  "Suspicious login",
  "Failed login attempts",
].map((title, i) => ({
  title,
  id: [1, 3, 4, 10, 12, 16, 54, 11, 14, 19, 21][i],
  done: false,
  details: [
    "Repeated insults after a rapid game.",
    "Opponent flagged unusually accurate moves.",
    "Player requests review of a chat suspension.",
    "Repeated resignations against the same account.",
    "Display name resembles a staff account.",
    "Unsolicited links reported by three players.",
    "Player disputes the permanent suspension.",
    "Player requested a copy of account data.",
    "Player requested account removal.",
    "New device detected after five failed attempts.",
    "Eight failed sign-ins in ten minutes.",
  ][i],
}));
const defaults: Record<string, boolean> = {
  "Maintenance mode": false,
  "New registrations": true,
  "Require staff 2FA": true,
  "Ranked matchmaking": true,
  Chat: true,
  "Puzzle trainer": true,
  "Theme · Midnight": true,
  "Pieces · Regency": true,
  "Buddy · Ember Fox": true,
  "Collection · Woodpecker": true,
  "Chapter · The Citadel": true,
};
const actions = [
  "Issue warning",
  "Ban user",
  "Lift ban",
  "Restrict features",
  "Private note",
  "Force logout",
  "Change role",
  "Rename user",
  "Send reset email",
  "Adjust rating",
  "Revert rating gain",
  "Invalidate match",
  "Restore puzzles",
  "Edit achievements",
  "Toggle premium",
  "Adjust balance",
  "Reset statistics",
  "Delete account",
  "Erase permanently",
  "Restore account",
];
const charts = [
  "0,31 9,28 17,29 26,23 35,25 45,18 54,21 64,13 74,15 82,10 92,12 100,3",
  "0,30 9,24 17,27 26,15 35,23 45,20 54,10 64,14 74,5 83,17 92,13 100,9",
  "0,25 9,19 17,22 26,11 35,19 45,14 54,24 64,18 74,23 83,14 92,18 100,12",
  "0,16 9,21 17,11 26,20 35,17 45,26 54,19 64,24 74,13 83,21 92,24 100,20",
];
function Modal({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <section>
        <div className="line">
          <h2>{title}</h2>
          <button aria-label="Close" onClick={close}>
            <X />
          </button>
        </div>
        {children}
      </section>
    </dialog>
  );
}
export default function Page() {
  const { theme } = useTheme();
  const [alternate, setAlternate] = useState(false);
  const preview = alternate
    ? themes.find((t) => t.light !== theme.light)
    : undefined;
  const active = preview ?? theme;

  const [users, setUsers] = useState(initial),
    [now, time] = useState(seed),
    [role, as] = useState(2),
    [tab, go] = useState(0),
    [q, search] = useState(""),
    [filter, by] = useState("All statuses"),
    [rank, rankBy] = useState("All roles"),
    [since, days] = useState(0),
    [page, paginate] = useState(0),
    [sort, order] = useState(""),
    [picked, pick] = useState(-1),
    [action, act] = useState(""),
    [val, input] = useState(""),
    [reason, why] = useState(""),
    [code, verify] = useState(""),
    [checks, tick] = useState<string[]>([]),
    [queue, review] = useState(cases),
    [flags, toggle] = useState(defaults),
    [log, record] = useState([
      "Admin · Issued a ban for RookNinja · Repeated harassment",
      "Admin · Warned RapidRay · Chat spam",
    ]),
    [message, say] = useState(""),
    [limit, setLimit] = useState(500),
    [posts, post] = useState<string[]>([]),
    [paused, pause] = useState(false),
    [size, resize] = useState(10);
  const admin = role === 2;
  const visible = admin ? users : users.filter((u) => u.role !== 2);
  const user = visible.find((u) => u.i === picked);
  const live = (u: User) => u.mode !== "Offline" && !u.deleted && !u.until;
  const total = visible.filter((u) => !u.deleted),
    online = total.filter(live),
    bans = total.filter((u) => u.until),
    pending = queue.slice(0, 7).filter((x) => !x.done).length;
  const pauseRef = useRef(false);
  useEffect(() => {
    pauseRef.current = paused;
  }, [paused]);
  const [peaks, setPeaks] = useState<Record<number, number>>({ 2: 832 });
  const peak = peaks[role] ?? 0;
  if (online.length > peak) setPeaks({ ...peaks, [role]: online.length });

  useEffect(() => {
    const start = Date.now();
    let step = 0;
    const timer = setInterval(() => {
      const n = seed + Date.now() - start;
      time(n);
      step++;
      setUsers((prev) =>
        prev.map((u) =>
          u.until && u.until <= n
            ? { ...u, until: 0, history: ["Ban expired", ...u.history] }
            : !pauseRef.current &&
                step % 5 === 0 &&
                u.i === 30 + (((step / 5) * 17) % 1200) &&
                !u.deleted &&
                !u.until &&
                u.seen < seed
              ? {
                  ...u,
                  mode: live(u) ? "Offline" : "Online",
                  seen: n,
                  sessions: live(u) ? 0 : 1,
                }
              : u,
        ),
      );
    }, 1000);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => {
    const t = setTimeout(() => say(""), 3800);
    return () => clearTimeout(t);
  }, [message]);
  function audit(s: string) {
    record((a) => [
      new Date(now).toISOString().slice(11, 19) +
        " UTC · " +
        roles[role] +
        " · " +
        s,
      ...a,
    ]);
    say(s.split(" · ")[0]);
  }
  function reset() {
    search("");
    by("All statuses");
    rankBy("All roles");
    days(0);
    paginate(0);
  }
  function open(s = "", v = "") {
    act(s);
    input(v);
    why("");
    verify("");
    tick([]);
  }
  function close() {
    open();
    pick(-1);
  }
  function show(i: number) {
    pick(i);
    open("Profile");
  }
  function selectTab(i: number) {
    go(i);
    reset();
    close();
  }
  const status = (u: User) =>
    u.deleted ? "Deleted" : u.until ? "Banned" : u.mode;
  const rows = visible.filter(
    (u) =>
      (!u.deleted || (admin && filter === "Deleted")) &&
      [u.name, u.id, admin ? u.email : ""]
        .join(" ")
        .toLowerCase()
        .includes(q.trim().toLowerCase()) &&
      (filter === "All statuses" ||
        (filter === "Online"
          ? live(u)
          : filter === "Active"
            ? !u.until && !u.deleted
            : status(u) === filter)) &&
      (rank === "All roles" || roles[u.role] === rank) &&
      (!since || now - u.joined <= since * day),
  );
  if (sort)
    rows.sort(
      (a, b) =>
        (sort.includes("Rating") ? a.rating - b.rating : a.joined - b.joined) *
        (sort.endsWith("↓") ? -1 : 1),
    );
  const pages = Math.max(1, Math.ceil(rows.length / size)),
    p = Math.min(page, pages - 1);
  const editable = admin && user && user.i !== 7;
  function allowed(i: number, u: User) {
    if (!admin || u.i === 7) return false;
    if (u.role === 2) return i === 6;
    if (u.deleted) return admin && [18, 19].includes(i);
    if (i >= 18 || (i === 1 && u.until) || (i === 2 && !u.until)) return false;
    return true;
  }
  function start(i: number, u: User) {
    pick(u.i);
    open(
      actions[i],
      i === 1
        ? "7"
        : i === 6
          ? String(u.role)
          : i === 7
            ? u.name
            : i === 9
              ? String(u.rating)
              : i === 11
                ? "G-" + (9000 + u.i)
                : i === 12
                  ? String(u.puzzles + 10)
                  : "",
    );
    tick(i === 3 ? u.blocks : i === 13 ? u.badges : []);
  }
  const index = actions.indexOf(action),
    setting = action.startsWith("Toggle · "),
    caseNo = action === "Resolve case" ? Number(val) : -1;
  const critical =
    index >= 5 ||
    index === 2 ||
    (index === 1 && val === "permanent") ||
    setting ||
    [
      "Matchmaking limit",
      "Announcement",
      "Notification",
      "Resolve case",
      "Export CSV",
    ].includes(action);
  function apply() {
    if ((critical && code !== "2468") || !reason.trim()) return;
    let desc = action;
    if (index >= 0 && user && allowed(index, user)) {
      const u = { ...user };
      switch (index) {
        case 1:
          if (val === "permanent" && !admin) return;
          u.until = val === "permanent" ? Infinity : now + Number(val) * day;
          u.sessions = 0;
          u.mode = "Offline";
          u.seen = now;
          desc += " · " + (val === "permanent" ? "Permanent" : val + " days");
          break;
        case 2:
          u.until = 0;
          break;
        case 3:
          u.blocks = checks;
          if (checks.includes("Matchmaking") && u.mode === "Matchmaking")
            u.mode = "Online";
          desc += " · " + (checks.join(", ") || "Cleared");
          break;
        case 4:
          u.notes = [reason, ...u.notes];
          break;
        case 5:
          u.sessions = 0;
          u.mode = "Offline";
          u.seen = now;
          break;
        case 6:
          u.role = Number(val);
          desc += " · " + roles[u.role];
          break;
        case 7:
          if (
            users.some(
              (x) => x.i !== u.i && x.name.toLowerCase() === val.toLowerCase(),
            )
          ) {
            say("Username already taken");
            return;
          }
          u.name = val;
          break;
        case 8:
          desc = "Reset email simulated";
          break;
        case 9:
          u.rating = +val;
          break;
        case 10:
          u.rating -= Number(val);
          break;
        case 11:
          if (u.matches.includes(val)) {
            say("Match already invalidated");
            return;
          }
          u.matches = [val, ...u.matches];
          u.games = Math.max(0, u.games - 1);
          break;
        case 12:
          u.puzzles = +val;
          break;
        case 13:
          u.badges = checks;
          desc += " · " + (checks.join(", ") || "Cleared");
          break;
        case 14:
          u.premium = !u.premium;
          break;
        case 15:
          u.balance += Number(val);
          break;
        case 16:
          u.rating = 1200;
          u.games = u.puzzles = 0;
          break;
        case 17:
          u.deleted = true;
          u.sessions = 0;
          u.mode = "Offline";
          u.seen = now;
          break;
        case 19:
          u.deleted = false;
          break;
      }
      desc +=
        " · " + user.name + (val && ![1, 6].includes(index) ? " · " + val : "");
      u.history = [
        new Date(now).toUTCString() + " · " + desc + " · " + reason,
        ...u.history,
      ];
      setUsers(
        users.flatMap((x) => (x.i !== u.i ? [x] : index === 18 ? [] : [u])),
      );
    } else if (setting && admin) {
      const key = action.slice(9);
      toggle({ ...flags, [key]: !flags[key] });
      desc = key + (!flags[key] ? " enabled" : " disabled");
    } else if (action === "Matchmaking limit" && admin) setLimit(+val);
    else if (["Announcement", "Notification"].includes(action) && admin)
      post([action + " · " + val, ...posts]);
    else if (action === "Resolve case" && admin) {
      review(queue.map((c, i) => (i === caseNo ? { ...c, done: true } : c)));
      desc +=
        " · " + queue[caseNo].title + " · " + initial[queue[caseNo].id].id;
    } else if (action === "Export CSV" && admin) {
      const csv = [
        "ID,Username,Role,Rating,Status,Joined",
        ...rows.map((u) =>
          [
            u.id,
            u.name,
            roles[u.role],
            u.rating,
            status(u),
            new Date(u.joined).toISOString().slice(0, 10),
          ].join(","),
        ),
      ].join("\n");
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
      a.download = "users.csv";
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      desc += " · " + rows.length + " users";
    } else return;
    audit(desc + " · " + reason);
    close();
  }
  const tabs = [
    "Directory",
    "Live activity",
    "Reports & appeals",
    "Audit log",
    "Security",
  ];
  const metrics = [
    ["Total users", total.length, "#7154db"],
    ["Online now", online.length, "#059d79"],
    ["Banned users", bans.length, "#e34f66"],
    ["Open reports", pending, "#dd891c"],
  ] as const;
  const elapsed = (u: User) => {
    const m = Math.floor((now - u.seen) / 60000);
    return m < 1
      ? "Just now"
      : m < 60
        ? m + "m ago"
        : m < 1440
          ? Math.floor(m / 60) + "h ago"
          : Math.floor(m / 1440) + "d ago";
  };
  function badge(u: User) {
    return (
      <span className={"pill " + status(u)}>
        <i />
        {status(u)}
      </span>
    );
  }
  function profile(u: User) {
    return (
      <>
        <div className="identity">
          <Avatar i={u.i} />
          <div>
            <strong>{u.name}</strong>
            <small>
              {u.id} · {roles[u.role]}
            </small>
          </div>
          {badge(u)}
        </div>
        <p>
          {admin ? u.email : u.name.slice(0, 2) + "•••@example.com"} ·{" "}
          {u.provider} · Joined {date(u.joined)}
        </p>
        {!!u.until && (
          <p className="danger">
            {u.until === Infinity
              ? "Permanent ban"
              : "Banned for another " +
                Math.ceil((u.until - now) / 3600000) +
                " hours · Ends " +
                new Date(u.until).toUTCString()}
          </p>
        )}
        <div className="grid">
          {["Rating", "Games", "Puzzles", "Coins"].map((n, i) => (
            <div key={n}>
              {n}
              <h2>{fmt([u.rating, u.games, u.puzzles, u.balance][i])}</h2>
            </div>
          ))}
        </div>
        <p>
          {u.premium ? "Premium" : "Free"} ·{" "}
          {u.badges.join(", ") || "No achievements"}
          <br />
          Restrictions · {u.blocks.join(", ") || "None"}
          <br />
          Sessions · {u.sessions} active
        </p>
        {editable ? (
          <div className="buttons">
            {actions.map(
              (a, i) =>
                allowed(i, u) && (
                  <button
                    key={a}
                    className={[1, 17, 18].includes(i) ? "danger" : ""}
                    onClick={() => start(i, u)}
                  >
                    {a}
                  </button>
                ),
            )}
          </div>
        ) : (
          <p>
            <Lock /> Read-only profile
          </p>
        )}
        <h3>Activity & login history</h3>
        <p>
          {live(u) ? "Online now" : "Last seen " + elapsed(u)} · Chrome on
          Windows
          <br />
          {date(u.seen - day)} · Signed in via {u.provider}
          <br />
          {date(u.seen - day * 2)} · Played rapid game G-{9000 + u.i}
        </p>
        {admin && (
          <>
            <h3>Private notes</h3>
            <p>{u.notes.join(" • ") || "No staff notes"}</p>
            <h3>Moderation & changes</h3>
            {u.history.map((s, i) => (
              <p key={i}>{s}</p>
            ))}
            {!u.history.length && <p>No changes recorded</p>}
          </>
        )}
      </>
    );
  }
  function listCases(from: number, to: number) {
    return queue.map(
      (c, i) =>
        i >= from &&
        i < to && (
          <div className="line item" key={i}>
            <div>
              <b>{c.title}</b>
              <small>
                {initial[c.id].id} · {c.details}
              </small>
            </div>
            <div className="flex">
              {users.some((u) => u.i === c.id) && (
                <button onClick={() => show(c.id)}>Profile</button>
              )}
              {c.done ? (
                <span>Resolved</span>
              ) : (
                <button onClick={() => open("Resolve case", String(i))}>
                  Resolve
                </button>
              )}
            </div>
          </div>
        ),
    );
  }
  const rule: Record<string, [string, number, number]> = {
    "Adjust rating": ["New rating", 0, 4000],
    "Revert rating gain": ["Points to deduct", 1, user?.rating || 0],
    "Restore puzzles": ["Solved count", user?.puzzles || 0, 999999],
    "Adjust balance": [
      "Coins to add or subtract",
      -(user?.balance || 0),
      1000000,
    ],
    "Matchmaking limit": ["Maximum rating gap", 0, 4000],
  };
  return (
    <div
      className="kb"
      data-theme={preview?.name}
      data-mode={active.light ? "light" : "dark"}
    >
      <style>{css}</style>
      <header>
        <div className="wrap line">
          <div className="flex">
            <div className="logo">
              <ChessKnight size={25} />
            </div>
            <strong>ChessBuddy</strong>
            <span className="crumb">Developer console</span>
          </div>
          <div className="flex">
            <span className="demo">Sample data</span>
            <button
              className="mode"
              onClick={() => setAlternate(!alternate)}
              aria-label={
                active.light ? "Preview dark mode" : "Preview light mode"
              }
              title={
                alternate ? "Return to " + theme.name : "Preview opposite theme"
              }
            >
              {active.light ? <Moon /> : <Sun />}
            </button>
            <label className="as">
              <ShieldCheck />
              <select
                aria-label="Preview role"
                value={role}
                onChange={(e) => {
                  as(+e.target.value);
                  selectTab(0);
                  say("");
                }}
              >
                {roles.map(
                  (r, i) =>
                    i > 0 && (
                      <option value={i} key={r}>
                        {r}
                      </option>
                    ),
                )}
              </select>
              <ChevronDown />
            </label>
          </div>
        </div>
      </header>
      <main className="wrap">
        <div className="line heading">
          <div>
            <h1>Users</h1>
            <div className="sub">
              Manage player accounts, access and moderation.
            </div>
          </div>
          <div className="flex">
            {admin && (
              <button onClick={() => open("Export CSV")}>
                <Download />
                Export CSV
              </button>
            )}
            {admin && (
              <button
                className="primary"
                onClick={() => open("Platform controls")}
              >
                <Settings2 />
                Platform controls
              </button>
            )}
          </div>
        </div>
        <div className="cards">
          {metrics.map(([title, n, color], i) => {
            const Icon = [Users, Activity, ShieldBan, Flag][i];
            return (
              <button
                key={title}
                disabled={i === 3 && !admin}
                onClick={() => {
                  selectTab(i === 3 ? 2 : 0);
                  if (i === 1 || i === 2) by(i === 1 ? "Online" : "Banned");
                }}
              >
                <span className="flex">
                  <span
                    className="ico"
                    style={{ background: color + "15", color }}
                  >
                    <Icon />
                  </span>
                  {title}
                </span>
                <strong>{fmt(n)}</strong>
                <svg
                  className="chart"
                  viewBox="0 0 100 42"
                  aria-label="Illustrative sample trend"
                >
                  <defs>
                    <linearGradient
                      id={"shade" + i}
                      x1="0"
                      x2="0"
                      y1="0"
                      y2="1"
                    >
                      <stop stopColor={color} stopOpacity=".22" />
                      <stop offset="1" stopColor={color} stopOpacity="0" />
                    </linearGradient>
                  </defs>
                  <polygon
                    points={"0,42 " + charts[i] + " 100,42"}
                    fill={"url(#shade" + i + ")"}
                  />
                  <polyline
                    points={charts[i]}
                    stroke={color}
                    strokeWidth="2"
                    fill="none"
                    strokeLinejoin="round"
                  />
                </svg>
              </button>
            );
          })}
        </div>
        <nav>
          {tabs.map((t, i) => {
            const Icon = [Users, Radio, Flag, History, ShieldCheck][i];
            return (
              (i < 2 || ((i === 2 || i === 3) && admin) || i === 4) && (
                <button
                  className={tab === i ? "selected" : ""}
                  key={t}
                  onClick={() => selectTab(i)}
                >
                  <Icon />
                  {t}
                  {i === 2 && <em>{pending}</em>}
                </button>
              )
            );
          })}
        </nav>
        <article>
          {tab === 0 ? (
            <>
              <div className="tools">
                <label className="find">
                  <Search />
                  <input
                    placeholder={
                      admin
                        ? "Search by username, email or ID"
                        : "Search by username or ID"
                    }
                    value={q}
                    onChange={(e) => {
                      search(e.target.value);
                      paginate(0);
                    }}
                  />
                </label>
                <label className="drop">
                  <select
                    aria-label="Filter by role"
                    value={rank}
                    onChange={(e) => {
                      rankBy(e.target.value);
                      paginate(0);
                    }}
                  >
                    {["All roles", ...(admin ? roles : roles.slice(0, 2))].map((r) => (
                      <option key={r}>{r}</option>
                    ))}
                  </select>
                  <ChevronDown />
                </label>
                <label className="drop">
                  <select
                    aria-label="Filter by status"
                    value={filter}
                    onChange={(e) => {
                      by(e.target.value);
                      paginate(0);
                    }}
                  >
                    {[
                      "All statuses",
                      "Active",
                      "Online",
                      "Offline",
                      "Playing",
                      "Idle",
                      "Puzzles",
                      "Matchmaking",
                      "Banned",
                      ...(admin ? ["Deleted"] : []),
                    ].map((r) => (
                      <option key={r}>{r}</option>
                    ))}
                  </select>
                  <ChevronDown />
                </label>
                <button onClick={() => open("Filters")}>
                  <SlidersHorizontal />
                  Filters{since > 0 ? " · " + since + "d" : ""}
                </button>
              </div>
              <table>
                <thead>
                  <tr>
                    <th>User</th>
                    <th>Role</th>
                    {["Rating", "Status", "Joined", "Last seen"].map((t) => (
                      <th key={t}>
                        {["Rating", "Joined"].includes(t) ? (
                          <button
                            onClick={() =>
                              order(t + (sort === t + "↓" ? "↑" : "↓"))
                            }
                          >
                            {t}
                            {sort.startsWith(t) ? (
                              sort.slice(-1)
                            ) : (
                              <ArrowUpDown />
                            )}
                          </button>
                        ) : (
                          t
                        )}
                      </th>
                    ))}
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.slice(p * size, p * size + size).map((u) => (
                    <tr key={u.i} onClick={() => show(u.i)}>
                      <td>
                        <button className="identity" onClick={() => show(u.i)}>
                          <Avatar i={u.i} />
                          <span>
                            <b>
                              {u.name}
                              {u.premium && <Crown color="#ca8016" />}
                            </b>
                            <small>{u.id}</small>
                          </span>
                        </button>
                      </td>
                      <td>
                        <span className={"role r" + u.role}>
                          {roles[u.role]}
                        </span>
                      </td>
                      <td className="rating">{fmt(u.rating)}</td>
                      <td>{badge(u)}</td>
                      <td>{date(u.joined)}</td>
                      <td>{live(u) ? "Now" : elapsed(u)}</td>
                      <td>
                        <div className="flex">
                          {allowed(1, u) && (
                            <button
                              className="quick"
                              title="Ban user"
                              aria-label={"Ban " + u.name}
                              onClick={(e) => {
                                e.stopPropagation();
                                start(1, u);
                              }}
                            >
                              <Ban />
                            </button>
                          )}
                          {allowed(2, u) && (
                            <button
                              title="Lift ban"
                              onClick={(e) => {
                                e.stopPropagation();
                                start(2, u);
                              }}
                            >
                              <Check />
                            </button>
                          )}
                          <button
                            aria-label={"Actions for " + u.name}
                            onClick={() => show(u.i)}
                          >
                            <Ellipsis />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {!rows.length && (
                <div className="panel">
                  No matching users.{" "}
                  <button onClick={reset}>Clear filters</button>
                </div>
              )}
              <footer className="line">
                <span>
                  Showing {rows.length ? p * size + 1 : 0}–
                  {Math.min((p + 1) * size, rows.length)} of {fmt(rows.length)}{" "}
                  users
                </span>
                <div className="flex">
                  <select
                    aria-label="Page size"
                    value={size}
                    onChange={(e) => {
                      resize(+e.target.value);
                      paginate(0);
                    }}
                  >
                    {[10, 25, 50].map((x) => (
                      <option key={x} value={x}>
                        {x} per page
                      </option>
                    ))}
                  </select>
                  <button disabled={!p} onClick={() => paginate(p - 1)}>
                    <ChevronLeft />
                  </button>
                  {p + 1} / {pages}
                  <button
                    disabled={p + 1 >= pages}
                    onClick={() => paginate(p + 1)}
                  >
                    <ChevronRight />
                  </button>
                </div>
              </footer>
            </>
          ) : (
            <div className="panel">
              <div className="line">
                <h2>{tabs[tab]}</h2>
                {tab === 1 && (
                  <button onClick={() => pause(!paused)}>
                    {paused ? "Resume" : "Pause"} simulation
                  </button>
                )}
              </div>
              {tab === 1 && (
                <>
                  <p>Simulated presence updates every 5 seconds</p>
                  <div className="grid">
                    {[
                      "Playing",
                      "Matchmaking",
                      "Puzzles",
                      "Idle",
                      "Online now",
                      "Peak concurrent",
                      "Daily active",
                      "Monthly active",
                    ].map((t, i) => (
                      <div key={t}>
                        {t}
                        <h2>
                          {fmt(
                            i < 4
                              ? online.filter((u) => u.mode === t).length
                              : [
                                  online.length,
                                  peak,
                                  ...[1, 30].map(
                                    (d) =>
                                      total.filter(
                                        (u) =>
                                          live(u) || now - u.seen < d * day,
                                      ).length,
                                  ),
                                ][i - 4],
                          )}
                        </h2>
                      </div>
                    ))}
                  </div>
                  <h3>Online players</h3>
                  {online.slice(0, 10).map((u) => (
                    <div className="line item" key={u.i}>
                      <button onClick={() => show(u.i)}>
                        <Avatar i={u.i} />
                        {u.name}
                      </button>
                      {badge(u)}
                    </div>
                  ))}
                  <button
                    onClick={() => {
                      selectTab(0);
                      by("Online");
                    }}
                  >
                    View all online
                  </button>
                </>
              )}
              {tab === 2 && listCases(0, 7)}
              {tab === 3 &&
                log.map((s, i) => (
                  <div key={i} className="item">
                    {s}
                  </div>
                ))}
              {tab === 4 && (
                <>
                  <p>Sample system health</p>
                  <div className="grid">
                    {[
                      "API · Healthy",
                      "Latency · 42 ms",
                      "Error rate · 0.12%",
                      "Failed logins · 13",
                    ].map((s) => (
                      <div key={s}>{s}</div>
                    ))}
                  </div>
                  <h3>API errors</h3>
                  <p>08:31 UTC · 503 · /api/games · 3 retries, recovered</p>
                  {admin && (
                    <>
                      <h3>Security & privacy requests</h3>
                      {listCases(7, 11)}
                    </>
                  )}
                </>
              )}
            </div>
          )}
        </article>
      </main>
      {action && (
        <Modal
          title={action === "Profile" ? "User details" : action}
          close={close}
        >
          {action === "Profile" && user ? (
            profile(user)
          ) : action === "Filters" ? (
            <>
              <h3>Registration date</h3>
              {[0, 7, 30, 90, 365].map((d) => (
                <button
                  key={d}
                  className={since === d ? "primary" : ""}
                  onClick={() => {
                    days(d);
                    paginate(0);
                    close();
                  }}
                >
                  {d ? "Last " + d + " days" : "Any time"}
                </button>
              ))}
              <p>
                <button
                  onClick={() => {
                    reset();
                    order("");
                    close();
                  }}
                >
                  Reset all filters
                </button>
              </p>
            </>
          ) : action === "Platform controls" ? (
            <>
              <p>
                Changes affect sample settings only. No notifications are
                delivered.
              </p>
              {Object.entries(flags)
                .sort(
                  ([a], [b]) =>
                    Number(a.startsWith("Allow")) -
                    Number(b.startsWith("Allow")),
                )
                .map(([key, on]) => (
                  <div className="line item" key={key}>
                    {key}
                    <button
                      className={on ? "on" : ""}
                      onClick={() => open("Toggle · " + key)}
                    >
                      {on ? "On" : "Off"}
                    </button>
                  </div>
                ))}
              <div className="line item">
                Matchmaking rating gap
                <button
                  onClick={() => open("Matchmaking limit", String(limit))}
                >
                  {limit} points
                </button>
              </div>
              <div className="buttons">
                {["Announcement", "Notification"].map((s) => (
                  <button key={s} onClick={() => open(s)}>
                    {s}
                  </button>
                ))}
              </div>
              {posts.map((x, i) => (
                <p key={i}>{x}</p>
              ))}
              <h3>Staff permissions</h3>
              <p>
                Dev can view masked profiles, live activity and system
                diagnostics. Admin can moderate players, manage accounts, assign
                roles, and change platform settings. The active Admin account is
                protected.
              </p>
            </>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                apply();
              }}
            >
              {user && (
                <h3>
                  {user.name} · {user.id}
                </h3>
              )}
              {index === 1 && (
                <>
                  <p>Ends active sessions and blocks access until expiry.</p>
                  <div className="buttons">
                    {["1", "7", "30", ...(admin ? ["permanent"] : [])].map(
                      (s) => (
                        <button
                          type="button"
                          className={val === s ? "primary" : ""}
                          key={s}
                          onClick={() => input(s)}
                        >
                          {s === "permanent"
                            ? "Permanent"
                            : s + " day" + (s === "1" ? "" : "s")}
                        </button>
                      ),
                    )}
                  </div>
                  <label>
                    Custom duration in days
                    <input
                      type="number"
                      min="1"
                      max="3650"
                      required={val !== "permanent"}
                      value={val === "permanent" ? "" : val}
                      onChange={(e) => input(e.target.value)}
                    />
                  </label>
                </>
              )}
              {index === 6 && (
                <label>
                  New role
                  <select value={val} onChange={(e) => input(e.target.value)}>
                    {roles.map((r, i) => (
                      <option value={i} key={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              {[3, 13].includes(index) &&
                (index === 3
                  ? ["Chat", "Matchmaking"]
                  : [
                      "First win",
                      "Puzzle streak",
                      "Grandmaster",
                      "Endgame expert",
                    ]
                ).map((s) => (
                  <label key={s}>
                    <input
                      type="checkbox"
                      checked={checks.includes(s)}
                      onChange={() =>
                        tick(
                          checks.includes(s)
                            ? checks.filter((x) => x !== s)
                            : [...checks, s],
                        )
                      }
                    />{" "}
                    {s}
                  </label>
                ))}
              {rule[action] && (
                <label>
                  {rule[action][0]}
                  <input
                    type="number"
                    required
                    min={rule[action][1]}
                    max={rule[action][2]}
                    value={val}
                    onChange={(e) => input(e.target.value)}
                  />
                </label>
              )}
              {(index === 7 ||
                index === 11 ||
                action === "Announcement" ||
                action === "Notification") && (
                <label>
                  {index === 7
                    ? "Username (letters first, 3–24 characters)"
                    : index === 11
                      ? "Match ID"
                      : "Message to all players"}
                  <input
                    required
                    pattern={
                      index === 7
                        ? "[A-Za-z][A-Za-z0-9_]{2,23}"
                        : index === 11
                          ? "G-[0-9]+"
                          : ".*\\S.*"
                    }
                    value={val}
                    onChange={(e) => input(e.target.value)}
                  />
                </label>
              )}
              {action === "Export CSV" && (
                <p>
                  Export {fmt(rows.length)} filtered accounts without email
                  addresses.
                </p>
              )}
              {caseNo >= 0 && (
                <p>
                  {queue[caseNo].details} This closes the review only. Apply
                  account changes separately.
                </p>
              )}
              {index === 17 && (
                <p>
                  Move this account to Deleted and close all sessions. You can
                  restore it from the Deleted filter.
                </p>
              )}
              {index === 18 && (
                <p className="danger">
                  This permanently removes the sample record until reload.
                </p>
              )}
              {index === 16 && (
                <p>Set rating to 1,200 and clear games and puzzles.</p>
              )}
              <label>
                {index === 4 ? "Note" : "Reason"}
                <textarea
                  required
                  maxLength={300}
                  value={reason}
                  onChange={(e) => why(e.target.value)}
                />
              </label>
              {critical && (
                <label>
                  Demo verification · enter 2468
                  <input
                    autoComplete="off"
                    required
                    pattern="2468"
                    value={code}
                    onChange={(e) => verify(e.target.value)}
                  />
                </label>
              )}
              <div className="buttons">
                <button type="button" onClick={close}>
                  Cancel
                </button>
                <button
                  className="primary"
                  disabled={!reason.trim() || (critical && code !== "2468")}
                >
                  Confirm {action.toLowerCase()}
                </button>
              </div>
              {message && <p>{message}</p>}
            </form>
          )}
        </Modal>
      )}
      {message && !action && (
        <div role="status" className="toast">
          {message}
        </div>
      )}
    </div>
  );
}
const css = `

.kb{color-scheme:light;--cb-base:var(--bg,#f7f7fc);--cb-sheet:var(--surface,#fff);--cb-ink:var(--text,#222039);--cb-faded:#676780;--cb-edge:#e4e2ed;--cb-soft:#f4f3fa;--cb-brand:var(--accent,#6946ce);--cb-hover:color-mix(in srgb,var(--cb-brand) 9%,var(--cb-sheet))}
.kb[data-mode=dark]{color-scheme:dark;--cb-base:var(--bg,#11121c);--cb-sheet:var(--surface,#1c1d2c);--cb-ink:var(--text,#f2f1ff);--cb-faded:#b0b1ca;--cb-edge:#34354a;--cb-soft:#27283b;--cb-brand:var(--accent,#b19aff)}
body:has(.kb){margin:0}
.kb{background:var(--cb-base);color:var(--cb-ink);font:14px/1.45 var(--font-sans,Inter),"Segoe UI",Arial,sans-serif;min-height:100vh;padding-bottom:48px;--line:var(--cb-edge);--muted:var(--cb-faded);--purple:var(--cb-brand)}
.kb *{box-sizing:border-box}
.kb :is(h1,h2,h3,p){margin:0}
.kb :is(button,select,input,textarea){font:inherit;color:inherit;background:var(--cb-sheet);border:1px solid var(--cb-edge);border-radius:8px;padding:10px 14px;min-width:0}
.kb :is(button,select){cursor:pointer;font-weight:550;font-size:13px}
.kb button,.kb .flex,.kb .line,.kb .as,.kb .identity,.kb .find,.kb .drop,.kb nav,.kb .tools,.kb .buttons{display:flex;align-items:center;gap:9px}
.kb button{justify-content:center;white-space:nowrap;transition:background .15s}
.kb button:hover:not(:disabled){background:var(--cb-hover);color:var(--cb-brand)}
.kb button:disabled{opacity:.55;cursor:default}
.kb button.primary{background:var(--purple);color:white;border-color:transparent}
.kb button.primary:hover:not(:disabled){background:var(--cb-brand);color:white}
.kb svg.lucide{width:17px;height:17px;flex-shrink:0;stroke-width:1.85;vertical-align:middle}
.kb .wrap{width:min(1240px,92%);margin:auto}
.kb .line{justify-content:space-between}
.kb header{background:var(--cb-sheet);color:var(--cb-ink);border-bottom:1px solid var(--line)}
.kb header .wrap{height:70px}
.kb .logo{background:var(--cb-brand);display:grid;place-items:center;width:35px;height:35px;border-radius:10px}
.kb .logo svg{width:26px;height:26px}
.kb header strong{font-size:19px;letter-spacing:-.65px}
.kb .crumb{margin-left:10px;padding-left:19px;border-left:1px solid var(--cb-edge);color:var(--cb-faded);font-size:14px}
.kb .demo{color:var(--cb-faded);font-size:12px;margin-right:12px}
.kb .as,.kb .drop{position:relative;gap:0}
.kb .as>svg,.kb .drop>svg{position:absolute;right:11px;pointer-events:none;width:15px}
.kb .as>svg:first-child{left:12px;color:var(--cb-brand);width:18px}
.kb .as select,.kb .drop select{appearance:none;padding-right:34px}
.kb .as select{background:var(--cb-soft);color:var(--cb-ink);border-color:var(--cb-edge);padding:9px 35px 9px 38px}
.kb h1{font-size:34px;letter-spacing:-1.3px;line-height:1.2;font-weight:710}
.kb .heading{margin:34px 0 26px}
.kb .sub{color:var(--muted);margin-top:6px;font-size:15px}
.kb .cards,.kb .grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:18px}
.kb .cards button,.kb article{background:var(--cb-sheet);border:1px solid var(--line);box-shadow:0 2px 4px #24254b04;border-radius:14px}
.kb .cards button{appearance:none;position:relative;display:block;text-align:left;padding:19px 21px;opacity:1}
.kb .cards .flex{font-size:14px;color:var(--cb-faded)}
.kb .ico{display:grid;place-items:center;border-radius:9px;width:32px;height:32px}
.kb .ico svg{width:19px;height:19px;stroke-width:2}
.kb .cards strong{display:block;font-size:31px;letter-spacing:-1px;margin-top:10px;line-height:1.2}
.kb .chart{position:absolute;width:36%;max-width:112px;right:7%;bottom:15px}
.kb nav{margin:23px 0 19px;border-bottom:1px solid var(--cb-edge);gap:25px;overflow:auto;scrollbar-width:thin}
.kb nav button{flex:none;border:0;background:none;border-bottom:3px solid transparent;color:var(--muted);border-radius:0;padding:13px 4px 15px;font-size:14px}
.kb nav .selected{color:var(--purple);border-color:var(--purple)}
.kb em{background:var(--cb-hover);color:var(--cb-brand);font:600 12px/20px Arial;border-radius:7px;padding:0 7px}
.kb article{overflow:hidden}
.kb .tools{padding:19px 22px;gap:12px}
.kb .find{border:1px solid var(--cb-edge);border-radius:8px;padding-left:13px;color:var(--cb-faded);flex:1;max-width:400px;margin-right:auto;gap:0}
.kb .find input{width:100%;border:0;font-size:13px;color:var(--cb-ink)}
.kb .find:focus-within{outline:2px solid #aa97f7}
.kb .find input:focus{outline:none}
.kb table{width:100%;border-collapse:collapse;text-align:left;font-size:13px;color:var(--cb-faded)}
.kb th,.kb td{border-block:1px solid var(--cb-edge);padding:12px 15px}
.kb th{background:var(--cb-soft);font-size:12px;color:var(--cb-faded);font-weight:600}
.kb :is(th,td):first-child{padding-left:24px;width:25%}
.kb :is(th,td):last-child{text-align:right;padding-right:24px}
.kb td:last-child .flex{justify-content:flex-end;gap:6px}
.kb table button{background:none;border:none;padding:0;text-align:left;color:inherit;font:inherit}
.kb th svg.lucide,.kb b svg.lucide{width:14px;height:14px}
.kb b svg.lucide{margin-left:6px}
.kb tbody tr:hover{background:var(--cb-hover);cursor:pointer}
.kb td:last-child button{padding:6px;color:var(--cb-faded)}
.kb td:last-child .quick:hover{color:#d63754;background:#fff0f2}
.kb .identity{gap:12px;justify-content:flex-start}
.kb .identity b,.kb .rating{font-size:14px;font-weight:600;color:var(--cb-ink)}
.kb small{display:block;font-size:12px;color:var(--cb-faded);margin-top:2px;font-weight:400}
.kb .pill,.kb .role{display:inline-flex;align-items:center;gap:6px;font-size:12px;font-weight:550;border-radius:30px;padding:4px 10px;background:var(--cb-soft);color:var(--cb-faded);white-space:nowrap}
.kb .pill i{width:6px;height:6px;border-radius:50%;background:currentColor}
.kb .Online,.kb .on{color:#087756;background:#def8ee}
.kb .Playing,.kb .r2{color:#2561bc;background:#e8f2ff}
.kb .Puzzles{color:#7442ca;background:#f0eafe}
.kb .Idle{color:#a86809;background:#fff3d8}
.kb .Banned,.kb .danger{color:#c52f49;background:#ffedf0}
.kb .Matchmaking,.kb .r1{color:#087d89;background:#def5f6}
.kb .role{border-radius:6px}
.kb .r0{padding:0;background:none;font-size:13px;font-weight:400}
.kb footer{padding:16px 22px;font-size:13px;color:var(--muted)}
.kb footer :is(button,select){padding:7px}
.kb .panel,.kb dialog section{padding:24px}
.kb h2{font-size:21px;letter-spacing:-.5px}
.kb h3{margin:19px 0 10px;font-size:16px}
.kb p{margin:14px 0;color:var(--cb-faded);line-height:1.7}
.kb .grid{gap:9px;margin:15px 0}
.kb .grid>div{padding:12px;background:var(--cb-soft);border-radius:9px;color:var(--cb-faded);font-size:13px}
.kb .grid h2{color:var(--cb-ink)}
.kb .item{padding:13px 0;border-bottom:1px solid var(--line);overflow-wrap:anywhere}
.kb dialog{margin:auto;border:none;background:var(--cb-sheet);color:inherit;border-radius:17px;padding:0;width:min(560px,94vw);max-height:90dvh;box-shadow:0 25px 80px #11142f33;overflow-wrap:anywhere}
.kb dialog::backdrop{background:#14163175;backdrop-filter:blur(3px)}
.kb dialog .identity{margin-top:21px;font-size:17px}
.kb dialog .pill{margin-left:auto}
.kb .buttons{flex-wrap:wrap;margin-top:14px}
.kb dialog label{display:block;margin-top:16px;font-weight:550}
.kb dialog :is(input:not([type=checkbox]),textarea,select){display:block;width:100%;margin-top:6px;font-weight:400}
.kb textarea{min-height:78px}
.kb dialog section>button{display:inline-block;margin:4px}
.kb .toast{position:fixed;bottom:25px;left:50%;transform:translateX(-50%);background:var(--cb-ink);color:white;padding:12px 20px;border-radius:10px}
@media(max-width:980px){
.kb :is(th,td):nth-child(5){display:none}
.kb .cards{gap:10px}.kb .cards button{padding:15px}.kb .chart{width:32%}
.kb nav{gap:16px}.kb .heading{flex-wrap:wrap}.kb .tools{flex-wrap:wrap}
}
@media(max-width:860px){
.kb .crumb,.kb .demo,.kb :is(th,td):is(:nth-child(2),:nth-child(6)),.kb td:last-child button.quick{display:none}
.kb .cards,.kb .grid{grid-template-columns:1fr 1fr}
.kb header .wrap{height:60px}.kb header strong{font-size:16px}
.kb .heading{margin:22px 0 18px;gap:15px}.kb h1{font-size:29px}.kb .sub{font-size:13px}
.kb .cards button{padding:12px}.kb .cards strong{font-size:25px}.kb .cards .flex{font-size:12px;gap:6px}
.kb .ico{width:26px;height:26px}.kb .ico svg{width:16px;height:16px}
.kb nav{margin:12px 0}.kb .tools{padding:12px;gap:7px}
.kb .find{flex:100%;max-width:none}.kb .drop{flex:1;min-width:0}
.kb .drop select{width:100%;padding:9px 18px 9px 7px;font-size:12px}.kb .drop>svg{right:4px}
.kb .tools button,.kb .heading button{padding:9px;font-size:12px}
.kb :is(th,td),.kb :is(th,td):last-child{padding:10px 4px}
.kb :is(th,td):first-child{padding-left:10px;width:auto}
.kb table .identity{gap:6px}.kb table .identity>svg{width:30px;height:30px}.kb table .identity b,.kb td.rating{font-size:12px}
.kb table .identity span{overflow:hidden;text-overflow:ellipsis;max-width:25vw;white-space:nowrap}
.kb .pill{padding:3px 6px;gap:4px;font-size:11px}
.kb th:last-child{font-size:0}.kb footer,.kb .item{flex-wrap:wrap}.kb .panel,.kb dialog section{padding:16px}
}
@media(max-width:440px){.kb :is(th,td):nth-child(3){display:none}.kb .as select{font-size:12px}.kb .tools button svg{display:none}.kb .heading .flex{gap:6px}.kb table .identity span{max-width:32vw}}
@media(max-width:365px){
.kb table .identity>svg{display:none}.kb table .identity span{max-width:30vw}
.kb .pill{font-size:10px;padding:3px}.kb .heading button{padding:7px}
.kb .tools .drop{flex:1 1 42%}.kb .tools button{flex:100%}.kb .cards .flex{font-size:11px}
}
.kb .logo,.kb button.primary,.kb button.primary:hover:not(:disabled){color:white;background:color-mix(in srgb,var(--cb-brand) 64%,#291760)}
.kb button.primary:hover:not(:disabled){filter:brightness(1.1)}
.kb .mode{padding:9px}
.kb input::placeholder{color:var(--cb-faded)}
.kb[data-mode=dark] .pill{color:#bbbcd4;background:#2c2e44}
.kb[data-mode=dark] :is(.Online,.on){color:#66e4bf;background:#193c37}
.kb[data-mode=dark] :is(.Playing,.r2){color:#95c3ff;background:#223858}
.kb[data-mode=dark] .Puzzles{color:#c7aaff;background:#392b56}
.kb[data-mode=dark] .Idle{color:#ffd07c;background:#403323}
.kb[data-mode=dark] :is(.Banned,.danger){color:#ff97ac;background:#482738}
.kb[data-mode=dark] :is(.Matchmaking,.r1){color:#79e4ef;background:#173a49}
.kb[data-mode=dark] .ico{filter:brightness(1.5)}
.kb header .flex{gap:8px}
@media(max-width:400px){.kb .as>svg:first-child{display:none}.kb .as select{padding-left:9px}.kb header .flex{gap:5px}.kb .mode{padding:7px}}
`;
