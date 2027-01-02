import { Chess, type Move, type PieceSymbol, type Square } from "chess.js";

export type MoveContext = Pick<Move, "before" | "lan">;
type Mood = "sly" | "angry" | "happy" | "startled" | "haunted" | "defeated";
const pieces = { p: "pawn", n: "knight", b: "bishop", r: "rook", q: "queen", k: "king" };
const center: Square[] = ["d4", "e4", "d5", "e5"];
const priority: Record<PieceSymbol, number> = { k: 6, q: 5, r: 4, b: 3, n: 3, p: 1 };

function comment(cue: string, mood: Mood, ...lines: string[]) {
  return { cue, mood, lines };
}

// The board is the position immediately after the player's legal move.
// Choose the chess fact first. Only wording varies within that fact.
export function moveCommentary(move: Move, board = new Chess(move.after), escaped = new Chess(move.before).inCheck()) {
  const { color, from, to, san, captured, promotion } = move;
  const piece = pieces[move.piece];
  const opponent = board.turn();
  const check = san.endsWith("+");
  const lost = captured && pieces[captured];
  if (san.endsWith("#")) return comment("mate", "defeated",
    "Checkmate. You got me!", "My king’s trapped. That’s mate!", "Ouch. I missed that mate!",
    `Mate on ${to}! Well played.`);

  if (promotion) {
    const result = pieces[promotion];
    const extra = check ? " And check!" : "";
    if (lost) return comment("capturePromotion", "startled",
      `My ${lost} for a new ${result}?!${extra}`, `You took my ${lost} and got a ${result}!${extra}`,
      `I lost a ${lost} and you gained a ${result}!${extra}`, `My ${lost} on ${to} is gone. A ${result}?!${extra}`);
    return comment("promotion", "startled",
      `A new ${result}?!${extra}`, `That pawn’s a ${result} now!${extra}`,
      `You picked a ${result} for promotion!${extra}`, `A ${result} on ${to}?!${extra}`);
  }
  if (move.isEnPassant()) return comment("pass", "angry",
    "En passant?! My pawn!", "Ugh, I forgot about en passant!", "You caught my pawn en passant!",
    `En passant on ${to}? That stings!`);
  if (move.isKingsideCastle() || move.isQueensideCastle()) {
    const side = move.isKingsideCastle() ? "kingside" : "queenside";
    if (check) return comment("castleCheck", "startled",
      "You castled with check?!", "Castling AND check? Clever!", "Whoa, check from castling!",
      `You castled ${side} with check!`);
    return comment("castle", "sly",
      `Castling ${side}, huh?`, "Tucking your king away, I see.", "Castled just like that!",
      `So your king’s on ${to} now.`);
  }

  const hits = (square: Square) => board.attackers(square, color).includes(to);
  const occupied = board.board().flat().filter(p => p !== null);
  const targets = occupied.filter(p => p.color === opponent && p.type !== "k" && hits(p.square))
    .sort((a, b) => priority[b.type] - priority[a.type]);
  const [first, second] = targets.map(p => pieces[p.type]);

  if (check) {
    const king = board.findPiece({ type: "k", color: opponent })[0];
    const checkers = board.attackers(king, color);
    if (checkers.length > 1) return comment("doubleCheck", "startled",
      "Double check?!", "Two checks at once! My poor king!", "Double check! My king has to move.",
      `Double check on ${king}?!`);
    if (!checkers.includes(to)) {
      const square = checkers[0];
      const checker = pieces[board.get(square)!.type];
      return comment("discoveredCheck", "startled",
        `A discovered check from your ${checker}?!`, `That hidden ${checker} gave check!`,
        `Oh! You uncovered a ${checker} check!`, `Surprise check from that ${checker} on ${square}!`);
    }
    if (lost) return comment("checkCapture", "startled",
      `My ${lost} AND a check?!`, `You took my ${lost} with check!`, `I lose a ${lost} and I’m in check?!`,
      `My ${lost} on ${to} fell with check!`);
    if (first && targets[0].type !== "p") return comment("checkFork", "startled",
      `Check! My ${first}’s in trouble too!`, `You forked my king and ${first}?!`,
      `A ${piece} fork! My king and my ${first}!`, `Check! And my ${first} on ${targets[0].square}?!`);
    return comment("check", "startled",
      `A ${piece} check?!`, "Whoa, my king’s in check!", `That ${piece} caught my king off guard!`,
      "Check! Where can my king go?", `Check from ${to}?!`);
  }

  if (lost) {
    if (escaped) return comment("escapeCapture", "angry",
      `You took my ${lost} to get out of check!`, `My ${lost}! So much for that check.`,
      `That cost me a ${lost} and my check!`, `You answered check by taking my ${lost} on ${to}!`);
    if (captured === "q") return comment("queenCapture", "angry",
      "No! My queen!", "Ugh, I needed that queen!", `My queen fell to your ${piece}?!`,
      "There goes my queen. Ouch!", `My queen on ${to}! How did I miss that?`);
    return comment("capture", "angry",
      `Hey! I needed that ${lost}!`, `Ugh, there goes my ${lost}!`, `Give me back my ${lost}!`,
      `Your ${piece} got my ${lost}. Ouch!`, `I liked that ${lost}!`, `My ${lost} on ${to}! No!`);
  }
  if (escaped) {
    if (move.piece === "k") return comment("kingEscape", "happy",
      "Nice escape, king!", "Your king dodged my check!", "Ha! Your king slipped away.",
      `Nice king escape to ${to}!`);
    return comment("block", "happy",
      `Nice block with the ${piece}!`, `That ${piece} stopped my check!`, "Good block! Your king’s out of check.",
      `Clever block on ${to}!`);
  }

  if (second && targets[0].type !== "p") {
    const pair = first === second ? `both my ${first}s` : `my ${first} and ${second}`;
    return comment("fork", "startled",
      `You forked ${pair}?!`, `A ${piece} fork! Two targets!`, `Oh no! That ${piece} attacks ${pair}!`,
      `That fork on ${to} hurts!`);
  }
  if (first && targets[0].type !== "p") return comment("attack", "startled",
    `Hey, hands off my ${first}!`, `My ${first}’s under attack!`, `Your ${piece} is after my ${first}?!`,
    `Whoa, my ${first}’s in trouble!`, `You’re after my ${first} on ${targets[0].square}!`);

  // A line piece can attack the queen even when the moving piece doesn't.
  for (const queen of occupied.filter(p => p.type === "q" && p.color === opponent)) {
    const attackers = board.attackers(queen.square, color);
    if (!attackers.length) continue;
    const before = new Chess(move.before).attackers(queen.square, color);
    const revealed = attackers.find(square => !before.includes(square));
    if (revealed) {
      const attacker = pieces[board.get(revealed)!.type];
      return comment("discovery", "startled",
        `That hidden ${attacker} is after my queen!`, "A discovered attack on my queen?!",
        "You opened a line to my queen!", `My queen! I missed that ${attacker} on ${revealed}.`);
    }
  }
  if (first) {
    if (move.piece === "p") return comment("pawnClash", "sly",
      "A pawn clash? Bring it on!", "Which pawn falls first?", "Our pawns are going head to head!",
      "You’re challenging my pawn, huh?", "That pawn’s picking a fight!", `After my pawn on ${targets[0].square}?`);
    return comment("pawnAttack", "sly",
      "Eyeing my pawn, are you?", `That ${piece} wants my pawn!`, "Do I defend this pawn or let it go?",
      "You’re putting pressure on my pawn.", `I see you eyeing my pawn on ${targets[0].square}.`);
  }

  if (move.piece === "p") {
    const rank = Number(to[1]) + (color === "w" ? 1 : -1);
    if (center.includes(to)) return comment("centerPawn", "sly",
      "Going straight for the center, huh?", "A center pawn push. Bold!", "You want the center? So do I.",
      "That pawn’s claiming space in the middle.", "A fight for the center? I’m in!",
      "How do I challenge that central pawn?", "Making room in the center, I see.",
      "Your pawn’s right in the middle of things.", `That push to ${to} grabs central space.`);
    if (rank === 1 || rank === 8) return comment("seventh", "haunted",
      "One rank from promotion. I’m watching.", "That pawn’s so close to promoting!",
      "I’d better stop that pawn before it promotes.", `A pawn on ${to} already? So close to promotion.`);
    const wing = to[0] <= "c" ? "on the queenside" : to[0] >= "f" ? "on the kingside" : "in the middle";
    return comment("pawn", "sly",
      `A pawn push ${wing}, huh?`, "What’s that pawn clearing the way for?",
      "A pawn push. What’s the plan?", `I’ll keep an eye on that pawn on ${to}.`);
  }

  if (move.piece === "r" && !occupied.some(p => p.type === "p" && p.square[0] === to[0])) {
    return comment("openFile", "sly",
      "An open file for your rook, huh?", "That rook loves an open file.",
      "I might contest that open file.", `Your rook found the open ${to[0]}-file.`);
  }
  if (center.some(hits)) return comment("centerControl", "sly",
    `That ${piece}’s eyeing the center.`, `Fighting for the center with your ${piece}?`,
    `I see your ${piece} covering the center.`, `Your ${piece} on ${to} has a say in the center.`);
  const defended = occupied.filter(p => p.color === color && p.type !== "k" && hits(p.square))
    .sort((a, b) => priority[b.type] - priority[a.type]);
  const ally = defended.find(p => board.isAttacked(p.square, opponent)) ?? defended[0];
  if (ally) {
    const target = pieces[ally.type];
    return comment("defend", "happy",
      `Nice cover for your ${target}!`, `Your ${piece}’s got that ${target} covered!`,
      `A little backup for your ${target}. Smart!`, `Good defense of your ${target} on ${ally.square}!`);
  }

  const attacker = board.attackers(to, opponent)[0];
  if (attacker) {
    const threat = pieces[board.get(attacker)!.type];
    return comment("exposed", "haunted",
      `Careful. My ${threat} sees your ${piece}.`, `Did you spot my ${threat} attacking your ${piece}?`,
      `That ${piece} is in my ${threat}’s sights.`, `My ${threat} covers ${to}. Feeling brave?`);
  }
  return comment("relocate", "sly",
    `What’s that ${piece} planning?`, `Where’s your ${piece} headed next?`,
    `I’ll keep an eye on that ${piece}.`, `From ${from} to ${to}? What’s that ${piece} up to?`);
}

