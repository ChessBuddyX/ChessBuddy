import { cache, Suspense } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { getAuthUser } from "@/backend/lib/auth/getAuthUser";
import { devStatus } from "@/backend/lib/auth/devAccess";
import { ConsoleSession, VerifyDeveloper } from "./Access";

const developerStatus = cache(async () => {
  await connection();
  const { userId } = await getAuthUser();
  const status = await devStatus(userId);
  if (!status) notFound();
  return status;
});

export async function consoleMetadata(title: string) {
  await developerStatus();
  return { title, robots: { index: false, follow: false } };
}

async function DeveloperGate({ users }: { users: boolean }) {
  const status = await developerStatus();
  if (!status.expiresAt) return <VerifyDeveloper username={status.username} registered={status.registered} rpID={status.rpID} unscoped={status.unscoped} />;
  return <ConsoleSession expiresAt={status.expiresAt} users={users} />;
}

export default function ConsoleGate({ users = false }: { users?: boolean }) {
  return <Suspense fallback={null}>
    <DeveloperGate users={users} />
  </Suspense>;
}
