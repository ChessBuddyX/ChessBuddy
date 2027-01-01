import { loadForestPortraits } from "@/lib/forest/loadPortraits";
import ForestLab from "./ForestLab";

export const metadata = { title: "Forest Dojo" };

export default function ForestPage() {
  return <ForestLab portraits={loadForestPortraits()} />;
}
