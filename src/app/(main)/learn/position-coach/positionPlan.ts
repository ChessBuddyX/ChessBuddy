import { Chess, SQUARES, type Color, type Move, type PieceSymbol, type Square } from "chess.js";
import type { CandidateMove } from "@/app/hooks/chess/useMoveClassification";
import { pieceNames } from "@/app/components/review/pieceActivity";
import { getComparableScore } from "@/backend/lib/game-review/engine/engineHelpers";

const value = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
const centre: Square[] = ["d4", "e4", "d5", "e5"];
const list = new Intl.ListFormat("en");
export const sideName = (side: Color) => side === "w" ? "White" : "Black";
const other = (side: Color): Color => side === "w" ? "b" : "w";
const piece = (type: PieceSymbol) => pieceNames[type].toLowerCase();
const backRank = (side: Color) => side === "w" ? "1" : "8";
const importance = (game: Chess, square: Square) => value[game.get(square)!.type];

export function outcome(game: Chess) {
  if (game.isCheckmate()) return sideName(other(game.turn())) + " wins by checkmate";
  if (game.isStalemate()) return "Draw by stalemate";
  if (game.isInsufficientMaterial()) return "Draw by insufficient material";
  if (game.isThreefoldRepetition()) return "Draw by repetition";
  if (game.isDrawByFiftyMoves()) return "Draw by the fifty-move rule";
}

// Test a quiet turn only to find immediate threats. A pass is never a playable move.
function mateThreat(game: Chess) {
  if (game.inCheck() || game.isGameOver()) return;
  const probe = new Chess(game.fen());
  probe.move(null);
  return probe.moves({ verbose: true }).find(move => move.san.endsWith("#"));
}

function homeMinors(game: Chess, color: Color) {
  return (["n", "b"] as const).flatMap(type => game.findPiece({ type, color }))
    .filter(sq => sq[1] === backRank(color));
}

function isPassed(game: Chess, pawn: Square, side: Color) {
  return !game.findPiece({ type: "p", color: other(side) }).some(square =>
    Math.abs(square.charCodeAt(0) - pawn.charCodeAt(0)) <= 1 &&
    (side === "w" ? square[1] > pawn[1] : square[1] < pawn[1]));
}

function distance(a: Square, b: Square) {
  return Math.max(Math.abs(a.charCodeAt(0) - b.charCodeAt(0)), Math.abs(Number(a[1]) - Number(b[1])));
}

function strategicIdea(game: Chess, move: Move, phase: string) {
  const { color, piece: type, from, to, san } = move;
  const enemy = other(color);
  const file = to[0] + "-file";
  const enemyPawns = game.findPiece({ type: "p", color: enemy });
  if (type === "r" && phase !== "Endgame" && !game.findPiece({ type: "p", color }).some(p => p[0] === to[0])) {
    const pawn = enemyPawns.find(p => p[0] === to[0]);
    return {
      priority: "Improve",
      title: "Use the " + (pawn ? "half-open " : "open ") + file,
      reason: san + " puts the rook on a file " + (pawn ? "with an enemy pawn on " + pawn + " and no friendly pawns." : "without any pawns."),
      later: pawn ? "Look for a way to build pressure on " + pawn + ". Can another piece join the rook before the pawn advances?"
        : "Look for a safe entry square on the " + file + ". Check which pieces can contest the file or support the rook.",
    };
  }
  if (type === "k" && phase !== "Endgame" && from[0] !== to[0]) {
    const heavy = (["r", "q"] as const).flatMap(type => game.findPiece({ type, color: enemy }))
      .find(p => p[0] === from[0]);
    if (heavy) return {
      priority: "King safety",
      title: "Leave the " + from[0] + "-file",
      reason: san + " takes the king off the same file as the enemy " + piece(game.get(heavy)!.type) + " on " + heavy + ".",
      later: "Watch the " + from[0] + "-file. Check whether you can now move a blocker or contest the file without exposing your king.",
    };
  }
  if (type === "p" && phase === "Middlegame" && !move.promotion) {
    const king = game.findPiece({ type: "k", color: enemy })[0];
    const ownKing = game.findPiece({ type: "k", color })[0];
    const wing = (sq: Square) => sq[0] <= "c" ? "queenside" : sq[0] >= "f" ? "kingside" : undefined;
    const advance = (to[0] + (Number(to[1]) + (color === "w" ? 1 : -1))) as Square;
    if (wing(king) && wing(to) === wing(king) && wing(ownKing) && wing(ownKing) !== wing(king) &&
        (color === "w" ? to[1] < king[1] : to[1] > king[1]) && distance(to, king) <= 4) {
      const shield = enemyPawns.find(p => distance(king, p) === 1 && p[0] !== to[0] && distance(p, to) <= 2);
      return {
        priority: "Attack",
        title: "Start a pawn storm on the " + wing(king),
        reason: san + " advances towards the king on " + king + " without moving a pawn from your own king’s shelter on the opposite wing.",
        later: shield ? "Look for a pawn exchange to loosen the king’s cover on " + shield + ". Line up a rook or queen before opening a file."
          : "Check who controls " + advance + " before pushing again. Compare the speed of the two attacks on opposite wings.",
      };
    }
  }
}

