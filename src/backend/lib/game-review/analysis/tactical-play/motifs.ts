import { Chess, SQUARES, type Color, type Move, type PieceSymbol, type Square } from "chess.js";
import type { MotifEvidence, TacticalMotif, TacticalPlayEvent } from "@/types/game-review";

const values = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 };
const pieces = { p: "pawn", n: "knight", b: "bishop", r: "rook", q: "queen", k: "king" };
type Report = (kind: TacticalMotif, squares: Square[], explanation: string) => void;
const orthogonal = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const diagonal = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
const directions = { b: diagonal, r: orthogonal, q: [...orthogonal, ...diagonal] };

function ray(origin: Square, [dx, dy]: number[]) {
  const squares: Square[] = [];
  let x = origin.charCodeAt(0) - 97;
  let y = Number(origin[1]) - 1;
  for (x += dx, y += dy; x >= 0 && x < 8 && y >= 0 && y < 8; x += dx, y += dy) {
    squares.push(SQUARES[(7 - y) * 8 + x]);
  }
  return squares;
}

// A hypothetical capture on the next turn must not inherit an en passant right.
function forTurn(board: Chess, color: Color) {
  if (board.turn() === color) return board;
  const fields = board.fen().split(" ");
  fields[1] = color;
  fields[3] = "-";
  return new Chess(fields.join(" "));
}

function captures(board: Chess, target: Square, from?: Square): Move[] {
  const victim = board.get(target);
  if (!victim || victim.type === "k" || victim.color === board.turn()) return [];
  // attackers() alone includes pinned pieces. The legal move filter removes them.
  return board.attackers(target, board.turn()).flatMap((square) =>
    from && square !== from ? [] :
      board.moves({ square, verbose: true }).filter((m) => m.to === target && m.captured));
}

export function gain(move: Move) {
  return (move.captured ? values[move.captured] : 0) + (move.promotion ? values[move.promotion] - 1 : 0);
}

// Both newly analysed games and older saved reports use the same evidence
// window. Reject the entire window if any move is illegal or ambiguous.
export function replayLine(fen: string, pv: string[]): Move[] {
  try {
    const board = new Chess(fen);
    const moves: Move[] = [];
    for (const uci of pv.slice(0, 5)) {
      if (!/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(uci)) return [];
      const move = board.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
      if (move.lan !== uci) return [];
      moves.push(move);
    }
    return moves;
  } catch {
    return [];
  }
}

// Bounded static exchange evaluation on a single square. Either player may
// stop trading. Each legal recapture reveals any x-ray attacks behind it.
export function exchange(board: Chess, square: Square, depth = 4, from?: Square): number {
  if (depth === 0) return 0;
  let best = 0;
  for (const capture of captures(board, square, from)) {
    const immediate = gain(capture);
    if (immediate <= best) continue;
    best = Math.max(best, immediate - exchange(new Chess(capture.after), square, depth - 1));
  }
  return best;
}

function profitable(board: Chess, from: Square, target: Square) {
  const victim = board.get(target);
  if (!victim) return false;
  if (victim.type === "k") return board.attackers(target, board.get(from)!.color).includes(from);
  return exchange(board, target, 4, from) > 0;
}

function detectFork(before: Chess, after: Chess, mover: Chess, move: Move, report: Report) {
  const targets = SQUARES.filter((square) => {
    const target = after.get(square);
    return target && target.color !== move.color && after.attackers(square, move.color).includes(move.to);
  });
  if (targets.length < 2) return;
  const threats = targets.filter((square) => profitable(mover, move.to, square));
  if (threats.length < 2 || threats.every((sq) => before.attackers(sq, move.color).includes(move.from))) return;
  if (exchange(after, move.to) > gain(move)) return;
  const names = threats.map((sq) => pieces[after.get(sq)!.type] + " on " + sq);
  report("fork", [move.to, ...threats], move.san + " attacks the " + names.join(" and the ") + " at once.");
}

// Test the exposed piece on a cleared line. For a king in front, use legal
// escapes so its new position can still defend the rear piece.
function exposesTarget(after: Chess, mover: Chess, origin: Square, front: Square, rear: Square) {
  if (after.get(rear)!.type === "k") return true;
  if (after.get(front)!.type === "k") {
    return after.moves({ square: front, verbose: true }).some((escape) =>
      escape.to !== origin && profitable(new Chess(escape.after), origin, rear));
  }
  const cleared = new Chess(mover.fen());
  cleared.remove(front);
  return profitable(cleared, origin, rear);
}

