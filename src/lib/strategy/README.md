# Strategy courses

Each course consists of seven groups of four lessons in tier order. A lesson uses two lines beginning with the same learner move. The main line includes the first move. The branch starts with a different opponent response to that move. Together these lines contain four learner moves. The fifth exercise starts from the separate test position.

Moves use standard algebraic notation. Each entry in `notes` explains one learner move in play order. Null entries retain the original guided text from `src/lib/strategy.ts`. Keep lesson IDs and the order of existing exercises stable because the progress API uses these IDs. The first choice in each plan is correct. The board varies the order in which it presents the choices.

Some studies and assessments use positions from the [Lichess open puzzle database](https://database.lichess.org/#puzzles), released under [CC0](https://creativecommons.org/publicdomain/zero/1.0/). Lichess comments in the data files record those puzzle IDs. The selected IDs exclude the existing Woodpecker and Practice sets. The lesson text and alternate lines were authored for these courses.

Run `node tests/learn.cjs` to check the positions, continuations, comparisons, assessment prerequisites and saved progress.
