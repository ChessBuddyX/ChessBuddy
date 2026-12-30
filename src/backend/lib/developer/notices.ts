import type { Notice, Workspace } from "@/lib/developer";
import { isAchievement } from "@/lib/rewards";

export function pending(n: Notice) {
  return n.pending ?? n.ids.filter(id => isAchievement(id) ? n.achievementUnread ?? n.unread : n.unread);
}

export function setPending(n: Notice, ids: string[], now: number) {
  n.pending = ids;
  n.unread = ids.length > 0;
  n.achievementUnread = ids.some(isAchievement);
  if (n.unread) delete n.readAt;
  else n.readAt ??= now;
}

export function prune(workspace: Workspace, now: number) {
  if (workspace.cleared && workspace.cleared.until <= now) delete workspace.cleared;
  workspace.notices = (workspace.notices ?? []).filter(n => {
    // Migrate legacy popup and achievement flags to one per-item read state.
    if (!n.pending) setPending(n, pending(n), n.at);
    if (n.at > now || pending(n).length) return true;
    return now - (n.readAt ?? n.at) < 7 * 86400000;
  });
}
