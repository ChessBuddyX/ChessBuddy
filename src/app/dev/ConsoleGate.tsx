import { Suspense } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { getAuthUser } from "@/backend/lib/auth/getAuthUser";
import { devStatus } from "@/backend/lib/auth/devAccess";
import { ConsoleSession, VerifyDeveloper } from "./Access";

async function DeveloperGate({ users }: { users: boolean }) {
  await connection();
  const { userId } = await getAuthUser();
  const status = await devStatus(userId);
  if (!status) notFound();
  if (!status.expiresAt) return <VerifyDeveloper username={status.username} registered={status.registered} />;
  return <ConsoleSession expiresAt={status.expiresAt} users={users} />;
}

export default function ConsoleGate({ users = false }: { users?: boolean }) {
  return <Suspense fallback={<p role="status" className="m-auto p-8">Checking developer access…</p>}>
    <DeveloperGate users={users} />
  </Suspense>;
}
