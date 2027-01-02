# Woodpecker puzzle bank

The four JSON files contain 25,500 active tactics from the [Lichess open puzzle database](https://database.lichess.org/#puzzles), published under [CC0](https://creativecommons.org/publicdomain/zero/1.0/).

| File | Rating | Original | First expansion | Second expansion | Latest change | Active |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| `beginner.json` | 400–999 | 1,250 | 500 | 0 | −250 | 1,500 |
| `intermediate.json` | 1000–1499 | 1,250 | 500 | 2,000 | +250 | 4,000 |
| `advanced.json` | 1500–1999 | 1,250 | 2,000 | 4,000 | +2,750 | 10,000 |
| `expert.json` | 2000–2999 | 1,250 | 2,000 | 4,000 | +2,750 | 10,000 |
| **Total** | | **5,000** | **5,000** | **10,000** | **+5,500** | **25,500** |

Each expansion uses combinations of Lichess themes absent from every earlier batch. The importer ignores tag order and omits length, evaluation and player-strength labels. The first expansion introduced 3,303 combinations, the second added 7,794 and the latest 5,750 puzzles added 5,241.

The first move in each row is the opponent's setup move. Apply it to `initialFen` before presenting the board. The remaining UCI moves alternate between the player and the opponent.

## Maintenance

Saved sets reference puzzle IDs in order. Preserve existing IDs and solution lines when updating the bank. The guest pack and warm-up also use fixed IDs from these files. The last 250 beginner entries from the first expansion are [retired](../retired/woodpecker.json). Existing sets and scheduled reviews can still resolve their IDs. New selections use the four active files.

Run `node scripts/build-puzzle-banks.mjs path/to/lichess_db_puzzle.csv` to fill the configured Woodpecker and [Puzzle Rush](../rush/) quotas. It reads up to 3,000,000 rows from a CSV with the Lichess header and appends only to files below their targets. All expansions used the December 2026 snapshot. The latest import used the final 2,864,688 complete rows, beginning with `XSH9u`. The new puzzles were also checked against the 2,000 retired Rush entries from the former combined Village and Rush catalog.

Both banks require at least 200 plays, popularity of at least 90 and rating deviation of at most 95. IDs and piece layouts before and after the setup move are reserved across both banks, Village and its guest sampler.

Run `node tests/woodpecker.cjs` and `node tests/puzzleRush.cjs` to replay the lines and check the catalogs, saved sets, previews and Rush progression.
