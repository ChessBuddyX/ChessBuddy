import { useState } from "react";
import {
  type LucideIcon, ArrowRight, Bell, BellOff, Check, ChevronRight, Flame, LockKeyhole, LockKeyholeOpen,
  Map, Medal, Search, SlidersHorizontal, Target, Trophy, WandSparkles,
} from "lucide-react";
import { Buddy } from "@/app/components/ToTChat";
import { ChapterPiece } from "@/app/components/chess/ChapterPieces";
import { chapters, levels } from "@/app/components/puzzles/village";
import { PuzzleHouseArt } from "@/app/components/puzzles/PuzzleHouseArt";
import { ChapterBadge } from "@/app/components/puzzles/VillageCard";
import Portrait from "@/app/(main)/play/computer/Portrait";
import { chapterThemes } from "@/app/themes";
import { medals } from "@/lib/botMastery";
import {
  achievements, categories, modes, override, quickRewards, rewards, unlocked,
  type Account, type DemoProps, type Reward,
} from "./demo";
import { href } from "./navigation";
import s from "./console.module.css";

function Artwork({ item }: { item: Reward }) {
  const { index } = item;
  const theme = chapterThemes[index];
  switch (item.art) {
    case "buddy": return <Buddy name={item.name} mood="idle" />;
    case "theme": return <span className={s.swatch} style={{
      background: "linear-gradient(125deg, " + theme.ebony[0] + " 34%, " + theme.jewel + " 34% 66%, " + theme.trim + " 66%)",
    }} />;
    case "board": return <span className={s.swatch} style={{
      backgroundImage: "conic-gradient(" + theme.board[0] + " 25%, " + theme.board[1] + " 25% 50%, " +
        theme.board[0] + " 50% 75%, " + theme.board[1] + " 75%)",
      backgroundSize: "50% 50%",
    }} />;
    case "piece": return <ChapterPiece theme={theme} kind="N" white />;
    case "badge": return <ChapterBadge chapter={chapters[index]} />;
    case "house": return <PuzzleHouseArt index={index} status="Completed" />;
    case "bot": return <Portrait index={index} className={s.portrait} />;
    case "medal": return <Medal size={29} color={medals[index].color} />;
  }
}

function RewardTable({ items, account, update, live, notices = false, selected, toggle }: DemoProps & {
  items: Reward[]; notices?: boolean; selected?: string[]; toggle?: (id: string) => void;
}) {
  return <div className={s.rewardList}>
    <div className={s.columns} aria-hidden>
      <span>Item</span><span>Category</span><span>Status</span><span>{notices ? "Notification" : "Override"}</span>
    </div>
    {items.map(item => {
      const open = unlocked(item, account);
      const mode = account.overrides[item.id] ?? "Auto";
      const unread = account.unread.includes(item.id);
      const when = live?.view.earnedAt[item.id] ?? live?.view.settings.dates?.[item.id];
      return <div className={s.row} key={item.id}>
        <div className={s.identity}>
          {toggle && <input type="checkbox" aria-label={"Select " + item.name + " " + item.category} checked={selected?.includes(item.id)} onChange={() => toggle(item.id)} />}
          <span className={s.art} aria-hidden><Artwork item={item} /></span>
          <div><strong>{item.name}</strong><small><span>{item.category} · </span>{item.requirement}</small>
            {when && <small>{live?.view.earnedAt[item.id] ? "Earned " : "Granted "}{new Date(when).toLocaleString()}</small>}
            {live && <button type="button" className={s.notify} disabled={!open} onClick={() => live.choose([item])}><Bell size={13} /> Send notification</button>}
          </div>
        </div>
        <span className={s.category}>{item.category}</span>
        <span className={s.status} data-open={open}>
          {open ? <LockKeyholeOpen size={13} /> : <LockKeyhole size={13} />}{open ? "Unlocked" : "Locked"}
        </span>
        {notices ? <button className={s.secondary} onClick={() => update({
          unread: unread ? account.unread.filter(id => id !== item.id) : [...account.unread, item.id],
        })}>{unread ? <BellOff size={15} /> : <Bell size={15} />}{unread ? "Mark as read" : "Mark as unread"}</button>
          : <div className={s.segment} role="group" aria-label={item.name + " " + item.category}>
            {modes.map(value => <button key={value} data-mode={value} aria-pressed={mode === value}
              onClick={() => live ? live.choose([item], value) : update(override(account, [item], value))}>
              {value === "Auto" ? <WandSparkles /> : value === "Lock" ? <LockKeyhole /> : <LockKeyholeOpen />}{value}
            </button>)}
          </div>}
      </div>;
    })}
    {!items.length && <p className={s.empty}>No matching rewards</p>}
  </div>;
}

export function Village({ account, edit }: { account: Account; edit?: boolean }) {
  const current = levels[Math.min(account.completed, levels.length - 1)];
  return <div className={s.village}>
    <div className={s.kicker}><Map size={16} /> Puzzle Village <span>/</span> Chapter {current.chapter.number}</div>
    <h2>{current.chapter.title}</h2>
    <div className={s.track} aria-hidden>
      {levels.map(level => <i data-done={level.number <= account.completed} key={level.number} />)}
    </div>
    <p>{account.completed === levels.length ? "All levels complete" : "Level " + current.number + " of " + levels.length}</p>
    {edit && <a href={href("Puzzle Village")}>Edit progression <ArrowRight size={15} /></a>}
  </div>;
}