export function positionFacts(fen: string, path: { fen: string }[] = []) {
  const game = new Chess(fen);
  const us = game.turn();
  const them = other(us);
  // Count only positions on the selected PGN branch, ignoring the two move clocks.
  const key = (position: string) => position.split(" ", 4).join(" ");
  const current = key(fen);
  const repeated = path.filter(node => key(node.fen) === current).length >= 3;
  const ending = outcome(game) ?? (repeated ? "Draw by repetition" : undefined);
  const men = game.board().flat().filter(p => p !== null);
  const force = men.reduce((sum, man) => sum + (man.type === "p" ? 0 : value[man.type]), 0);
  const phase = force <= 20 ? "Endgame" :
    force >= 50 && homeMinors(game, us).length + homeMinors(game, them).length >= 3
      ? "Opening" : "Middlegame";

  function army(side: Color) {
    const enemy = other(side);
    const king = game.findPiece({ type: "k", color: enemy })[0];
    const control = new Map<Square, Square[]>();
    for (const target of SQUARES) {
      for (const from of game.attackers(target, side)) {
        const squares = control.get(from) ?? [];
        squares.push(target);
        control.set(from, squares);
      }
    }

    const pieces = men.filter(man => man.color === side).map(({ square, type }) => {
      const squares = control.get(square) ?? [];
      const targets = squares.filter(sq => game.get(sq)?.color === enemy)
        .sort((a, b) => importance(game, b) - importance(game, a));
      const guards = squares.filter(sq => game.get(sq)?.color === side);
      const attackers = game.attackers(square, enemy);
      const defenders = game.attackers(square, side);
      const kingZone = squares.filter(sq => distance(sq, king) <= 1);
      // Rank influence in this position, including active threats, rather than
      // defaulting to the most valuable piece on the board.
      const activity = value[type] + squares.length + guards.length + 2 * kingZone.length +
        targets.reduce((n, t) => n + importance(game, t), 0);
      return { square, type, side, squares, targets, guards, attackers, defenders, activity };
    });
    const active = pieces.filter(p => p.type !== "k" || phase === "Endgame");
    const key = (active.length ? active : pieces).sort((a, b) => b.activity - a.activity)[0];
    const exposed = pieces.filter(p => p.attackers.length).sort((a, b) =>
      Number(b.type === "k") - Number(a.type === "k") ||
      Number(!b.defenders.length) - Number(!a.defenders.length) || value[b.type] - value[a.type]);
    return { pieces, key, exposed };
  }

  return { fen, us, them, phase, inCheck: game.inCheck(), mateThreat: ending ? undefined : mateThreat(game),
    ours: army(us), theirs: army(them), ending };
}

export type PositionFacts = ReturnType<typeof positionFacts>;
export type ActivePiece = PositionFacts["ours"]["key"];

