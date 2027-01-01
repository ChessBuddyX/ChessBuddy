import { NextResponse } from "next/server";
import { devFilter } from "@/backend/lib/auth/devAccess";
import { verifyOrigin } from "@/backend/lib/auth/devPasskey";
import { withAuth } from "@/backend/lib/auth/withAuth";
import { changeUserRole, directoryRequest, exportUsers, isDirectoryUnavailable, listUsers } from "@/backend/lib/developer/directory";
import { createAppError } from "@/backend/lib/errors/createAppError";
import { simulationCookie } from "@/lib/developer";

const headers = { "Cache-Control": "private, no-store" };

// Keep search strings (which may include email addresses) out of URLs.
export const POST = withAuth(async (request, { userId }) => {
  verifyOrigin(request);
  if (request.cookies.has(simulationCookie)) throw createAppError("Exit simulation to view real users.", 403);
  if (request.headers.get("content-type")?.split(";")[0] !== "application/json") {
    throw createAppError("JSON required.", 415);
  }
  const parsed = directoryRequest.safeParse(await request.json().catch(() => null));
  if (!parsed.success) throw createAppError("Invalid directory request.", 400);
  const input = parsed.data;
  try {
    const grant = await devFilter(userId);
    if (input.action === "role") {
      await changeUserRole(grant, input.id, input.expected, input.role);
      return new NextResponse(null, { status: 204, headers });
    }
    if (input.action === "export") {
      return new NextResponse(await exportUsers(grant, input.filters), { headers: {
        ...headers, "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="chessbuddy-users.csv"',
      } });
    }
    return NextResponse.json(await listUsers(grant, input.filters), { headers });
  } catch (error) {
    if (!isDirectoryUnavailable(error)) throw error;
    console.error("[/api/dev/users]", input.action, error.name);
    throw createAppError(input.action === "role"
      ? "Could not confirm the change. Check the current role before trying again."
      : "The user directory is temporarily unavailable. Try again shortly.", 503);
  }
}, "owner");
