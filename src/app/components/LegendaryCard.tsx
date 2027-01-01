"use client";

import { useLayoutEffect, useRef, type CSSProperties } from "react";
import { Crown, LockKeyhole, Star } from "lucide-react";
import Portrait from "@/app/(main)/play/computer/Portrait";
import { bots } from "@/lib/bots";
import styles from "./LegendaryCard.module.css";

const titles: Record<string, string> = {
  inkadori: "Conqueror of the Coral Reef",
  clawgisaki: "Breaker of the Crimson Claws",
  fushigill: "Master of the Abyss",
  flowjo: "The One Beyond Infinity",
  spikuna: "Slayer of the Abyssal King",
};

export function LegendaryCard({ index }: { index: number }) {
  const bot = bots[index];
  return <span className={styles.card} style={{ "--aura": bot.color } as CSSProperties}>
    <span className={styles.rank}>Legendary</span>
    <Crown className={styles.crown} fill="currentColor" />
    <Portrait index={index} className={styles.hero} />
    <span className={styles.name}>{bot.name}</span>
    <strong>{titles[bot.id]}</strong>
    <span className={styles.stars}>{bots.map(({ id }) => <Star key={id} fill="currentColor" />)}</span>
  </span>;
}

export function LegendaryUnlock({ index, close }: { index: number; close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return <dialog className={styles.dialog} ref={ref} onCancel={close} aria-label="Legendary card unlocked">
    <div className={styles.stage}>
      <div className={styles.seal}><LockKeyhole size={42} /></div>
      <LegendaryCard index={index} />
    </div>
    <h2>Legendary card unlocked</h2>
    <button type="button" onClick={close}>Continue</button>
  </dialog>;
}
