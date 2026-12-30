import ConsoleGate, { consoleMetadata } from "../ConsoleGate";

export function generateMetadata() {
  return consoleMetadata("Users | Developer Console");
}

export default function UsersPage() {
  return <ConsoleGate users />;
}
