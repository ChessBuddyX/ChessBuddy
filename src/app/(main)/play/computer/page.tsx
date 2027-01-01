import { bots } from "@/lib/bots";
import { loadPortrait } from "@/lib/reef/loadPortrait";
import Computer from "./Computer";

export const metadata = { title: "Play Computer" };

export default function ComputerPage() {
  return <Computer portraits={bots.map(loadPortrait)} />;
}
