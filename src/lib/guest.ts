// A session-only UI marker. It never grants access to account data.
export const guestCookie = "cb-guest";

export function guestDestination(path: string) {
  return /^\/(?:dashboard|games(?:\/[^/]+(?:\/review)?)?|analysis|learn(?:\/named-checkmates)?|puzzles|settings(?:\/appearance)?|openings(?:\/[^/]+)?|play(?:\/computer|\/local)?)?$/.test(path);
}

export function authDestination(value: string | null) {
  if (!value || !value.startsWith("/") || value.startsWith("//") || /[\\\x00-\x1f]/.test(value)) return "/";
  const url = new URL(value, "https://chess.invalid");
  if (url.origin !== "https://chess.invalid" || url.pathname.startsWith("//") || /^\/(login|signup|forgot-password|reset-password)(\/|$)/.test(url.pathname)) return "/";
  return url.pathname + url.search + url.hash;
}
