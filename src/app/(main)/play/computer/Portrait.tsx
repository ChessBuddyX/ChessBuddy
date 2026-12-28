import Image from "next/image";
import { bots } from "@/lib/bots";
import { portraitUrl, type Reaction } from "@/lib/reef/portraits";

export default function Portrait({ index, className, source = "", mood = "Neutral" }: {
  index: number; className: string; source?: string; mood?: Reaction;
}) {
  return <Image alt="" unoptimized width={128} height={128} className={className}
    src={portraitUrl(bots[index].id, source, mood)} />;
}
