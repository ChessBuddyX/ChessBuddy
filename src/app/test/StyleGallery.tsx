import { memo, useState } from "react";
import Link from "next/link";
import { Chess } from "chess.js";
import { Chessboard } from "react-chessboard";
import {
  ArrowUpRight, BookOpen, Boxes, ChessKnight, ChevronLeft, ChevronRight,
  CircleDot, Layers, LayoutGrid, Puzzle, Swords,
} from "lucide-react";
import css from "./StyleGallery.module.css";

const styles = [
  { name: "Glassmorphism", skin: css.glass, icon: Layers },
  { name: "Neumorphism", skin: css.soft, icon: CircleDot },
  { name: "Minimal", skin: css.minimal, icon: LayoutGrid },
  { name: "Neobrutalism", skin: css.bold, icon: Boxes },
];

const features = [
  { name: "Analyze", href: "/games", icon: Swords },
  { name: "Openings", href: "/openings", icon: BookOpen },
  { name: "Puzzles", href: "/puzzles", icon: Puzzle },
];

function LandingPreview() {
  return (
    <article>
      <h3 className="mb-3 font-semibold">Landing page</h3>
      <div className={css.scene}>
        <div className={css.bar}>
          <ChessKnight className="text-primary" /> ChessBuddy
          <Link href="/games" className="ml-auto">My games <ArrowUpRight /></Link>
        </div>
        <div className={css.hero}>
          <div>
            <p className={css.tag}>ChessBuddy</p>
            <strong>Understand<br /><span className="text-primary">every move.</span></strong>
            <Link className={css.action} href="/games">Start analyzing <ArrowUpRight /></Link>
          </div>
          <div className={css.emblem} aria-hidden="true">
            <ChessKnight strokeWidth={1.25} />
          </div>
        </div>
        <div className={css.links}>
          {features.map(({ name, icon: Icon, href }) => (
            <Link key={name} href={href}><Icon />{name}</Link>
          ))}
        </div>
      </div>
    </article>
  );
}

const moves = ["e4", "e5", "Nf3", "Nc6", "Bc4", "Bc5", "c3", "Nf6"];
function openingPositions() {
  const game = new Chess();
  return [game.fen(), ...moves.map((move) => game.move(move).after)];
}
const positions = openingPositions();

type BoardColors = { light: string; dark: string };

function WorkspacePreview({ light, dark }: BoardColors) {
  const [ply, setPly] = useState(6);
  return (
    <article>
      <h3 className="mb-3 font-semibold">Workspace</h3>
      <div className={css.scene}>
        <div className={css.bar}>
          <ChessKnight className="text-primary" /> Italian Game
          <span className="ml-auto text-muted">{ply % 2 ? "Black" : "White"} to move</span>
        </div>
        <div className={css.workspace}>
          <div className={css.board}>
            <Chessboard options={{
              id: "style-opening",
              position: positions[ply],
              lightSquareStyle: { backgroundColor: light },
              darkSquareStyle: { backgroundColor: dark },
              allowDragging: false,
              allowDrawingArrows: false,
              showNotation: false,
            }} />
          </div>
          <div className={css.replay}>
            <p className={css.tag}>Moves</p>
            <div className={css.moves}>
              {moves.map((move, index) => (
                <button key={move} aria-pressed={ply === index + 1} onClick={() => setPly(index + 1)}>
                  {index % 2 === 0 && <span>{index / 2 + 1}. </span>}{move}
                </button>
              ))}
            </div>
            <div className={css.controls}>
              <button aria-label="Previous opening move" disabled={!ply} onClick={() => setPly(ply - 1)}><ChevronLeft /></button>
              <button aria-label="Next opening move" disabled={ply === moves.length} onClick={() => setPly(ply + 1)}><ChevronRight /></button>
            </div>
          </div>
        </div>
      </div>
    </article>
  );
}

export default memo(function StyleGallery(colors: BoardColors) {
  const [style, setStyle] = useState(styles[0]);
  return (
    <section aria-labelledby="style-heading" className="border-t border-border">
      <div className="mx-auto max-w-280 px-4 py-10 sm:px-8">
        <h2 id="style-heading" className="text-3xl font-semibold tracking-tight">Style gallery</h2>
        <p className="mt-2 text-sm text-muted">Compare both screens in your current theme. Styles only apply to these previews.</p>
        <div role="group" aria-label="Preview style" className="my-6 flex flex-wrap gap-2">
          {styles.map((option) => (
            <button
              key={option.name}
              aria-pressed={style === option}
              onClick={() => setStyle(option)}
              className="flex cursor-pointer items-center gap-2 rounded-full border border-border bg-surface px-3 py-2 text-sm font-medium hover:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground"
            >
              <option.icon size={16} />{option.name}
            </button>
          ))}
        </div>
        <div className={`grid gap-6 lg:grid-cols-2 ${style.skin}`}>
          <LandingPreview />
          <WorkspacePreview {...colors} />
        </div>
      </div>
    </section>
  );
});
