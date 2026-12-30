import { loadPortrait } from "@/lib/reef/loadPortrait";
import { cast } from "@/lib/reef/cast";
import Gallery from "./Gallery";

export const metadata = { title: "Reef" };

export default function ReefPage() {
  return <Gallery portraits={cast.map(loadPortrait)} />;
}