export function Overview({ icons, ...props }: DemoProps & { icons?: Record<string, LucideIcon> }) {
  const { account } = props;
  const earned = achievements.filter(item => unlocked(item, account)).length;
  const stats = [
    { name: "Puzzle rating", icon: Target, value: account.rating.toLocaleString("en-US"), color: "var(--purple)", link: "Puzzle Rating" },
    { name: "Daily streak", icon: Flame, value: account.streak, unit: account.streak === 1 ? "day" : "days", color: "var(--flame)", link: "Daily Streaks" },
    { name: "Achievements", icon: Trophy, value: earned, unit: "/ " + achievements.length, color: "var(--primary)", link: "Achievements" },
    { name: "Active overrides", icon: SlidersHorizontal, value: Object.keys(account.overrides).length, color: "var(--green)", link: "Bulk Actions" },
  ];
  return <>
    <div className={s.summary}>
      <Village account={account} edit />
      <div className={s.stats} data-console-stats={icons ? "" : undefined}>
        {stats.map(({ name, icon, color, value, unit, link }) => {
          const Icon = icons?.[name] ?? icon;
          return <a href={href(link)} key={name}>
            <span><Icon size={17} color={color} /> {name}</span>
            <strong>{value} {unit && <small>{unit}</small>}</strong>
          </a>;
        })}
      </div>
    </div>
    <section className={s.panel}>
      <div className={s.panelHeading}>
        <h2>Quick overrides</h2>
        <a href={href("Unlock Manager")}>Unlock Manager <ArrowRight size={16} /></a>
      </div>
      <RewardTable items={quickRewards} {...props} />
    </section>
  </>;
}

export function Catalog({ page, ...props }: DemoProps & { page: string }) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("All");
  const { account, update, live } = props;
  const [selected, setSelected] = useState<string[]>([]);
  const notices = page === "Notifications";
  const bulk = page === "Bulk Actions";
  const items = (notices ? achievements : rewards).filter(item => {
    if (notices && !unlocked(item, account)) return false;
    if (!notices && !bulk && item.category !== page) return false;
    if (filter === "Overridden" && !account.overrides[item.id]) return false;
    if (filter === "Unlocked" && !unlocked(item, account)) return false;
    if (filter === "Locked" && unlocked(item, account)) return false;
    if (filter === "Unread" && !account.unread.includes(item.id)) return false;
    if (categories.some(category => category === filter) && item.category !== filter) return false;
    return (item.name + " " + item.requirement).toLowerCase().includes(query.trim().toLowerCase());
  });
  const chosen = selected.length ? items.filter(item => selected.includes(item.id)) : items;
  const canSend = chosen.length > 0 && chosen.every(item => unlocked(item, account));
  const filters = notices ? ["Unread"] : ["Overridden", "Unlocked", "Locked", ...(bulk ? categories : [])];

  return <section className={s.panel}>
    <div className={s.panelHeading}>
      <h2>{page} <small>{items.length}</small></h2>
      <div className={s.actions}>
        <label className={s.find}>
          <Search size={16} /><input type="search" aria-label="Find rewards" placeholder="Find rewards…" value={query}
            onChange={event => { setSelected([]); setQuery(event.target.value); }} />
        </label>
        <select aria-label="Filter rewards" value={filter} onChange={event => { setSelected([]); setFilter(event.target.value); }}>
          {["All", ...filters].map(option => <option key={option}>{option}</option>)}
        </select>
      </div>
    </div>
    {(bulk || live) && <div className={s.bulk + " " + s.wrap}>
      <span>{selected.length ? chosen.length + " selected" : "Apply to " + items.length + " matching items"}</span>
      {live && <button className={s.secondary} disabled={!canSend} onClick={() => live.choose(chosen)}><Bell size={15} />Send notification</button>}
      {modes.map(mode => <button key={mode} className={s.secondary} disabled={!chosen.length}
        onClick={() => live ? live.choose(chosen, mode) : update(override(account, items, mode), "Updated " + items.length + " overrides")}>
        {mode === "Auto" ? "Restore auto" : mode + (selected.length ? " selected" : " all")}
      </button>)}
    </div>}
    {notices && <div className={s.bulk}>
      <span>{achievements.filter(item => unlocked(item, account) && account.unread.includes(item.id)).length} unread achievements</span>
      <button className={s.secondary} onClick={() => update({ unread: [] })}><Check size={16} />Mark all as read</button>
    </div>}
    <RewardTable items={items} {...props} notices={notices} selected={selected}
      toggle={live ? id => setSelected(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]) : undefined} />
    {!bulk && !notices && <a className={s.footerLink} href={href("Bulk Actions")}>Manage all rewards <ChevronRight size={16} /></a>}
  </section>;
}