const endings = {
  win: ["Checkmate! I did it!", "That’s mate. What a game!", "Checkmate! Rematch?"],
  loss: ["Checkmate. My poor king!", "You got me. That’s checkmate!", "Ouch. I missed that mate!"],
  resign: ["You resigned. Good game!", "A win by resignation. Rematch?"],
  clockWin: ["Your clock ran out. I win on time.", "You’re out of time. That’s a win for me."],
  clockLoss: ["My clock ran out. You win on time!", "I ran out of time. The game is yours!"],
  stalemate: ["Stalemate. No legal moves and no check, so we draw.", "That’s stalemate! The game is drawn."],
  repetition: ["Threefold repetition. We’ve drawn the game.", "That position came up three times. It’s a draw."],
  material: ["Insufficient material. Neither of us can mate.", "We don’t have enough material for mate. Draw!"],
  fifty: ["That’s a draw by the fifty-move rule.", "Fifty moves each without a capture or pawn move. Draw!"],
  draw: ["The game is drawn.", "A draw. Half a point each."],
};

export function gameCommentary(result: "win" | "loss" | "draw", reason?: string) {
  const cue = reason === "Resignation" ? "resign"
    : reason === "Time expired" ? (result === "win" ? "clockWin" : "clockLoss")
    : reason === "Stalemate" ? "stalemate"
    : reason === "Threefold repetition" ? "repetition"
    : reason === "Insufficient material" ? "material"
    : reason === "Fifty-move rule" ? "fifty" : result;
  return { cue, lines: endings[cue] };
}

// Recreate the legal move before synthesizing anything. Square names and
// piece names come from chess.js, never from free text supplied by a client.
export function allowedCommentary(text: string, position?: MoveContext) {
  if (!position) return Object.values(endings).some(lines => lines.includes(text));
  try {
    const board = new Chess(position.before);
    const escaped = board.inCheck();
    const { lan } = position;
    const move = board.move({ from: lan.slice(0, 2), to: lan.slice(2, 4), promotion: lan[4] });
    return move.before === position.before && move.lan === position.lan &&
      moveCommentary(move, board, escaped).lines.includes(text);
  } catch {
    return false;
  }
}