function detectRays(before: Chess, after: Chess, mover: Chess, move: Move, report: Report) {
  const vacated = [move.from];
  if (move.isEnPassant()) vacated.push((move.to[0] + move.from[1]) as Square);
  for (const origin of SQUARES) {
    const piece = after.get(origin);
    if (!piece || piece.color !== move.color || !(piece.type in directions)) continue;
    const moved = origin === move.to || !before.get(origin); // includes the castling rook
    for (const direction of directions[piece.type as keyof typeof directions]) {
      const path = ray(origin, direction);
      const occupied = path.filter((square) => after.get(square));
      const [front, rear] = occupied;
      if (!front || after.get(front)!.color === move.color) continue;
      const first = after.get(front)!.type;
      const opened = !moved && vacated.find((square) => path.slice(0, path.indexOf(front)).includes(square));
      if (opened && profitable(mover, origin, front)) {
        report("discoveredAttack", [opened, origin, front],
          move.san + " clears " + opened + " so the " + pieces[piece.type] + " on " + origin +
          " attacks the " + pieces[first] + " on " + front + ".");
      }
      if (!rear || after.get(rear)!.color === move.color) continue;
      // A stationary slider can also acquire a pin when the move vacates
      // the segment between the front and rear pieces.
      if (!moved && !vacated.some((square) => path.slice(0, path.indexOf(rear)).includes(square))) continue;
      if (origin === move.to && !move.promotion &&
          ray(move.from, direction).filter((s) => before.get(s)).slice(0, 2).join() === [front, rear].join()) continue;
      if (first !== "k" && !captures(mover, front, origin).length) continue;
      const second = after.get(rear)!.type;
      if (values[first] === values[second]) continue;
      if (exchange(after, origin) > (moved ? gain(move) : 0)) continue;
      if (!exposesTarget(after, mover, origin, front, rear)) continue;
      if (values[first] < values[second]) {
        report("pin", [origin, front, rear],
          (second === "k" ? "Absolute" : "Relative") + " pin. The " + pieces[piece.type] + " on " + origin +
          " pins the " + pieces[first] + " on " + front + " to the " + pieces[second] + " on " + rear + ".");
      } else if (!move.san.endsWith("#") && profitable(mover, origin, front)) {
        report("skewer", [origin, front, rear],
          "The " + pieces[piece.type] + " on " + origin + " attacks the " + pieces[first] + " on " + front +
          ". Moving it off the line exposes the " + pieces[second] + " on " + rear + ".");
      }
    }
  }
}

// Test a specific counterfactual. If the defender still occupied its original
// square, could it legally take the piece that delivered the payoff?
function restoredGuard(final: Chess, source: Square, displaced: Square | undefined, type: PieceSymbol) {
  const restored = new Chess(final.fen());
  if (displaced) restored.remove(displaced);
  if (restored.get(source)?.type === "k") return null;
  if (!restored.put({ type, color: final.turn() }, source)) return null;
  return restored;
}

