import { apiFetch } from "@/app/clientRequests";
import { useEffect, useRef, useState } from "react";
import { useGuest } from "@/app/components/guest/GuestProvider";
import { Flag, TriangleAlert } from "lucide-react";
import type { LiveGame } from "./liveGame";

type Intent = { proceed?: () => void };

export default function LeaveGuard({ game, resign }: {
  game: LiveGame;
  resign: (proceed?: () => void) => void;
}) {
  const { guest } = useGuest();
  const [intent, ask] = useState<Intent | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (!intent) return;
    const popup = dialog.current!;
    popup.showModal();
    return () => popup.close();
  }, [intent]);

  useEffect(() => {
    if (guest) return;
    const original = location.href;
    const state = history.state;
    const nav = (window as Window & { navigation?: { currentEntry?: { index: number } } }).navigation;
    const index = nav?.currentEntry?.index;

    function click(event: MouseEvent) {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey ||
          event.shiftKey || event.altKey || !(event.target instanceof Element)) return;
      const link = event.target.closest<HTMLAnchorElement>("a[href]");
      if (!link || link.hasAttribute("download") || (link.target && link.target !== "_self")) return;
      const url = new URL(link.href);
      if (url.protocol !== "http:" && url.protocol !== "https:") return;
      event.preventDefault();
      event.stopImmediatePropagation();
      ask({ proceed: () => location.assign(url.href) });
    }

    // Same-document history traversal fires popstate after the address has changed.
    // Restore the match entry before the app router can render the destination.
    function backOrForward(event: Event) {
      event.preventDefault();
      const target = location.href;
      const current = nav?.currentEntry?.index;
      if (index !== undefined && current !== undefined && current !== index) {
        history.go(index - current);
        ask({ proceed: () => history.go(current - index) });
      } else if (target !== original) {
        history.pushState(state, "", original);
        ask({ proceed: () => history.back() });
      }
    }

    function warn(event: BeforeUnloadEvent) {
      if (game.snapshot().result) return;
      event.preventDefault();
      event.returnValue = true;
    }

    // beforeunload can be cancelled. Only commit the loss on actual departure.
    function depart() {
      if (!game.act("resign", Date.now())) return;
      const body = JSON.stringify({ botGame: game.snapshot().record });
      if (!navigator.sendBeacon?.("/api/games", new Blob([body], { type: "application/json" }))) {
        void apiFetch("/api/games", { method: "POST", body, keepalive: true,
          headers: { "Content-Type": "application/json" } }).catch(() => {});
      }
    }

    function restore(event: PageTransitionEvent) {
      if (event.persisted && game.snapshot().result) location.reload();
    }

    document.addEventListener("click", click, true);
    window.addEventListener("chessbuddy:before-history", backOrForward);
    window.addEventListener("beforeunload", warn);
    window.addEventListener("pagehide", depart);
    window.addEventListener("pageshow", restore);
    return () => {
      document.removeEventListener("click", click, true);
      window.removeEventListener("chessbuddy:before-history", backOrForward);
      window.removeEventListener("beforeunload", warn);
      window.removeEventListener("pagehide", depart);
      window.removeEventListener("pageshow", restore);
    };
  }, [game, guest]);

  return <>
    <button className="inline-flex min-h-8 items-center gap-1 rounded-md border border-border px-2 text-xs hover:border-gold hover:text-gold"
      onClick={() => ask({})}><Flag size={13} /> Resign</button>
    {intent && <dialog ref={dialog} aria-labelledby="leave-title" aria-describedby="leave-info"
      onCancel={() => ask(null)}
      className="fixed inset-x-0 top-5 bottom-auto mx-auto w-[calc(100%-2rem)] max-w-xs rounded-xl border border-gold/40 bg-surface p-3 text-inherit shadow-xl backdrop:bg-black/60">
      <h2 id="leave-title" className="flex items-center gap-2 text-sm font-semibold">
        <TriangleAlert size={16} className="text-gold" />{intent.proceed ? "Leave this game?" : "Resign this game?"}
      </h2>
      <p id="leave-info" className="my-2 text-xs text-muted">
        {intent.proceed ? "Leaving" : "Resigning"} {guest ? "ends this unsaved game." : "ends the game and counts as a loss."}
      </p>
      <div className="grid grid-cols-2 gap-2 [&>button]:rounded-md [&>button]:border [&>button]:border-border [&>button]:py-2 [&>button]:text-xs [&>button]:font-semibold [&>button:hover]:bg-gold [&>button:hover]:text-primary-foreground">
        <button onClick={() => ask(null)}>No</button>
        <button onClick={() => resign(intent.proceed)}>Yes</button>
      </div>
    </dialog>}
  </>;
}
