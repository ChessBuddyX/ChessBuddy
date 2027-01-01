"use client";

import { Medal } from "lucide-react";
import { rewards, type Reward } from "@/lib/rewards";
import { medals } from "@/lib/botMastery";
import { chapterThemes } from "../themes";
import { Buddy } from "./ToTChat";
import { ChapterPiece } from "./chess/ChapterPieces";
import { LegendaryCard } from "./LegendaryCard";
import { ChapterBadge, VillageCard } from "./puzzles/VillageCard";
import { MythicCard } from "./puzzles/EternalPawn";
import { chapters, levels } from "./puzzles/village";
import { useGameStartSound } from "../hooks/chess/useMoveSound";
import s from "./RewardCelebration.module.css";

export function noticeItems(ids: string[]) {
  return rewards.filter(item => ids.includes(item.id));
}
export function noticeTitle(items: Reward[]) {
  if (items.length === 1) return items[0].name + " · " + items[0].category;
  return items.length + " rewards";
}

function Prize({ item, animate }: { item: Reward; animate: boolean }) {
  const { index } = item;
  const theme = chapterThemes[index];
  if (item.id === "mythic") return <MythicCard animate={animate} />;
  switch (item.art) {
    case "bot": return <LegendaryCard index={index} />;
    case "house": return <VillageCard level={levels[index]} rarity="Common" reveal={animate} />;
    case "badge": return <ChapterBadge chapter={chapters[index]} />;
    case "buddy": return <Buddy name={item.name} mood={animate ? "celebration" : "idle"} />;
    case "medal": return <Medal size={88} color={medals[index].color} />;
    case "piece": return <ChapterPiece theme={theme} kind="N" white />;
    case "board": return <div className={s.square} style={{
      background: "conic-gradient(" + theme.board[0] + " 25%, " + theme.board[1] + " 25% 50%, " + theme.board[0] +
        " 50% 75%, " + theme.board[1] + " 75%) 0 0 / 25% 25%",
    }} />;
    case "theme": return <div className={s.square} style={{ background: "linear-gradient(135deg," +
      theme.ebony[0] + " 33%, " + theme.jewel + " 33% 66%, " + theme.trim + " 66%)" }} />;
  }
}

export function RewardCelebration({ items, sound, animation }: { items: Reward[]; sound: boolean; animation: boolean }) {
  useGameStartSound(sound ? "reward" : undefined);
  return <div className={s.preview}>
    {items.slice(0, 1).map(item => <div key={item.id} className={s.prize} data-animate={animation}>
      <Prize item={item} animate={animation} />
    </div>)}
    <strong>{noticeTitle(items)}</strong>
    {items.length > 1 && <ul>{items.map(item => <li key={item.id}>{item.name} · {item.category}</li>)}</ul>}
  </div>;
}
