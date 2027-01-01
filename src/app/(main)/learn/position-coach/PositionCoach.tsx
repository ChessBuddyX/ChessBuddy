"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type { Square } from "chess.js";
import {
  ArrowLeft, ArrowLeftRight, ArrowRight, ArrowUpRight, ChevronFirst, ChevronLast,
  ChevronLeft, ChevronRight, ChessKnight, CircleCheck, Eye, EyeOff, Lightbulb, Shield, X,
} from "lucide-react";
import ChessBoard, { useBoardAppearance } from "@/app/components/chess/ChessBoard";
import PositionEditor from "@/app/components/chess/PositionEditor";
import { appendLine, createInitialState, useChessGame, type SavedGameData } from "@/app/hooks/chess/useChessGame";
import type { VariationNode } from "@/types/chess/game";
import { PiecePanel, PlanPanel, ThreatPanel, type Layer, type Preview } from "./CoachPanel";
import { planFor, positionFacts, sideName } from "./positionPlan";
import { useCoachAnalysis } from "./useCoachAnalysis";
import s from "./PositionCoach.module.css";

const sample = appendLine(createInitialState(), [
  "e2e4", "e7e5", "g1f3", "b8c6", "f1c4", "f8c5", "c2c3", "g8f6",
], 1)!.state;

const tabs = [
  { name: "Plan", icon: Lightbulb },
  { name: "Threats", icon: Shield },
  { name: "Pieces", icon: ChessKnight },
] as const;
type Tab = typeof tabs[number]["name"];

function mainLine(nodes: SavedGameData["nodes"], start = nodes.root) {
  const path = [start];
  let node = start;
  while (node.mainChildId) {
    node = nodes[node.mainChildId];
    path.push(node);
  }
  return path;
}

function moveLabel({ move }: VariationNode) {
  return move ? move.before.split(" ")[5] + (move.color === "w" ? ". " : "... ") + move.san : "Start position";
}

type Selection = {
  index?: number;
  preview?: Preview;
  piece?: Square;
  layer?: Layer;
  target?: Square;
};

