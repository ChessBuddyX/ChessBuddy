import { Buddy } from "@/app/components/ToTChat";
import type { BuddyName } from "@/app/buddyChat";
import { perks, type Run } from "./game";
import styles from "./Rush.module.css";

export default function RushBuddy({ name, run }: { name: BuddyName; run?: Run }) {
  const result = run?.phase === "feedback" ? run.history.at(-1) : undefined;
  const mood = result ? result.missed ? "alert" : "celebration" : "idle";
  return <div className={styles.buddy} data-triggered={!!result?.perk}>
    <span aria-hidden="true" className={styles.avatar}><Buddy name={name} mood={mood} /></span>
    <div>
      <strong>{name}</strong>
      <span aria-live="polite">{result?.perk ?? (run?.perkUsed ? "Perk used" : perks[name])}</span>
    </div>
  </div>;
}
