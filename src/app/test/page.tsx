import { loadPortrait } from "@/lib/reef/loadPortrait";
import Gallery from "./Gallery";
import { cast } from "@/lib/reef/cast";

export default function TestPage() {
  const portraits = cast.map(loadPortrait);
  return <Gallery portraits={portraits} />;
}
