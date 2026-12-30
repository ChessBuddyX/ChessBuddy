"use client";

import { useEffect, useState } from "react";
import type { DeveloperRole } from "@/types/user";
import { areas, defaults, day, pageSize } from "@/lib/userDirectory";
import {
  advance, changeRole, directoryCsv, interval, owner, sampleAccounts, start, visibleAccounts, type Account,
} from "./sample";
import DirectoryView from "./DirectoryView";

export default function UsersLab() {
  const [viewer, setViewer] = useState<DeveloperRole>("admin");
  const [{ accounts, now }, setDemo] = useState({ accounts: sampleAccounts, now: start });
  const [paused, setPaused] = useState(false);
  const [filters, setFilters] = useState(defaults);
  const { live, query, role, status, sort, page } = filters;
  const admin = viewer === "admin";

  useEffect(() => {
    if (paused) return;
    const timer = setInterval(() => setDemo(prev => {
      const now = prev.now + interval;
      return { accounts: advance(prev.accounts, now), now };
    }), interval);
    return () => clearInterval(timer);
  }, [paused]);

  const visible = visibleAccounts(accounts, viewer);
  const online = (a: Account) => a.area !== "Offline";
  const active = visible.filter(online);
  const recent = (a: Account) => online(a) || now - a.seen < day;
  const joined = (a: Account) => now - a.joined <= 7 * day;
  const search = query.trim().toLowerCase();
  const results = (live ? active : visible).filter(a => {
    if (role && role !== a.role) return false;
    if (search && !a.username.toLowerCase().includes(search) && !a.id.toLowerCase().includes(search)
        && !(admin && a.email.includes(search))) return false;
    if (status === "Online") return online(a);
    if (status === "Active in 24h") return recent(a);
    if (status === "New in 7 days") return joined(a);
    return !status || status === a.area;
  });
  if (sort === "Highest rating") results.sort((a, b) => b.rating - a.rating);
  if (sort === "Newest first") results.sort((a, b) => b.joined - a.joined);
  if (sort === "Username A–Z") results.sort((a, b) => a.username.localeCompare(b.username, "en"));
  const pages = Math.max(1, Math.ceil(results.length / pageSize));
  const index = Math.min(pages - 1, page);
  const offset = index * pageSize;

  return <DirectoryView filters={filters} setFilters={setFilters} preview={{ setViewer, paused, setPaused }}
    data={{
      viewer, owner, now, total: visible.length, online: active.length,
      recent: visible.filter(recent).length, joined: visible.filter(joined).length,
      byArea: Object.fromEntries(areas.map(area => [area, active.filter(a => a.area === area).length])),
      count: results.length, rows: results.slice(offset, offset + pageSize),
    }}
    exportRows={async () => new Blob([directoryCsv(results, viewer) ?? ""], { type: "text/csv;charset=utf-8" })}
    save={async (account, role) => {
      setDemo(prev => ({ ...prev, accounts: changeRole(prev.accounts, viewer, account.id, role) }));
    }} />;
}
