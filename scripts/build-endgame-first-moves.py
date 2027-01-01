"""Rebuild or verify the Endgames Try opening cache with local Syzygy WDL files."""
import argparse
import json
import subprocess
from pathlib import Path

import chess
import chess.syzygy

root = Path(__file__).resolve().parents[1]
target = root / "src/lib/endgameFirstMoves.ts"
# Reuse the same opening move and FEN normalization as the player and progress API.
catalog = """
require('./tests/load.cjs');
const { techniques } = require('./src/lib/techniques.ts');
const { practicePosition } = require('./src/lib/techniqueGame.ts');
const positions = techniques.filter(d => d.group === 'endgames').flatMap(d =>
  d.positions.map((_, i) => [d.id, d.goal, practicePosition(d, i).fen]));
process.stdout.write(JSON.stringify(positions));
"""


def build(tables):
    rows = json.loads(subprocess.check_output(["node", "-e", catalog], cwd=root))
    lines = [
        "// Syzygy results from the moving player's perspective, grouped by UCI move.",
        "// Only the 240 playable starting positions are bundled. Clocks are part of the key.",
        "export const firstMoveResults: Record<string, [wins: string, draws: string, losses: string]> = {",
    ]
    seen = set()
    for lesson, goal, fen in rows:
        game = chess.Board(fen)
        expected = 2 if goal == "Win" else 0
        if fen in seen or not game.is_valid() or tables.probe_wdl(game) != expected:
            raise ValueError(f"Invalid, repeated or incorrectly labelled board for {lesson}: {fen}")
        seen.add(fen)
        groups = {2: [], 0: [], -2: []}
        for move in list(game.legal_moves):
            game.push(move)
            result = -tables.probe_wdl(game)
            game.pop()
            groups[0 if abs(result) == 1 else result].append(move.uci())
        if not groups[expected] or len(groups[expected]) * 2 >= game.legal_moves.count():
            raise ValueError(f"Expected a challenging first decision for {lesson}: {fen}")
        choices = [" ".join(moves) for moves in groups.values()]
        lines.append(f'  "{fen}": {json.dumps(choices)},')
    return "\n".join([*lines, "};", ""])


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("tables", type=Path, help="Directory containing .rtbw files")
    parser.add_argument("--check", action="store_true", help="Compare with the saved cache without writing")
    args = parser.parse_args()
    with chess.syzygy.open_tablebase(str(args.tables)) as tablebase:
        output = build(tablebase)
    if args.check:
        if target.read_text(encoding="utf-8") != output:
            raise SystemExit("The endgame opening cache needs to be rebuilt.")
        print("All first moves match the local Syzygy tables.")
    else:
        target.write_text(output, encoding="utf-8")
