const controls = 'button, [role="button"], input[type="button"], input[type="submit"], input[type="image"], input[type="reset"], a[href]';
const repeatDelay = 350;
type ObserveRequests = (notify: (request: Promise<unknown>) => void) => () => void;

// Links in different menus (or a remounted link) can point at the same route.
// Track the actual Next transition, so a canceled game-exit dialog doesn't lock it.
let transition: { from: string; to: string; started: number } | undefined;

export function navigationStarted(href: string, type: "push" | "replace" | "traverse") {
  const from = window.location.href;
  const to = new URL(href, from).href;
  transition = type === "traverse" || from === to ? undefined : { from, to, started: performance.now() };
}

export function duplicateNavigation(href: string) {
  const from = window.location.href;
  const url = new URL(href, from);
  if (url.origin !== window.location.origin || url.hash) return false;
  // A commit changes location. Allow retry if a transition failed to commit.
  if (transition && (transition.from !== from || performance.now() - transition.started >= 15_000)) {
    transition = undefined;
  }
  return url.href === (transition?.to ?? from);
}

function controlFor(event: Event) {
  if (!(event.target instanceof Element)) return null;
  return event.type === "submit" ? event.target : event.target.closest(controls);
}

// Capture before React handlers, including controls in dialogs and portals.
export function installButtonGuard(observe?: ObserveRequests) {
  const last = new WeakMap<Element, number>();
  const busy = new WeakMap<Element, number>();
  let submitting = new WeakSet<Element>();
  let activation: WeakRef<Event> | undefined;

  // Only requests started during this event belong to the control. A background
  // refresh or a later unrelated action must never keep the button locked.
  const unsubscribe = observe?.(request => {
    const event = activation?.deref();
    if (!event?.eventPhase) return;
    const control = controlFor(event);
    if (!control) return;
    busy.set(control, (busy.get(control) ?? 0) + 1);
    const release = () => {
      const remaining = (busy.get(control) ?? 1) - 1;
      if (remaining) busy.set(control, remaining);
      else busy.delete(control);
    };
    request.then(release, release);
  });

  function guard(event: Event) {
    activation = undefined;
    if (event.defaultPrevented) return;
    const control = controlFor(event);
    if (!control) return;
    if (control.tagName === "A") {
      if (event instanceof MouseEvent &&
          (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey)) return;
      const link = control as HTMLAnchorElement;
      if (link.hasAttribute("download") || (link.target && link.target !== "_self")) return;
      if (link.href && duplicateNavigation(link.href)) {
        // Let onClick close a mobile menu while preventing Next's route refresh.
        event.preventDefault();
        return;
      }
    }
    // Local tab switches handle their own history and allow a rapid A → B → A.
    if (control.hasAttribute("data-allow-repeat")) return;
    const previous = last.get(control);
    const now = performance.now();
    last.set(control, now);
    if (busy.has(control) || submitting.has(control) || (previous !== undefined && now - previous < repeatDelay)) {
      event.preventDefault();
      event.stopImmediatePropagation();
      return;
    }
    if (observe) activation = new WeakRef(event);
  }

  // OAuth uses native form navigation, so there is no fetch promise to observe.
  // Check after React handlers so client-side validation can cancel submission.
  function nativeSubmit(event: Event) {
    if (event.defaultPrevented || !(event.target instanceof Element)) return;
    if (event.target.getAttribute("action")?.startsWith("/api/")) submitting.add(event.target);
  }
  function restore() {
    transition = undefined;
    submitting = new WeakSet();
  }
  const options = { capture: true };
  window.addEventListener("click", guard, options);
  window.addEventListener("submit", guard, options);
  window.addEventListener("submit", nativeSubmit);
  window.addEventListener("pageshow", restore);
  window.addEventListener("popstate", restore);
  return () => {
    unsubscribe?.();
    window.removeEventListener("click", guard, options);
    window.removeEventListener("submit", guard, options);
    window.removeEventListener("submit", nativeSubmit);
    window.removeEventListener("pageshow", restore);
    window.removeEventListener("popstate", restore);
  };
}