export function pieceAdvice(man: ActivePiece, ours: boolean) {
  const { type, square, attackers, defenders, targets, guards, squares } = man;
  if (type === "k" && attackers.length) return "The king is in check from " + list.format(attackers) + ". Look for a capture, a block or a king move.";
  if (attackers.length && !defenders.length) return "Attacked from " + list.format(attackers) +
    " with no defender. " + (ours ? "Check if it needs to move or gain support." : "Calculate a capture before it can escape.");
  if (targets.length) return "Pressures " + list.format(targets) + ". " +
    (ours ? "Look for a second attacker on " + targets[0] + "." : "Check your defences on " + targets[0] + " before moving a guard.");
  if (guards.length) return "Guards " + list.format(guards) + ". " +
    (ours ? "Check what becomes loose if it moves." : "Consider whether you can drive this defender away.");
  const central = squares.filter(s => centre.includes(s));
  if (central.length) return "Controls " + list.format(central) + ". " +
    (ours ? "Use that support for a central advance." : "Challenge its control before advancing in the centre.");
  return (ours ? "Look for a way to increase the " + piece(type) + "’s activity from " :
    "Look for a way to restrict the " + piece(type) + " on ") + square + ".";
}

// Only offer preview positions that can be reached by playing legal moves.
export function replayLine(fen: string, moves: string[]) {
  const board = new Chess(fen);
  const line: Move[] = [];
  for (const uci of moves) {
    if (board.isGameOver()) break;
    try { line.push(board.move(uci)); } catch { break; }
  }
  return line;
}

function longTerm(game: Chess, side: Color, phase: string, line: Move[]) {
  const opponent = other(side);
  const passed = game.findPiece({ type: "p", color: side }).filter(square => isPassed(game, square, side));
  const enemyPassers = game.findPiece({ type: "p", color: opponent }).filter(square => isPassed(game, square, opponent));
  const keyPawn = (pawns: Square[], color: Color) => pawns.sort((a, b) =>
    color === "w" ? Number(b[1]) - Number(a[1]) : Number(a[1]) - Number(b[1]))[0];
  const runner = keyPawn(passed, side);
  const threat = keyPawn(enemyPassers, opponent);
  if (threat && (phase === "Endgame" || (side === "w" ? threat[1] <= "3" : threat[1] >= "6"))) {
    return "Keep the enemy passed pawn on " + threat + " under control. Count the moves it needs to reach " +
      threat[0] + backRank(side) + " before trading pieces.";
  }
  if (runner && phase === "Endgame") return "Support the passed pawn on " + runner + " with your king. Its promotion square is " +
    runner[0] + backRank(opponent) + ". Check whether the enemy king can catch it.";
  const undeveloped = homeMinors(game, side);
  if (phase === "Opening" && undeveloped.length) return "Bring " +
    (undeveloped.length === 1 ? "the piece on " : "the pieces on ") + list.format(undeveloped) +
    " into play. Check king safety before opening more files.";
  const weak = game.findPiece({ type: "p", color: opponent }).filter(sq => !game.isAttacked(sq, opponent))
    .sort((a, b) => distance(a, line[0].to) - distance(b, line[0].to));
  if (weak.length) return "The pawn on " + weak[0] + " has no defender after " + line[0].san +
    ". Look for a second target so " + sideName(opponent) + " has to split the defence.";
  if (runner) return "The passed pawn on " + runner + " can tie down a defender. Support it before advancing towards " +
    runner[0] + backRank(opponent) + ".";
  const rooks = game.findPiece({ type: "r", color: side });
  if (rooks.length) {
    const pawns = game.findPiece({ type: "p", color: side });
    const file = [..."abcdefgh"].find(file => !pawns.some(p => p[0] === file) && !rooks.some(r => r[0] === file));
    if (file) return "Look for a route to the " + file + "-file for your rook. No friendly pawn blocks it. Check the entry squares before committing.";
  }
  if (phase === "Endgame") return "Improve the king on " + game.findPiece({ type: "k", color: side })[0] +
    ". Count checks and pawn races before moving it closer to the action.";
  const square = centre.find(sq => !game.isAttacked(sq, side)) ?? centre[0];
  return "Compare control of " + square + " before each exchange. Try to leave a piece there that a pawn can support.";
}

