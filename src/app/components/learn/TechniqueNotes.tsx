import type { Technique } from "@/lib/techniques";
import s from "./LessonBoard.module.css";

export default function TechniqueNotes({ drill }: { drill: Technique }) {
  return (
    <details className={s.notes}>
      <summary>Plan and common mistake</summary>
      <p>{drill.plan}</p>
      <p><strong>Watch out.</strong> {drill.mistake}</p>
    </details>
  );
}
