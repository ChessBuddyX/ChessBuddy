# Woodpecker puzzle bank

The four JSON files contain 5,000 tactics from the [Lichess open puzzle database](https://database.lichess.org/#puzzles), published under [CC0](https://creativecommons.org/publicdomain/zero/1.0/). The source CSV used for this selection had a Last-Modified date of 1 December 2026.

Each band has 1,250 puzzles. Ratings range from 400 to 999 for beginner, 1000 to 1499 for intermediate, 1500 to 1999 for advanced and 2000 to 2999 for expert. The importer requires at least 200 plays, popularity of 90 or more, and rating deviation of 95 or less. It rotates through tactical themes and excludes duplicate IDs and board layouts across these files and Practice.

The first move in each row is the opponent's setup move. Apply it to `initialFen` before presenting the board. The remaining UCI moves alternate between the player and the opponent.

## Maintenance

Saved sets reference puzzle IDs in order. Preserve existing IDs and solution lines when updating the bank. The guest pack and warm-up also use fixed IDs from these files.

To reproduce the original selection in a clean checkout, run `node scripts/build-woodpecker.mjs path/to/lichess_db_puzzle.csv` with the same decompressed source. Only the first 250,000 rows are needed. Run `node tests/woodpecker.cjs` to replay all lines and check the bands, duplicates, previews, set storage and progress.