export function planFor(facts: PositionFacts, candidate: Pick<CandidateMove, "uci" | "pv" | "mate">) {
  const { fen, us, them, phase, inCheck, mateThreat: danger } = facts;
  const line = replayLine(fen, candidate.pv.slice(0, 5));
  const [move, reply, follow] = line;
  if (!move || move.lan !== candidate.uci) throw new Error("Invalid engine line");
  const game = new Chess(move.after);
  const ending = outcome(game);
  const check = game.inCheck();
  const targets = SQUARES.filter(sq => game.get(sq)?.color === them && game.get(sq)?.type !== "k" &&
    game.attackers(sq, us).includes(move.to)).sort((a, b) => importance(game, b) - importance(game, a));
  const threat = !ending && !check ? mateThreat(game) : undefined;
  const saved = facts.ours.exposed.find(p => p.square === move.from && !game.isAttacked(move.to, them));
  const covered = facts.ours.exposed.find(p => p.square !== move.from && !p.defenders.length &&
    game.get(p.square)?.color === us && game.isAttacked(p.square, us));
  const stopsMate = danger && !game.moves().some(san => san.endsWith("#"));
  const developing = (move.piece === "n" || move.piece === "b") && move.from[1] === backRank(us);
  const castle = move.isKingsideCastle() || move.isQueensideCastle();
  const centrePush = move.piece === "p" && centre.includes(move.to);
  const who = piece(move.piece);
  const idea = strategicIdea(game, move, phase);
  let priority = "Improve";
  let title = "Reposition the " + who;
  let reason = "Move the " + who + " from " + move.from + " to " + move.to + ".";
  if (game.isCheckmate()) {
    priority = "Attack";
    title = "Deliver checkmate";
    reason = move.san + " checks the king. " + sideName(them) + " has no legal escape, block or capture.";
  } else if (ending) {
    priority = "Draw";
    title = ending;
    reason = move.san + " ends the game immediately.";
  } else if (inCheck) {
    priority = "Defend";
    title = move.captured ? "Capture to escape check" : move.piece === "k" ? "Move the king out of check" : "Block the check";
    reason = move.san + " gets your king out of check. " + (game.inCheck() ? "It also gives check." : "Reassess the threats before attacking.");
  } else if (stopsMate) {
    priority = "Defend";
    title = "Stop the mate threat";
    reason = "A wasted turn would allow " + danger.san + ". After " + move.san + ", there is no mate in one.";
  } else if (move.promotion) {
    priority = "Attack";
    title = "Promote on " + move.to;
    reason = move.san + " turns the pawn into a " + piece(move.promotion) + ".";
  } else if (castle) {
    priority = "King safety";
    title = "Castle " + (move.isKingsideCastle() ? "kingside" : "queenside");
    reason = "The king moves to " + move.to + " and the rook comes to " + (move.isKingsideCastle() ? "f" : "d") + move.to[1] + ".";
  } else if (threat) {
    priority = "Attack";
    title = "Threaten mate on " + threat.to;
    reason = move.san + " threatens " + threat.san + " if the opponent ignores it.";
  } else if (check) {
    priority = "Attack";
    title = "Force a reply with check";
    reason = move.san + " checks the king on " + game.findPiece({ type: "k", color: them })[0] +
      ". " + sideName(them) + " must deal with the check.";
  } else if (move.captured) {
    priority = "Capture";
    title = "Take the " + piece(move.captured) + " on " + (move.isEnPassant() ? move.to[0] + move.from[1] : move.to);
    const recaptures = game.moves({ verbose: true }).filter(m => m.to === move.to && m.captured);
    reason = move.san + " removes the " + piece(move.captured) + " with your " + who + ". " +
      (recaptures.length ? "Count the exchanges on " + move.to + ". " + sideName(them) +
        " can recapture with " + list.format(recaptures.map(m => m.san)) + "."
        : sideName(them) + " cannot immediately recapture on " + move.to + ".");
  } else if (saved && (move.piece !== "p" || !saved.defenders.length)) {
    priority = "Defend";
    title = "Move the " + who + " to safety";
    reason = "The " + who + " on " + move.from + " is attacked from " + list.format(saved.attackers) +
      ". " + move.to + " is outside their current reach.";
  } else if (covered) {
    priority = "Defend";
    title = "Protect the " + piece(covered.type) + " on " + covered.square;
    reason = move.san + " adds a defender to " + covered.square + ", which was attacked from " + list.format(covered.attackers) + ".";
  } else if (developing && phase === "Opening") {
    priority = "Develop";
    title = "Develop the " + who + " to " + move.to;
    reason = move.san + " brings the " + who + " off the back rank.";
  } else if (idea) {
    ({ priority, title, reason } = idea);
  } else if (targets.length) {
    priority = "Attack";
    title = "Pressure the " + piece(game.get(targets[0])!.type) + " on " + targets[0];
    reason = move.san + (game.isAttacked(targets[0], them)
      ? " puts pressure on a defended piece. Count the recaptures before taking it."
      : " puts an undefended piece under attack.");
  } else if (centrePush) {
    title = "Claim space in the centre";
    reason = "The pawn occupies " + move.to + " and can support an advance nearby.";
  } else if (move.piece === "p") {
    title = "Advance the " + move.from[0] + "-pawn";
    reason = isPassed(game, move.to, us) ? "The pawn on " + move.to + " is passed. There is no enemy pawn ahead on its file or either neighbouring file."
      : "Before playing " + move.san + ", check which squares lose pawn support when " + move.from + " is vacated.";
  }
  const actor = "The " + piece(move.promotion ?? move.piece) + " on " + move.to;
  const controls = centre.filter(sq => sq !== covered?.square && game.attackers(sq, us).includes(move.to));
  if (!ending && targets.length) {
    const pressure = targets.map(sq => "the " + piece(game.get(sq)!.type) + " on " + sq);
    reason += " " + actor + " attacks " + list.format(pressure) + ".";
  } else if (!ending && controls.length) reason += " " + actor + " covers " + list.format(controls) + ".";
  const next = reply && follow ? "If " + sideName(them) + " plays " + reply.san + ", consider " + follow.san + "." : "";
  const later = ending ? "" : candidate.mate !== null && candidate.mate > 0
    ? "Stockfish sees mate in " + candidate.mate + ". Keep checking the strongest defence at every step."
    : candidate.mate !== null && candidate.mate < 0
      ? "Stockfish sees a forced mate against you. Look for checks or blocks that prolong resistance."
      : idea?.later ?? longTerm(game, us, phase, line);
  return { priority, title, reason, next, later, line };
}

// Compare the opponent's options at the same depth, from their perspective.
export function practicalChance(fen: string, options: CandidateMove[]) {
  const [best, ...others] = [...options].sort((a, b) =>
    getComparableScore(b.score, b.mate) - getComparableScore(a.score, a.mate));
  if (!best || (best.mate !== null && best.mate < 0)) return;
  const examples = [];
  for (const option of others) {
    const losesMate = option.mate !== null && option.mate < 0;
    if (!losesMate && (best.mate !== null || option.mate !== null || best.score - option.score < 100)) continue;
    const line = replayLine(fen, option.pv.slice(0, 4));
    if (line.length < 2) continue;
    const [mistake, answer] = line;
    // Prefer a tempting capture or a forcing refutation over an arbitrary quiet error.
    const rank = (losesMate ? 8 : 0) + (mistake.captured ? 4 : 0) +
      (answer.san.endsWith("+") ? 2 : 0) + (answer.captured ? 1 : 0);
    examples.push({ line, losesMate, rank, loss: (best.score - option.score) / 100 });
  }
  const example = examples.sort((a, b) => b.rank - a.rank)[0];
  if (example) return { ...example, best: new Chess(fen).move(best.uci).san };
}
