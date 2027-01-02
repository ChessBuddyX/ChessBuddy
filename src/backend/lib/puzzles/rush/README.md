# Puzzle Rush

All timers draw from the 5,000 puzzles in `puzzles.json`. The source is the [Lichess open puzzle database](https://database.lichess.org/#puzzles) under [CC0](https://creativecommons.org/publicdomain/zero/1.0/). The catalog shares no puzzle IDs or setup or solving positions with Woodpecker or Village.

The first move sets up the puzzle from `initialFen`. The rest of `moves` alternates between the player and the opponent. The early rating ranges have larger pools because every run starts there. Puzzles below 600 take at most two player moves. From 1400 they take at least two, and from 1800 they take at least three.

Every tenth round needs a puzzle with at least two player moves rated 200–400 above the previous puzzle. Run `node tests/puzzleRush.cjs` to check every possible pre-boss rating and replay the catalog. See the [shared import instructions](../woodpecker/README.md#maintenance) when expanding the pool.
