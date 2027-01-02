import Link from "next/link";
import { Chess } from "chess.js";
import { ArrowLeft, ArrowRight, BookOpen, Check, ChessBishop, ChessKnight, ChessPawn, ChessQueen, ChessRook, Crown, Layers, Swords } from "lucide-react";
import { endgameTracks, type EndgameTrack } from "@/lib/endgames";
import { useBoardAppearance } from "@/app/components/chess/ChessBoard";
import { lessonProgress } from "@/lib/learn";
import { techniques, type Technique, type TechniqueGroup } from "@/lib/techniques";
import { tryId } from "@/lib/techniqueGame";
import s from "./TechniqueCatalog.module.css";

export const courseNames = { checkmates: "Checkmates", endgames: "Endgames" };

const tracks = {
  pawns: { title: "Pawns", icon: ChessPawn, tip: "Use opposition, win a pawn race or underpromote to avoid stalemate." },
  knights: { title: "Knights", icon: ChessKnight, tip: "Calculate knight jumps, fork two targets and catch a passer with check." },
  bishops: { title: "Bishops", icon: ChessBishop, tip: "Control a promotion diagonal and recognise the wrong bishop fortress." },
  rooks: { title: "Rooks", icon: ChessRook, tip: "Use checking distance, hold the Philidor position and build the Lucena bridge." },
  queens: { title: "Queens", icon: ChessQueen, tip: "Escape checks, force a queen trade and defend with a pawn on the seventh." },
  mixed: { title: "Mixed", icon: Layers, tip: "Compare unlike pieces and decide when a passed pawn is worth more than a rook." },
};

export function trackLink(track: EndgameTrack) {
  return "/learn?tab=endgames&track=" + track;
}

export function drillLink(drill: Technique, practice = false) {
  return "/learn?tab=" + drill.group + "&drill=" + drill.id + "&mode=" + (practice ? "try" : "learn");
}

export function Diagram({ fen, side }: { fen: string; side?: "white" | "black" }) {
  const game = new Chess(fen);
  const orientation = side ?? (game.turn() === "b" ? "black" : "white");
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

export function TechniqueCatalog({ group, completed, track }: {
  group: TechniqueGroup; completed: string[]; track: string | null;
}) {
  const drills = techniques.filter(item => item.group === group);
  const learnedAll = (item: Technique) => lessonProgress(item, completed) === item.exercises.length;
  const learned = drills.filter(learnedAll).length;
  const passed = drills.filter(item => completed.includes(tryId(item))).length;
  const active = endgameTracks.find(key => key === track) ?? "pawns";
  const visible = drills.filter(item => item.group === "checkmates" || item.track === active);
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
            <ChessPawn size={16}/>Endgames
          </Link>
        </nav>
      </header>
      {group === "checkmates" && <p>Learn the mating pattern, then try a random position against Stockfish. Every position has a stalemate trap.</p>}
      <div className={s.totals}>
        <span><BookOpen size={15}/>{learned}/{drills.length} learned</span>
        <span><Swords size={15}/>{passed}/{drills.length} passed</span>
        {group === "checkmates" && (
          <Link className={s.named} href="/learn/named-checkmates">
            Named Checkmates <ArrowRight size={16}/>
          </Link>
        )}
      </div>
      {group === "endgames" && <>
        <nav className={s.tracks} aria-label="Endgame pieces">
          {endgameTracks.map(key => {
            const { title, icon: Icon } = tracks[key];
            const cards = drills.filter(item => item.group === "endgames" && item.track === key);
            const done = cards.filter(learnedAll).length;
            return <Link key={key} href={trackLink(key)} aria-current={active === key ? "page" : undefined}>
              <span><Icon size={17}/>{title}</span>
              <small>{done}/{cards.length} learned</small>
              <progress aria-label={title + " learned"} value={done} max={cards.length}/>
            </Link>;
          })}
        </nav>
        <p>{tracks[active].tip} Learn guides you through one line. Try shuffles five harder positions against Stockfish.</p>
      </>}
      <div className={s.list}>
        {visible.map(drill => {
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
