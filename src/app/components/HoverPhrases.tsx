import { replyPhrases } from "../buddyChat";
import styles from "./HoverPhrases.module.css";

export default function HoverPhrases({ text, tone }: { text: string; tone?: "lime" | "red" }) {
  return replyPhrases(text).map((phrase, i) => (
    <span key={i} className={styles.phrase} data-tone={tone}>{phrase}</span>
  ));
}
