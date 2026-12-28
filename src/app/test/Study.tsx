import { useEffect, useRef, useState } from "react";
import { Chess, type Move } from "chess.js";
import { ArrowRight, Brain, ChartNoAxesColumn, CheckCheck, Compass, ListOrdered, RotateCcw, Sparkles } from "lucide-react";
import s from "./page.module.css";

export const tools = [
  ["Analysis", ChartNoAxesColumn], ["Coach", Brain], ["Explore", Compass],
  ["Review", CheckCheck], ["Moves", ListOrdered],
] as const;
export type Tool = typeof tools[number][0];

const initial = new Chess().fen();
const start = 14;
const game = new Chess();
const sample = "e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d4 exd4 cxd4 Bb4+ Nc3 Nxe4 O-O Bxc3 d5 Bf6 Re1 Ne7 Rxe4 d6"
  .split(" ").map(san => game.move(san));
const lines = [
  ["+0.2", "O-O Bxc3 d5 Bf6 Re1 Ne7"],
  ["0.0", "Bd2 Bxc3 bxc3 d5"],
  ["−0.6", "Qd3 d5 Bb5"],
];

export function useStudy() {
  const [moves, setMoves] = useState(sample);
  const [ply, go] = useState(start);
  const [flipped, setFlipped] = useState(false);
  const last = moves[ply-1] as Move | undefined;
  const fen = last?.after ?? initial;
  const board = new Chess(fen);
  const featured = fen === sample[start-1].after;
  const side = board.turn() === "w" ? "White" : "Black";
  const status = board.isCheckmate() ? "Checkmate" : board.isDraw() ? "Draw" :
    board.isCheck() ? side + " in check" : side + " to move";
  function reset(index = start) { setMoves(sample); go(index); }
  function play(next: Move[]) {
    const tail = moves.slice(ply);
    if (!next.every((move,i) => tail[i]?.after === move.after)) setMoves([...moves.slice(0,ply), ...next]);
    go(ply + next.length);
  }
  function drop(from: string, to: string, promotion?: string) {
    try {
      play([new Chess(fen).move({from,to,promotion})]);
      return true;
    } catch { return false; }
  }
  function variation(line: string) {
    const branch = new Chess(fen);
    play(line.split(" ").map(san => branch.move(san)));
  }
  return { moves, ply, go, fen, last, featured, status, reset, drop, variation, flipped,
    flip: () => setFlipped(!flipped), ended: board.isGameOver() };
}
export type Study = ReturnType<typeof useStudy>;

export function History({ study }: { study: Study }) {
  const current = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const button = current.current;
    const list = button?.parentElement;
    if (button && list) list.scrollTop = button.offsetTop - (list.clientHeight-button.offsetHeight)/2;
  }, [study.ply, study.moves]);
  return <div className={s.history}>
    <div className={s.heading}><b>Game history</b><small>{study.ply} / {study.moves.length}</small></div>
    <div className={s.moves}>
      {study.moves.map((move,i) => <button key={i} aria-current={study.ply === i+1 ? "step" : undefined}
        ref={study.ply === i+1 ? current : null} onClick={() => study.go(i+1)}>
        {i%2 === 0 && <small>{i/2+1}.</small>}{move.san}
      </button>)}
    </div>
  </div>;
}

export function ToolBody({ tool, study }: { tool: Tool; study: Study }) {
  const { featured, fen, reset, variation, last } = study;
  if (tool === "Moves") return <History study={study}/>;
  return <div className={s.body}>
    {!featured && tool !== "Review" && <button className={s.return} onClick={() => reset()}><RotateCcw size={15}/>Return to 7… Nxe4 for the sample notes</button>}
    {tool === "Analysis" && <>
      <div className={s.heading}><b>{featured ? "Candidate lines" : study.status}</b><small>{featured ? "Sample scores" : "Legal moves"}</small></div>
      {featured ? lines.map(([score,line]) => <button key={line} className={s.line} onClick={() => variation(line.split(" ")[0])}>
        <strong>{score}</strong><b>{line.split(" ")[0]}</b><span>{line.slice(line.indexOf(" "))}</span><ArrowRight size={14}/>
      </button>) : <Choices fen={fen} play={variation}/>}
      {featured && <p>Tap a line to play its first move. Open Explore to try the full sequence.</p>}
    </>}
    {tool === "Coach" && (featured ? <>
      <div className={s.kicker}><Sparkles size={15}/> Coach notes</div>
      <h3>Can the king wait?</h3>
      <p>Black just took your e4 pawn. The bishop on b4 pins your knight to the king, so the knight can’t take back on e4.</p>
      <h4>1. Break the pin</h4>
      <p>Castle short. Your king leaves the e-file and the rook is ready to come to e1.</p>
      <h4>2. Gain a tempo</h4>
      <p>After 8… Bxc3, try 9. d5. The pawn attacks the knight on c6 while the bishop on c3 is exposed.</p>
      <button className={s.action} onClick={() => variation("O-O Bxc3 d5")}>Try the idea <ArrowRight size={16}/></button>
    </> : <><h3>{study.status}</h3><p>{last ? "Last move " + last.san + ". " : ""}Look for checks, captures and threats before you choose a move.</p></>)}
    {tool === "Explore" && <>
      <div className={s.heading}><b>Explore continuations</b><small>{study.status}</small></div>
      {featured ? lines.map(([,line]) => <button className={s.line} key={line} onClick={() => variation(line)}>
        <b>{line.split(" ")[0]}</b><span>{line.slice(line.indexOf(" "))}</span><ArrowRight size={16}/>
      </button>) : <Choices fen={fen} play={variation}/>}
    </>}
    {tool === "Review" && <>
      <div className={s.heading}><b>Key moments</b><small>Sample game</small></div>
      {([[9,"d4","White opens the center."],[12,"Bb4+","Black checks along the diagonal."],[14,"Nxe4","The pinned knight can’t recapture."],[15,"O-O","White breaks the pin."],[17,"d5","The pawn attacks the c6 knight."]] as const).map(([n,move,note]) =>
        <button className={s.line} key={n} onClick={() => reset(n)}><b>{Math.ceil(n/2)}{n%2 ? ". " : "… "}{move}</b><span>{note}</span><ArrowRight size={14}/></button>)}
    </>}
  </div>;
}

function Choices({fen,play}: {fen:string; play:(san:string)=>void}) {
  const chess = new Chess(fen);
  return chess.isGameOver() ? <p>Game over. Step back to try another line.</p> :
    <div className={s.choices}>{chess.moves().map(move => <button key={move} onClick={() => play(move)}>{move}</button>)}</div>;
}