export default function PositionCoach() {
  const game = useChessGame(sample);
  const { fen, nodes, currentNode, currentPath } = game;
  const [source, setSource] = useState("Example game");
  const [orientation, orient] = useState<"white" | "black">("white");
  const { colors } = useBoardAppearance(orientation);
  const [tab, setTab] = useState<Tab>("Plan");
  const [selection, select] = useState<Selection>({});
  const [visible, setVisible] = useState(true);
  const { index = 0, preview, piece, layer = "squares" } = selection;
  const facts = useMemo(() => positionFacts(fen, currentPath), [fen, currentPath]);
  const analysis = useCoachAnalysis(facts.ending ? undefined : fen, 12, 3);
  const candidate = analysis.moves?.[index];
  const plan = useMemo(() => candidate && planFor(facts, candidate), [facts, candidate]);
  const line = useMemo(() => mainLine(nodes), [nodes]);
  const branches = useMemo(() => Object.values(nodes)
    .filter(node => node.parentId && nodes[node.parentId].mainChildId !== node.id)
    .map(node => mainLine(nodes, node)), [nodes]);
  const man = [...facts.ours.pieces, ...facts.theirs.pieces].find(item => item.square === piece) ?? facts.ours.key;
  const target = selection.target ?? (facts.mateThreat ? undefined :
    (facts.ours.exposed[0] ?? facts.theirs.exposed[0])?.square);
  const attacked = [...facts.ours.exposed, ...facts.theirs.exposed].find(item => item.square === target);
  const previewMove = preview?.line[preview.index];
  const shown = previewMove?.after ?? fen;
  const position = previewMove ?? currentNode.move;
  const pressure = attacked ? attacked.attackers[0] + attacked.square : facts.mateThreat?.lan;
  const enemy = !attacked || attacked.side === facts.us;
  const arrow = tab === "Plan" ? preview ? preview.line[preview.index + 1]?.lan : candidate?.uci :
    tab === "Threats" ? pressure : undefined;
  const red = tab === "Threats" ? enemy : tab === "Pieces" && layer === "attackers";
  const squares = tab === "Pieces" ? man[layer] : tab === "Threats" ? attacked?.attackers : undefined;
  const highlight = tab === "Pieces" ? man.square : tab === "Threats" ? target ?? facts.mateThreat?.to : undefined;

  function load(data: SavedGameData, names?: { white: string; black: string }) {
    const end = mainLine(data.nodes).at(-1)!;
    game.loadGame({ ...data, currentNodeId: end.id });
    setSource(names?.white && names.black ? names.white + " vs " + names.black : end.move ? "Imported game" : "Custom position");
    orient(end.fen.split(" ")[1] === "w" ? "white" : "black");
    setTab("Plan");
    select({});
  }

  function navigate(action: () => void) {
    select({});
    action();
  }

  function changeTab(next: Tab) {
    select({ index });
    setTab(next);
  }

  return (
    <section className={s.page} aria-label="Position Coach">
      <header className={s.header}>
        <div>
          <Link href="/learn"><ArrowLeft size={15}/> Learn</Link>
          <h1>Position Coach</h1>
        </div>
        <div className={s.tools}>
          <PositionEditor fen={shown} orientation={orientation} colors={colors} hasMoves={!!nodes.root.childrenIds.length}
            showImportLabel load={load}/>
        </div>
      </header>
      <div className={s.workspace}>
        <div className={s.left}>
          <div className={s.top}>
            <span title={source}>{source}</span>
            <button title={visible ? "Hide overlays" : "Show overlays"} aria-label="Board overlays"
              aria-pressed={visible} onClick={() => setVisible(!visible)}>
              {visible ? <Eye size={16}/> : <EyeOff size={16}/>} Overlays
            </button>
            <button title="Flip board" aria-label="Flip board" onClick={() => orient(orientation === "white" ? "black" : "white")}>
              <ArrowLeftRight size={16}/>
            </button>
          </div>
          <ChessBoard
            captureHistory={false} position={shown} boardOrientation={orientation}
            lastMove={tab === "Plan" || !visible ? position : undefined}
            bestMove={visible && !red ? arrow : undefined}
            threatMove={visible && red ? arrow : undefined}
            hintSquares={visible && highlight ? { to: highlight } : undefined}
            highlightedSquares={visible ? squares : undefined}
            highlightColor={red ? "#ef5350" : layer === "defenders" ? "var(--green)" : "var(--blue)"}
            isDraggable={tab !== "Pieces" && !preview && !facts.ending}
            onInspectSquare={square => {
              if (tab === "Pieces" && [...facts.ours.pieces, ...facts.theirs.pieces].some(p => p.square === square)) {
                select({ index, piece: square });
              }
            }}
            onPieceDrop={(from, to, promotion) => {
              if (!game.handlePieceDrop(from, to, promotion)) return false;
              select({});
              return true;
            }}
          />
          {previewMove && preview ? (
            <div className={s.navigation}>
              <button title="Previous preview move" aria-label="Previous preview move" onClick={() =>
                select({ index, preview: preview.index ? { ...preview, index: preview.index - 1 } : undefined })}>
                <ChevronLeft size={18}/>
              </button>
              <strong>Preview · {previewMove.san}</strong>
              <button title="Next preview move" aria-label="Next preview move" disabled={preview.index === preview.line.length - 1}
                onClick={() => select({ index, preview: { ...preview, index: preview.index + 1 } })}><ChevronRight size={18}/></button>
              <button aria-label="Exit preview" onClick={() => select({ index })}><X size={16}/> Exit</button>
            </div>
          ) : (
            <nav className={s.navigation} aria-label="Position navigation">
              <button aria-label="First position" disabled={!game.canGoBack} onClick={() => navigate(game.goToFirstMove)}><ChevronFirst size={18}/></button>
              <button aria-label="Previous move" disabled={!game.canGoBack} onClick={() => navigate(game.goToPreviousMove)}><ChevronLeft size={18}/></button>
              <select aria-label="Go to move" value={currentNode.id} onChange={e => navigate(() => game.goToNode(e.target.value))}>
                {line.map(node => <option key={node.id} value={node.id}>{moveLabel(node)}</option>)}
                {branches.map(branch => (
                  <optgroup key={branch[0].id} label={"Variation · " + moveLabel(branch[0])}>
                    {branch.map(node => <option key={node.id} value={node.id}>{moveLabel(node)}</option>)}
                  </optgroup>
                ))}
              </select>
              <button aria-label="Next move" disabled={!game.canGoForward} onClick={() => navigate(game.goToNextMove)}><ChevronRight size={18}/></button>
              <button aria-label="Last position" disabled={!game.canGoForward} onClick={() => navigate(game.goToLastMove)}><ChevronLast size={18}/></button>
            </nav>
          )}
        </div>
        <section className={s.panel} aria-label="Position advice">
          <div className={s.summary}>
            {!facts.ending && !previewMove && <i data-color={facts.us}/>}
            <strong>{previewMove ? "Preview · " + previewMove.san : facts.ending ? "Game over" : sideName(facts.us) + " to move"}</strong>
            <span>{facts.inCheck && !facts.ending ? "In check" : facts.phase}</span>
          </div>
          <div className={s.tabs} role="group" aria-label="Coach view">
            {tabs.map(({ icon: Icon, name }) => <button key={name}
              aria-pressed={tab === name} onClick={() => changeTab(name)}><Icon size={16}/>{name}</button>)}
          </div>
          <div className={s.content} key={currentNode.id + fen + tab} aria-live="polite">
            {facts.ending && tab !== "Pieces" ? (
              <div className={s.message}>
                <CircleCheck size={25}/><h2>{facts.ending}</h2>
                <p>{game.canGoBack ? "Step back to review the last decision." : "Edit the board or import another position."}</p>
                {game.canGoBack && <button onClick={() => navigate(game.goToPreviousMove)}>Review previous move</button>}
              </div>
            ) : tab === "Plan" ? (
              <PlanPanel facts={facts} analysis={analysis} plan={plan} index={index}
                choose={index => select({ index })} preview={preview} show={preview => select({ index, preview })}/>
            ) : tab === "Threats" ? (
              <ThreatPanel facts={facts} selected={target} select={target => select({ index, target })} plan={plan}/>
            ) : (
              <PiecePanel facts={facts} man={man} layer={layer}
                select={piece => select({ index, piece })} onLayer={layer => select({ index, piece, layer })}/>
            )}
          </div>
          <footer className={s.footer}>
            {tab === "Plan" && plan && !preview && <button className={s.play} onClick={() => navigate(() => game.playLine([plan.line[0].lan]))}>
              Play {plan.line[0].san} <ArrowRight size={16}/>
            </button>}
            {tab !== "Plan" && !facts.ending && <button className={s.play} onClick={() => changeTab("Plan")}>View plan <ArrowRight size={16}/></button>}
            {preview && <button className={s.play} onClick={() => select({ index })}>Exit preview</button>}
            <Link href={"/analysis?fen=" + encodeURIComponent(shown) + "&side=" + orientation}>
              Analysis <ArrowUpRight size={15}/>
            </Link>
          </footer>
        </section>
      </div>
    </section>
  );
}
