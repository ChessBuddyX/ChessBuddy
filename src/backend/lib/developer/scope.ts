import type { NextRequest } from "next/server";
import { simulationCookie, type DeveloperData, type Overlay, type Target } from "@/lib/developer";
import User from "@/backend/models/User";
import { developerIdentity, devFilter } from "../auth/devAccess";
import { connectDB } from "../mongodb";
import { createAppError } from "../errors/createAppError";

export type Player = {
  userId: string;
  settings?: Overlay;
  simulation?: { owner: string; role: string; key: string };
};

export function activeRole(data: DeveloperData | undefined, key: string | undefined, grant: string) {
  const session = data?.session;
  if (session && key && session.key === key && session.grant === grant) return session.role;
}

// The browser can choose neither a Mongo ID nor a role. Resolve both from the
// verified developer's own workspace, even for ordinary game and puzzle routes.
export async function playerFor(request: NextRequest, identity: Player): Promise<Player> {
  const key = request.cookies?.get(simulationCookie)?.value;
  if (!key) return identity;
  const filter = await devFilter(identity.userId);
  const owner = await User.findOne(filter).select("developer.simulationId developer.session").lean();
  const role = activeRole(owner?.developer, key, filter["devAccess.session.hash"]);
  const userId = owner?.developer?.simulationId;
  if (!role || !userId) throw createAppError("Simulation expired. Exit to continue.", 403);
  const acknowledging = request.method === "POST" && ["/api/reward-inbox", "/api/achievements"].includes(request.nextUrl.pathname);
  if (role === "Guest" && request.method !== "GET" && !acknowledging) {
    throw createAppError("Guest preview is read only.", 403);
  }
  return { userId, simulation: { owner: identity.userId, role, key } };
}

export function scope(user: Player) {
  const target: Target = user.simulation ? "simulation" : "real";
  const filter = { ...developerIdentity(user.simulation?.owner ?? user.userId),
    ...(user.simulation && { "developer.session.key": user.simulation.key }) };
  return { target, filter };
}

export async function preferences(user: Player) {
  await connectDB();
  const { filter, target } = scope(user);
  const row = await User.findOne(filter).select("developer." + target + ".settings").lean();
  return row?.developer?.[target]?.settings;
}
