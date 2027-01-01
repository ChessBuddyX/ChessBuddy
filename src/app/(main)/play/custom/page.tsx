import CustomBots from "./CustomBots";
import { loadForestPortraits } from "@/lib/forest/loadPortraits";

export const metadata = { title: "Custom bots" };

export default function CustomBotsPage() {
  return <CustomBots portraits={loadForestPortraits()} />;
}
