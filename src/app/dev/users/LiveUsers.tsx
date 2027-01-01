"use client";

import { useEffect, useRef, useState } from "react";
import DirectoryView from "@/app/test/dev/users/DirectoryView";
import { defaults, pageSize, type Directory, type Filters } from "@/lib/userDirectory";
import c from "@/app/test/dev/console.module.css";

async function request(body: object, signal: AbortSignal) {
  const response = await fetch("/api/dev/users", {
    method: "POST", headers: { "Content-Type": "application/json" },
    cache: "no-store", body: JSON.stringify(body), signal,
  });
  if (!response.ok) {
    const data = await response.json().catch(() => null);
    throw Object.assign(new Error(data?.message || "Unable to reach the user directory."), { status: response.status });
  }
  return response;
}

export default function LiveUsers() {
  const [filters, setFilters] = useState(defaults);
  const [version, setVersion] = useState(0);
  const [result, setResult] = useState<{ data: Directory; filters: Filters; version: number }>();
  const [error, setError] = useState("");
  const operation = useRef<AbortController | null>(null);
  const refresh = () => setVersion(v => v + 1);
  useEffect(() => () => operation.current?.abort(), []);
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    let loading = false;
    async function load() {
      if (loading || document.hidden) return;
      loading = true;
      try {
        const response = await request({ action: "list", filters }, signal);
        const data: Directory = await response.json();
        if (signal.aborted) return;
        const last = Math.max(0, Math.ceil(data.count / pageSize) - 1);
        if (filters.page > last) {
          setFilters({ ...filters, page: last });
          return;
        }
        setResult({ data, filters, version });
        setError("");
      } catch (reason) {
        if (!signal.aborted) {
          setResult(undefined);
          setError(reason instanceof Error ? reason.message : "Unable to load users.");
        }
      } finally { loading = false; }
    }
    const first = setTimeout(load, filters.query ? 250 : 0);
    const poll = setInterval(load, 15000);
    document.addEventListener("visibilitychange", load);
    window.addEventListener("pageshow", load);
    return () => {
      controller.abort();
      clearTimeout(first);
      clearInterval(poll);
      document.removeEventListener("visibilitychange", load);
      window.removeEventListener("pageshow", load);
    };
  }, [filters, version]);

  async function submit(body: object) {
    const controller = new AbortController();
    operation.current = controller;
    try {
      return await request(body, controller.signal);
    } catch (reason) {
      if (reason instanceof Error && "status" in reason) {
        if (reason.status === 403 || reason.status === 401) {
          setResult(undefined);
          setError(reason.message);
        }
        if (reason.status === 409 || reason.status === 503) refresh();
      }
      throw reason;
    }
  }

  if (!result) return <section className={c.box}>
    <h1>Users</h1>
    {error ? <>
      <p role="alert">{error}</p>
      <button className={c.secondary} onClick={refresh}>Retry</button>
    </> : <p role="status">Loading users…</p>}
  </section>;
  return <DirectoryView key={result.data.owner + result.data.viewer} data={result.data}
    filters={filters} setFilters={setFilters} refresh={refresh}
    pending={result.filters !== filters || version !== result.version}
    save={async (account, role) => {
      await submit({ action: "role", id: account.id, expected: account.role, role });
      refresh();
    }}
    exportRows={async () => {
      const response = await submit({ action: "export", filters });
      return response.blob();
    }} />;
}
