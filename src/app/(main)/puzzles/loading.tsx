import { PuzzleSkeleton } from "./PuzzleHandoff";
import styles from "./Puzzles.module.css";

export default function Loading() {
  return <>
    <div aria-hidden="true" className={styles.mobileModes}>
      <div className="mx-auto max-w-sm rounded-xl border border-border bg-surface p-1">
        <div className="h-(--mode-target)" />
      </div>
    </div>
    <PuzzleSkeleton view="board" />
  </>;
}
