const controls = 'button, [role="button"], input[type="button"], input[type="submit"], input[type="image"], input[type="reset"], a[href]';
const repeatDelay = 350;

// Capture before React handlers, including controls in dialogs and portals.
export function installButtonGuard() {
  const last = new WeakMap<Element, number>();
  function guard(event: Event) {
    if (event.defaultPrevented || !(event.target instanceof Element)) return;
    const control = event.type === "submit" ? event.target : event.target.closest(controls);
    if (!control) return;
    // Preserve modified link clicks such as opening a game in a new tab.
    if (control.tagName === "A" && event instanceof MouseEvent &&
        (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey)) return;
    const previous = last.get(control);
    const now = performance.now();
    last.set(control, now);
    if (previous !== undefined && now - previous < repeatDelay) {
      event.preventDefault();
      event.stopImmediatePropagation();
    }
  }
  const options = { capture: true };
  window.addEventListener("click", guard, options);
  window.addEventListener("submit", guard, options);
  return () => {
    window.removeEventListener("click", guard, options);
    window.removeEventListener("submit", guard, options);
  };
}
