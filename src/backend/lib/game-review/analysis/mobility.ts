import { Chess, type Color, type Square } from "chess.js";

const value = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 };

// Generate legal destinations once per side. Changing turns invalidates en passant.
export function mobilityProfile(position: Chess, side: Color) {
    const fields = position.fen().split(" ");
    if (fields[1] !== side) fields[3] = "-";
    fields[1] = side;
    const board = new Chess(fields.join(" "));
    const opponent = side === "w" ? "b" : "w";
    const effective = new Map<Square, number>();
    const seen = new Set<string>();
    let unsafe = 0;
    for (const move of board.moves({ verbose: true })) {
        const key = move.from + move.to;
        if (seen.has(key) || move.captured === "k") continue;
        seen.add(key);
        const attackers = board.attackers(move.to, opponent);
        const support = board.attackers(move.to, side).filter(s => s !== move.from);
        const gain = move.captured ? value[move.captured] : 0;
        const cheaper = attackers.some(s => value[board.get(s)!.type] < value[move.piece] - gain);
        const exposed = attackers.length > 0 && gain < value[move.piece] &&
            (cheaper || !support.length);
        if (exposed) unsafe++;
        effective.set(move.from, (effective.get(move.from) ?? 0) + (exposed ? 0.25 : 1));
    }
    return { effective, unsafeFraction: seen.size ? unsafe / seen.size : 0 };
}
