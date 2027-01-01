import Link from "next/link";
import { ArrowRight } from "lucide-react";
import MobileBoardAnimation from "./MobileBoardAnimation";
import styles from "./MobileHero.module.css";

export default function MobileHero() {
  return (
    <section className={styles.hero} aria-label="ChessBuddy introduction">
      <div className={styles.layout}>
        <div className={styles.copy}>
          <p>Légal’s mate</p>
          <h1>Lose a queen.<br /><em>Win the game.</em></h1>
        </div>
        <MobileBoardAnimation />
        <Link className={styles.action} href="/analysis">
          Try the workspace <ArrowRight size={19} />
        </Link>
      </div>
    </section>
  );
}
