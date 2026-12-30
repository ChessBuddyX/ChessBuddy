import ConsoleGate, { consoleMetadata } from "./ConsoleGate";

export function generateMetadata() {
  return consoleMetadata("Developer Console");
}

export default function DeveloperPage() {
  return <ConsoleGate />;
}
