"use client";

import { apiFetch } from "@/app/clientRequests";
import { useEffect, useRef, useState } from "react";
import { Bell } from "lucide-react";
import type { Notice } from "@/lib/developer";
import { noticeItems, noticeTitle, RewardCelebration } from "@/app/components/RewardCelebration";

const endpoint = "/api/reward-inbox";
export default function RewardInbox() {
  const [notices, setNotices] = useState<Notice[]>([]);
  const [selected, select] = useState<Notice>();
  const [error, setError] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    let request: AbortController | undefined;
    let checkedAt = 0;
    async function refresh() {
      clearTimeout(timer);
      request?.abort();
      const controller = request = new AbortController();
      let delay = 30000;
      try {
        const response = await apiFetch(endpoint, { cache: "no-store", signal: controller.signal });
        if (!response.ok) return;
        const data: { notices: Notice[]; next?: number; enabled: boolean } = await response.json();
        if (controller.signal.aborted) return;
        checkedAt = document.hidden ? 0 : Date.now();
        setNotices(data.notices);
        select(previous => data.notices.find(n => n.id === previous?.id && (!n.seen || previous.seen)) ??
          (document.hidden ? undefined : data.notices.find(n => !n.seen && n.popup)));
        if (data.next) delay = Math.min(delay, Math.max(500, data.next - Date.now()));
        if (data.enabled) timer = setTimeout(refresh, delay);
      } catch { /* Retry on focus. */ }
      finally { if (request === controller) request = undefined; }
    }
    function onFocus() {
      if (!request && Date.now() - checkedAt >= 5000) void refresh();
    }
    void refresh();
    window.addEventListener("focus", onFocus);
    const channel = typeof BroadcastChannel === "undefined" ? null : new BroadcastChannel("cb-rewards");
    if (channel) channel.onmessage = refresh;
    return () => {
      clearTimeout(timer);
      request?.abort();
      channel?.close();
      window.removeEventListener("focus", onFocus);
    };
  }, []);
  useEffect(() => {
    if (selected) dialog.current?.showModal();
    else dialog.current?.close();
  }, [selected]);
  async function dismiss() {
    if (!selected) return;
    if (!selected.seen) {
      try {
        const response = await apiFetch(endpoint, { method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id: selected.id }) });
        if (!response.ok || !(await response.json()).ok) throw new Error();
        setNotices(list => list.map(n => n.id === selected.id ? { ...n, seen: true } : n));
        if (typeof BroadcastChannel !== "undefined") {
          const channel = new BroadcastChannel("cb-rewards");
          channel.postMessage("visited");
          channel.close();
        }
        setError(false);
      } catch { setError(true); }
    }
    select(notices.find(n => n.id !== selected.id && !n.seen && n.popup));
  }
  const unread = notices.filter(n => n.unread).length;
  if (!unread && !selected && !error) return null;
  return <>
    {unread > 0 && <details className="mb-5 rounded-xl border border-border bg-surface p-4">
      <summary className="flex cursor-pointer items-center gap-2 font-semibold">
        <Bell size={17} className="text-primary" /> Reward notifications · {unread} unread
      </summary>
      <div className="mt-2 max-h-64 overflow-auto">
        {notices.map(n => <button key={n.id} className="flex w-full flex-wrap items-center justify-between gap-2 border-t border-border py-2 text-left"
          onClick={() => select(n)}>
          <span>{n.unread && <strong className="text-primary">New · </strong>}{noticeTitle(noticeItems(n.ids))}</span>
          <small>{new Date(n.at).toLocaleString()}</small>
        </button>)}
      </div>
    </details>}
    {error && <p role="alert">Could not mark this notification as read.</p>}
    <dialog ref={dialog} aria-label="Reward notification" onCancel={e => { e.preventDefault(); void dismiss(); }}
      className="m-auto max-h-[90dvh] w-96 max-w-[92vw] rounded-2xl border border-border bg-surface p-6 text-center text-foreground backdrop:bg-black/70">
      {selected && <RewardCelebration key={selected.id} items={noticeItems(selected.ids)} {...selected} />}
      <button className="mt-5 rounded-lg bg-primary px-5 font-semibold text-primary-foreground" onClick={dismiss}>Got it</button>
    </dialog>
  </>;
}
