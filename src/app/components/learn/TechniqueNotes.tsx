import type { Technique } from "@/lib/techniques";
import HoverPhrases from "../HoverPhrases";
import s from "./LessonBoard.module.css";

type Notes = Technique | { group: "checkmates"; plan: string; mistake: string };
export default function TechniqueNotes({ drill, practice }: { drill: Notes; practice?: boolean }) {
  const { plan, mistake } = practice && drill.group === "endgames" ? drill.tryNotes : drill;
  const highlight = (text: string, tone: "lime" | "red") =>
    drill.group === "checkmates" ? <HoverPhrases text={text} tone={tone}/> : text;
  return (
    <details className={s.notes}>
      <summary>Plan and common mistake</summary>
      <p>{highlight(plan, "lime")}</p>
      <p><strong>{highlight("Watch out.", "red")}</strong> {highlight(mistake, "red")}</p>
    </details>
  );
}
