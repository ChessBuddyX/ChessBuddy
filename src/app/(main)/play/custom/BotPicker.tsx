import { useMemo } from "react";
import { Users } from "lucide-react";
import OriginMenu from "@/app/components/OriginMenu";
import type { CustomBot } from "@/lib/customBots";
import ForestPortrait from "./ForestPortrait";
import s from "./custom.module.css";

export default function BotPicker({ library, selected, choose }: {
  library: CustomBot[];
  selected?: CustomBot;
  choose: (bot: CustomBot) => void;
}) {
  const byId = useMemo(() => new Map(library.map(bot => [bot.id, bot])), [library]);
  return <OriginMenu label="Choose a saved bot" className={s.picker} maxHeight={300}
    value={selected?.id ?? ""} options={Array.from(byId.keys())}
    format={id => {
      const bot = byId.get(id);
      return bot ? bot.name + ", " + bot.rating : "No bot selected";
    }}
    renderOption={id => {
      const bot = byId.get(id);
      return <span className={s.botRow}>
        {bot ? <>
          <ForestPortrait avatar={bot.avatar} className="size-8 shrink-0" />
          <span className="truncate">{bot.name}</span>
          <span className={s.botRating}>{bot.rating}</span>
        </> : <><Users size={17} /> Choose a saved bot</>}
      </span>;
    }}
    onSelect={id => choose(byId.get(id)!)} />;
}