function detectDefense(before: Chess, after: Chess, line: Move[], report: Report) {
  const [move, reply, payoff] = line;
  if (!reply || !payoff || !(payoff.captured || payoff.promotion || payoff.san.endsWith("#"))) return;
  const target = payoff.to;
  // A routine exchange on one square does not remove a *different* guard.
  if (target === move.to || target === reply.to || target === reply.from || payoff.isEnPassant()) return;
  const defenders = before.attackers(target, reply.color);
  if (!defenders.length) return;
  const final = new Chess(payoff.after);
  const mate = payoff.san.endsWith("#");
  const recapture = exchange(final, target);
  if (!mate && gain(payoff) <= recapture) return;
  const mattered = (source: Square, type: PieceSymbol, displaced?: Square) => {
    if (!defenders.includes(source) || source === payoff.from) return false;
    const restored = restoredGuard(final, source, displaced, type);
    if (!restored || !captures(restored, target, source).length) return false;
    return mate || exchange(restored, target, 4, source) > recapture;
  };
  const captured = move.isEnPassant() ? (move.to[0] + move.from[1]) as Square : move.to;
  if (move.captured && mattered(captured, move.captured)) {
    report("removingDefender", [captured, target],
      move.san + " removes the " + pieces[move.captured] + " guarding " + target +
      ". After " + reply.san + ", " + payoff.san + " exploits the missing defense.");
  }
  const lured = reply.to === move.to || after.isCheck() || after.attackers(reply.from, move.color).includes(move.to);
  if (!lured || reply.isKingsideCastle() || reply.isQueensideCastle() ||
      !mattered(reply.from, reply.piece, reply.to)) return;
  report("deflection", [reply.from, reply.to, target],
    move.san + " draws the " + pieces[reply.piece] + " from " + reply.from + " to " + reply.to +
    " with " + reply.san + ", allowing " + payoff.san + " on " + target + ".");

  // Two threatened pieces, one effective guard. For a two-target matching
  // the defense is overloaded only if both legal recapture sets are the
  // same singleton. Alternative guards and ordinary sacrifices do not count.
  if (!move.captured || !reply.captured || reply.to !== move.to || !payoff.captured ||
      !before.attackers(target, move.color).includes(payoff.from)) return;
  const firstGuards = new Set(captures(after, move.to).map((m) => m.from));
  const second = captures(before, target, payoff.from)[0];
  if (!second || firstGuards.size !== 1 || !firstGuards.has(reply.from)) return;
  const secondGuards = new Set(captures(new Chess(second.after), target).map((m) => m.from));
  if (secondGuards.size === 1 && secondGuards.has(reply.from)) {
    report("overloadedDefender", [reply.from, move.to, target],
      "Only the " + pieces[reply.piece] + " on " + reply.from + " can recapture on both " +
      move.to + " and " + target + ". After " + reply.san + " it cannot stop " + payoff.san + ".");
  }
}

function detectZwischenzug(before: Chess, after: Chess, line: Move[], previousCapture: string | undefined, report: Report) {
  const [move, reply, recapture] = line;
  if (!previousCapture || !reply || !recapture?.captured || recapture.to !== previousCapture ||
      move.to === previousCapture || reply.from === previousCapture || reply.to === previousCapture) return;
  if (!captures(before, recapture.to).length) return;
  const respondsToThreat = after.isCheck() || (reply.to === move.to && !!reply.captured && (move.captured || move.promotion)) ||
    (after.attackers(reply.from, move.color).includes(move.to) && profitable(forTurn(after, move.color), move.to, reply.from));
  if (!respondsToThreat) return;
  report("zwischenzug", [move.to, recapture.to],
    "An immediate recapture on " + recapture.to + " was legal. " + move.san +
    " comes first, and after " + reply.san + " the recapture " + recapture.san + " is still available.");
}

export function detectMotifs(line: Move[], role: MotifEvidence["line"], previousCapture?: string) {
  const move = line[0];
  const evidence: MotifEvidence[] = [];
  if (!move) return evidence;
  const before = new Chess(move.before);
  const after = new Chess(move.after);
  const mover = forTurn(after, move.color);
  const report: Report = (kind, squares, explanation) => {
    if (!evidence.some((item) => item.kind === kind)) {
      evidence.push({ kind, line: role, squares: [...new Set(squares)], explanation });
    }
  };
  detectFork(before, after, mover, move, report);
  detectRays(before, after, mover, move, report);
  detectDefense(before, after, line, report);
  detectZwischenzug(before, after, line, previousCapture, report);
  return evidence;
}

export function compareMotifs(best: Move[], played: Move[], missed: boolean, previousCapture?: string) {
  const result = detectMotifs(best, "best", previousCapture);
  if (played[0].lan !== best[0].lan) {
    result.push(...detectMotifs(played, "played", previousCapture));
    if (missed && played.length > 1) {
      result.push(...detectMotifs(played.slice(1), "reply", played[0].captured ? played[0].to : undefined));
    }
  }
  return result;
}

// Saved events contain enough evidence for older reviews to gain motif
// explanations without an engine rerun. Do not trust malformed partial lines.
export function savedMotifs(event: TacticalPlayEvent, previousCapture?: string) {
  if (event.motifs) return event.motifs;
  if (!event.fen || !event.bestLineUci?.length || !event.playedLineUci?.length ||
      event.bestLineUci[0] !== event.bestMoveUci || event.playedLineUci[0] !== event.playedMoveUci) return [];
  const best = replayLine(event.fen, event.bestLineUci);
  const played = replayLine(event.fen, event.playedLineUci);
  if (best[0]?.color !== event.color || !played.length) return [];
  return compareMotifs(best, played, event.missedOpportunity, previousCapture);
}
