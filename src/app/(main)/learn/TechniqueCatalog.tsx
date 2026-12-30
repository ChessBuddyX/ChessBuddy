import Link from "next/link";
import { Chess } from "chess.js";
import { ArrowLeft, BookOpen, Check, ChessPawn, Crown, Swords } from "lucide-react";
import { useBoardAppearance } from "@/app/components/chess/ChessBoard";
import { lessonProgress } from "@/lib/learn";
import { techniques, type Technique, type TechniqueGroup } from "@/lib/techniques";
import { tryId } from "@/lib/techniqueGame";
import s from "./TechniqueCatalog.module.css";

export const courseNames = { checkmates: "Checkmates", endgames: "Pawn endgames" };

export function drillLink(drill: Technique, practice = false) {
  return "/learn?tab=" + drill.group + "&drill=" + drill.id + "&mode=" + (practice ? "try" : "learn");
}

export function Diagram({ fen }: { fen: string }) {
  const game = new Chess(fen);
  const orientation = game.turn() === "b" ? "black" : "white";
  const { colors, pieces, boardState, surface, boardTheme } = useBoardAppearance(orientation);
  const squares = game.board().flat();
  if (orientation === "black") squares.reverse();
  return (
    <div className={s.diagram} data-board-state={boardState} style={surface} aria-hidden>
      {squares.map((piece, index) => {
        const Piece = piece && pieces[piece.color + piece.type.toUpperCase()];
        return (
          <span key={index} style={{
            backgroundColor: surface ? "transparent" : colors[(index + Math.floor(index / 8)) % 2],
            backgroundImage: boardTheme?.texture,
          }}>
            {Piece && <Piece />}
          </span>
        );
      })}
    </div>
  );
}

export function TechniqueCatalog({ group, completed }: { group: TechniqueGroup; completed: string[] }) {
  const drills = techniques.filter(item => item.group === group);
  const learned = drills.filter(item => lessonProgress(item, completed) === item.exercises.length).length;
  const passed = drills.filter(item => completed.includes(tryId(item))).length;
  return (
    <section className={s.catalog}>
      <Link className={s.back} href="/learn"><ArrowLeft size={16}/> Back to Learn</Link>
      <header>
        <h1>{courseNames[group]}</h1>
        <nav aria-label="Technique">
          <Link href="/learn?tab=checkmates" aria-current={group === "checkmates" ? "page" : undefined}>
            <Crown size={16}/>Checkmates
          </Link>
          <Link href="/learn?tab=endgames" aria-current={group === "endgames" ? "page" : undefined}>
            <ChessPawn size={16}/>Pawn endgames
          </Link>
        </nav>
      </header>
      <p>{group === "checkmates"
        ? "Learn the mating pattern, then try a random position against Stockfish. Every position has a stalemate trap."
        : "Follow a guided line in Learn, or play the position against Stockfish in Try."}</p>
      <div className={s.totals}>
        <span><BookOpen size={15}/>{learned}/{drills.length} learned</span>
        <span><Swords size={15}/>{passed}/{drills.length} passed</span>
      </div>
      <div className={s.list}>
        {drills.map(drill => {
          const count = lessonProgress(drill, completed);
          const done = count === drill.exercises.length;
          const won = completed.includes(tryId(drill));
          return (
            <article key={drill.id}>
              <Diagram fen={drill.fen}/>
              <div className={s.details}>
                <span className={s.label} data-level={drill.level}>{drill.level} · {drill.goal}</span>
                <h2>{drill.title}</h2>
                <p>{count}/{drill.exercises.length} guided moves · {drill.fen.includes(" w ") ? "White" : "Black"} to play</p>
                <div className={s.actions}>
                  <Link aria-label={"Learn " + drill.title} href={drillLink(drill)}>
                    {done ? <Check size={15}/> : <BookOpen size={15}/>}{done ? "Review" : count ? "Resume" : "Learn"}
                  </Link>
                  <Link aria-label={"Try " + drill.title} href={drillLink(drill, true)}>
                    {won ? <Check size={15}/> : <Swords size={15}/>}Try
                  </Link>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
