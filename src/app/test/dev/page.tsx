import { redirect } from "next/navigation";
import ConsoleLab from "./ConsoleLab";

export const metadata = { title: "Console Demo" };

export default function DemoPage() {
  if (process.env.NODE_ENV === "production") redirect("/dev");
  return <ConsoleLab />;
}
