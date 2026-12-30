import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import {
  type LucideIcon, Bell, ArrowLeft, Bot, Braces, ChevronDown, ChevronRight, ChessPawn,
  CirclePlay, Flag, LayoutGrid, LockKeyholeOpen, Map, Palette, Search, Trophy,
  UserRoundCog, Users, Layers, X,
} from "lucide-react";
import s from "./console.module.css";

export const sections = [
  { name: "Overview", icon: LayoutGrid, children: [] },
  { name: "Unlock Manager", icon: LockKeyholeOpen, children: ["Buddies", "Themes", "Boards", "Pieces", "Bulk Actions"] },
  { name: "Progression", icon: Map, children: ["Puzzle Village", "Puzzle Rating", "Daily Streaks", "Bot Mastery"] },
  { name: "Achievements", icon: Trophy, children: ["Cards", "Badges", "Notifications"] },
  { name: "Animation Playground", icon: CirclePlay, children: [] },
  { name: "Chess Sandbox", icon: ChessPawn, children: [] },
  { name: "AI & Buddies", icon: Bot, children: [] },
  { name: "Account Simulation", icon: UserRoundCog, children: [] },
  { name: "Feature Flags", icon: Flag, children: [] },
  { name: "Dev Cosmetics", icon: Palette, children: [] },
  { name: "Save States", icon: Layers, children: [] },
  { name: "Developer Utilities", icon: Braces, children: [] },
  { name: "Notification Center", icon: Bell, children: [] },
];

const users = { name: "Users", icon: Users, children: [] };
const groups = [
  { title: "Workspace", items: [...sections.slice(0, 4), users] },
  { title: "Playground", items: sections.slice(4, 8) },
  { title: "System", items: sections.slice(8) },
];

export function href(name: string, fromUsers = false, live = false) {
  const root = live ? "/dev" : "/test/dev";
  if (name === users.name) return root + "/users";
  return (fromUsers ? root : "") + "#" + name.toLowerCase().replaceAll(" & ", "-").replaceAll(" ", "-");
}

const destinations = [...sections, users].flatMap(section => [section.name, ...section.children].map(name => ({ section, name })));
function subscribe(listener: () => void) {
  window.addEventListener("hashchange", listener);
  return () => window.removeEventListener("hashchange", listener);
}

export function useDestination(fromUsers = false) {
  const hash = useSyncExternalStore(subscribe, () => window.location.hash, () => "");
  if (fromUsers) return { section: users, page: users.name };
  const { section, name } = destinations.find(d => href(d.name) === hash) ?? destinations[0];
  return { section, page: name === section.name ? section.children[0] ?? name : name };
}

export function Navigation({ current, page, close, lock, icons }: {
  icons?: Record<string, LucideIcon>;
  current: string; page: string; close?: () => void; lock?: () => void;
}) {
  const [expanded, setExpanded] = useState<string | null>(current);
  const fromUsers = current === users.name;
  return <div className={s.rail}>
    <div className={s.brand}>
      <div>Chess<span>Buddy</span></div> <span>DEV</span>
      {close && <button className={s.iconButton} aria-label="Close menu" onClick={close}><X size={20} /></button>}
    </div>
    <nav aria-label="Developer console">
      {groups.map(group => <div key={group.title}>
        <h2>{group.title}</h2>
        {group.items.map(({ name, icon, children: original }) => {
          if (!lock && name === "Notification Center") return null;
          const children = lock ? original.filter(child => child !== "Notifications") : original;
          const Icon = icons?.[name] ?? icon;
          const active = name === current;
          const open = expanded === name;
          return <div key={name}>
            <div className={s.navRow} data-active={active}>
              <a href={href(name, fromUsers, !!lock)} aria-current={active ? "page" : undefined}
                onClick={() => { setExpanded(name); close?.(); }}>
                <Icon size={18} />{name}
              </a>
              {children.length > 0 && <button aria-expanded={open} aria-label={name + " submenu"}
                onClick={() => setExpanded(open ? null : name)}>
                {open ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
              </button>}
            </div>
            {open && children.length > 0 && <div className={s.subnav}>
              {children.map(child => <a key={child} href={href(child, fromUsers, !!lock)} onClick={close}
                aria-current={page === child ? "page" : undefined}>{child}</a>)}
            </div>}
          </div>;
        })}
      </div>)}
    </nav>
    {lock ? <button className={s.back} onClick={lock}><ArrowLeft size={17} /> Lock &amp; exit to settings</button>
      : <Link prefetch={false} href="/test" className={s.back}><ArrowLeft size={17} /> Back to design lab</Link>}
  </div>;
}

export function ToolSearch({ close, live, fromUsers }: { close: () => void; live?: boolean; fromUsers?: boolean }) {
  const [query, setQuery] = useState("");
  const matches = destinations.filter(({ name }) =>
    (live ? name !== "Notifications" : name !== "Notification Center") &&
    name.toLowerCase().includes(query.trim().toLowerCase()));
  return <>
    <div className={s.searchField}>
      <Search size={19} />
      <input type="search" aria-label="Search tools" placeholder="Search tools…" value={query}
        onChange={event => setQuery(event.target.value)}
        onKeyDown={event => {
          if (event.key === "Enter" && matches.length) {
            window.location.assign(href(matches[0].name, fromUsers, live));
            close();
          }
        }} />
      <button onClick={close} aria-label="Close search"><X size={18} /></button>
    </div>
    <div className={s.results}>
      {matches.map(({ section, name }) => <a key={name} href={href(name, fromUsers, live)} onClick={close}>
        <section.icon size={17} />{name}
        {section.name !== name && <small>{section.name}</small>}
      </a>)}
      {!matches.length && <p>No matching tools</p>}
    </div>
  </>;
}
