import ConsoleGate from "../ConsoleGate";

export const metadata = { title: "Users | Developer Console", robots: { index: false, follow: false } };

export default function UsersPage() {
  return <ConsoleGate users />;
}
