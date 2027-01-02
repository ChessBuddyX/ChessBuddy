import Image from "next/image";
import { forest, forestPortrait } from "@/lib/forest/cast";
import type { Reaction } from "@/lib/reef/portraits";

export default function ForestPortrait({ avatar, className, source = "", mood = "Neutral" }: {
  avatar: number; className: string; source?: string; mood?: Reaction;
}) {
  return <Image unoptimized alt="" width={128} height={128} className={className}
    src={forestPortrait(forest[avatar], source, source ? mood : "Neutral")} />;
}
