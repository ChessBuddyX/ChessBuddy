import { navigationStarted } from "./app/buttonGuard";

export function onRouterTransitionStart(url: string, type: "push" | "replace" | "traverse") {
  navigationStarted(url, type);
}

// Register before the App Router. Window popstate listeners can run in
// registration order even when a later listener requests capture.
window.addEventListener("popstate", event => {
  if (!window.dispatchEvent(new Event("chessbuddy:before-history", { cancelable: true }))) {
    event.stopImmediatePropagation();
  }
}, true);
