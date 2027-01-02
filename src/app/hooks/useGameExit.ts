import { useEffect, useState } from "react";

type ExitIntent = { proceed?: () => void };
type Options = {
  enabled?: boolean;
  warnOnUnload?: boolean;
  navigate?: (href: string) => void;
};

// An empty intent ends the game in place. A navigation intent also remembers
// the original destination until the player confirms or cancels.
export function useGameExit({ enabled = true, warnOnUnload = false, navigate }: Options) {
  const [intent, ask] = useState<ExitIntent | null>(null);

  useEffect(() => {
    if (!enabled) return;
    const original = location.href;
    const state = history.state;
    const nav = (window as Window & { navigation?: { currentEntry?: { index: number } } }).navigation;
    const index = nav?.currentEntry?.index;
    const controller = new AbortController();
    const { signal } = controller;

    function request(navigate: () => void) {
      ask({ proceed: () => {
        // Let the confirmed click or traversal through exactly once, including
        // when React has not yet unmounted the active board.
        controller.abort();
        navigate();
      } });
    }

    function click(event: MouseEvent) {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey ||
          event.shiftKey || event.altKey || !(event.target instanceof Element)) return;
      const link = event.target.closest<HTMLAnchorElement>("a[href]");
      if (!link || link.hasAttribute("download") || (link.target && link.target !== "_self")) return;
      const url = new URL(link.href);
      if (url.protocol !== "http:" && url.protocol !== "https:") return;
      event.preventDefault();
      // Allow Link's onClick to close the mobile drawer or tab popover while
      // preventDefault holds the route change until the player confirms.
      if (!navigate) event.stopImmediatePropagation();
      if (navigate && url.href === original) return;
      request(() => {
        if (navigate && url.origin === location.origin) navigate(url.href);
        else location.assign(url.href);
      });
    }

    // instrumentation-client fires this before the App Router sees popstate.
    // Restore the original entry while the player decides whether to leave.
    function backOrForward(event: Event) {
      event.preventDefault();
      const current = nav?.currentEntry?.index;
      if (index !== undefined && current !== undefined && current !== index) {
        history.go(index - current);
        request(() => history.go(current - index));
      } else if (location.href !== original) {
        history.pushState(state, "", original);
        request(() => history.back());
      }
    }

    function beforeUnload(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = true;
    }

    document.addEventListener("click", click, { capture: true, signal });
    window.addEventListener("chessbuddy:before-history", backOrForward, { signal });
    if (warnOnUnload) window.addEventListener("beforeunload", beforeUnload, { signal });
    return () => controller.abort();
  }, [enabled, warnOnUnload, navigate]);

  return { intent, ask };
}
