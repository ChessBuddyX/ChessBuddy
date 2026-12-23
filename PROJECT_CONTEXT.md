# ChessMind - Project Context

Source-grounded snapshot, inspected 2026-12-23. Paths below are relative to the repository root. "Implemented" describes behavior found in source; product intent is inferred from UI copy and metadata.

## 1. Purpose

**Observed intent:** ChessMind (some UI also says ChessBuddy) is a chess learning/analysis web app: users save or import games, explore openings, solve Lichess puzzles, and use Stockfish-backed move/game review with optional Groq-generated coaching. The project metadata calls it "Chessmind | Chess Coach."

## 2. Stack and runtime

- Next.js **16.5.0** App Router, React/React DOM **19.3.1**, TypeScript **5**, pnpm **12.16.1**.
- Tailwind CSS **4.3.3** using `@tailwindcss/turbopack`; `lucide-react` icons; `next/font/google` (Geist, Geist Mono, Montserrat); `lenis` is installed.
- Chess: `chess.js` **1.4** for legal moves/FEN/PGN replay; `react-chessboard` **5.12** for board display/input; `@echecs/pgn` **5** for PGN parsing.
- Engine: bundled Stockfish 19 Lite JS/WASM, browser Web Worker; no remote chess-engine service found.
- Server/data: MongoDB through Mongoose **9.13**; Zod **4.6** validation; Axios for server/client HTTP; Argon2 password hashing; `jose` JWT signing/verification (`jsonwebtoken` is installed but not used in the auth path inspected).
- Scripts: `pnpm dev`, `pnpm build`, `pnpm start`, `pnpm lint`; no test script or test suite surfaced in the source listing.
- TypeScript is strict, alias `@/*` maps to `src/*`. `next.config.ts` enables `cacheComponents` and `partialPrefetching`, disables `reactStrictMode`, and configures Tailwind's Turbopack CSS loader.
- Server configuration reads `MONGODB_URI`, `JWT_SECRET`, `GROQ_API_KEY`, `GROQ_MODEL`, and `LICHESS_API_TOKEN`; values intentionally omitted.

## 3. Source structure (generated output and dependencies omitted)

```text
src/
  proxy.ts                         page-route JWT gate
  app/
    page.tsx                       landing page
    layout.tsx, providers.tsx, globals.css
    (auth)/login/page.tsx, signup/page.tsx
    (main)/layout.tsx
      games/page.tsx, games/[gameId]/page.tsx
        games/[gameId]/review/page.tsx
      openings/page.tsx, openings/[slug]/page.tsx
      play/page.tsx, puzzles/page.tsx
    api/
      auth/{login,logout,signup}/route.ts
      games/route.ts, games/import/route.ts, games/explain-move/route.ts
        games/[gameId]/route.ts, rename/route.ts, review/route.ts
      openings/{explorer,explain}/route.ts
      puzzles/{daily,next}/route.ts
    components/
      chess/{ChessBoard,ChessWorkspace,MoveHistory,PgnTextImport}.tsx
      Engine/{EngineLines,EvalBar}.tsx
      review/{DetailedGameReport,EvaluationGraph}.tsx
      opening/{OpeningsCatalogView,OpeningTrainer,OpeningExplorer,
        OpeningInfo,OpeningMiniBoard,OpeningBestAgainstPanel,
        OpeningStatsAndMistakesPanel,OpeningTraitBars,OpeningTraitRadar,
        OpeningTrapsPanel,OpeningWeaknessesAIPanel}.tsx
      auth/{AuthForm,AuthLayout}.tsx, ai/AIAvatar.tsx
      home/HomeDiscoveryLab.tsx, layout/{AppHeader,AppSidebar}.tsx
    hooks/
      chess/{useChessGame,useChessEngine,useGameAutosave,
        useMoveClassification,useBrilliantVerification}.ts
      review/{useGameReview,useGameReviewAnalysis}.ts
      openings/{useOpeningExplorer,useOpeningMistakeAnalysis}.ts
    providers/ReviewManagerProvider.tsx
    stockfish/{engine.ts,stockfish.wasm.js,stockfish.wasm}
    testing/page.tsx
  backend/
    ai/ prompts, Zod schemas, request clients, Groq services
    lib/{auth,chess,errors,game-review,games,opening-data,
      openings,puzzles,validations}/
    models/{User,Game,GameReview}.ts
  types/{auth,engine,game-review,opening-explorer}.ts
    chess/game.ts
public/
  stockfish-19-lite-single.js, stockfish-19-lite-single.wasm,
  stockfish.wasm.js, stockfish.wasm, stockfish-19-Copying.txt
  images/avatar/{best,blunder,good,great,inaccuracy,mistake}.png
  branding and default Next.js SVG/PNG assets
```

`src/backend/lib/game-review/` contains `analysis/`, `criticalMoments/`, and `engine/` submodules; `src/backend/lib/games/` contains `pgn/`. The large `src/backend/lib/opening-data/openings.json` is the local ECO/opening-position index. `.next/`, `node_modules/`, `tsconfig.tsbuildinfo`, and engine binaries are build/dependency/generated assets, not source directories.

## 4. Routing and application architecture

- Route groups do not appear in URLs: `(auth)` provides `/login` and `/signup`; `(main)` provides `/games`, `/games/[gameId]`, `/games/[gameId]/review`, `/openings`, `/openings/[slug]`, `/play`, and `/puzzles`.
- `app/layout.tsx` sets metadata/fonts/styles and wraps children in `Providers`; `app/providers.tsx` globally installs `ReviewManagerProvider`. `(main)/layout.tsx` adds `AppSidebar`.
- Game detail and review pages await Next dynamic `params` (typed as promises) inside `Suspense`; most interactive pages/components are client components, while catalog/detail pages load local data server-side.
- `src/proxy.ts` verifies the `token` JWT for page navigation, redirects unauthenticated users to `/login?next=...`, and redirects authenticated users away from login/signup. Its matcher excludes API routes, so API auth is implemented separately with `withAuth`.
- Error handling for authenticated API handlers flows through `withAuth` -> `withErrorHandler` -> `errorHandler`. Request data is generally Zod-validated at route/service boundaries.

## 5. Main features and data flow

### Game workspace and persistence

- `/games`: `app/(main)/games/page.tsx` lists, creates, renames, and deletes owned games through `/api/games` and `/api/games/[gameId]`; `PgnTextImport` posts PGN to `/api/games/import`.
- `/games/[gameId]`: `ChessWorkspace` loads the game, composes `useChessGame`, `ChessBoard`, `MoveHistory`, `useChessEngine`, `useGameAutosave`, `useGameReview`, and `useGameReviewAnalysis`. Workspace tabs expose live analysis/explorer/review features; selecting engine lines can navigate/play continuations. Move explanations are requested via `requestMoveExplanation`.
- `useChessGame` owns client state as a keyed variation tree. Nodes store parent/children, main and last-visited child IDs, move metadata, and resulting FEN. Move legality is delegated to `chess.js`; existing child moves are reused, alternatives preserved, and navigation can select/promote branches. The selected path is the source for SAN history, PGN, opening identification, and current position.
- `ChessBoard` renders `react-chessboard`; it uses `chess.js` for legal-square hints and promotion detection, supports click/drag input, promotion choice, last-move/hint/accuracy overlays, and engine best-move arrows. `MoveHistory` renders mainline and sibling variations and navigates by node ID.
- `useGameAutosave` serializes `{title,nodes,currentNodeId,forwardNodeIds}`, debounces autosave by 800 ms, flushes on page hide, and sends the current `__v`. `updateGame` checks the version and variation-tree validity; Mongoose optimistic concurrency plus explicit checks return HTTP 409 on conflicts.
- `Game` schema (`models/Game.ts`) stores the tree as a Mongoose `Map`, title, source (`manual|pgn`), PGN metadata, current/forward navigation state, timestamps, and schema version. API responses flatten maps for clients. Deleting a game also deletes its `GameReview`.
- PGN path: `@echecs/pgn` parses one game only (1 MiB maximum); `buildVariationTreeFromPgn` resolves parsed SAN against legal `chess.js` moves, retains recursive variations, and persists the resulting tree and metadata rather than raw PGN.

### Chess engine and move classification

- `app/stockfish/engine.ts` wraps a Worker loading `/stockfish-19-lite-single.js`; it sends UCI, parses `info`/`bestmove`, supports queued position replacement/cancel, `evaluatePosition` and promise-based `analyzePosition`, and terminates on page hide/unmount paths.
- `useChessEngine` starts up to depth 24, MultiPV 5 by default (workspace invokes engine instances per evaluated position); it publishes current-FEN analysis at depth >=10 or on mate and tracks completion/fallback states. `EvalBar` shows white-perspective score/mate; `EngineLines` displays selectable MultiPV PVs.
- `useMoveClassification` / `classifyMoveDetailed` combine engine candidates, before/after evaluations and mates, and expected-points loss; it normalizes score perspective, handles forced mates/only-legal/checkmate moves, and uses `openings.json` position-after-move matches to prioritize `book`. Classes include brilliant/great/best/good/inaccuracy/mistake/blunder/book.
- `useBrilliantVerification` is a separate Stockfish-backed sacrifice verifier (depth 20, MultiPV 5) with material/center/king-pressure/mobility and PV tactics metrics. The classifier accepts its result, but the game-review batch currently calls it with `brilliantVerification: null`; do not assume all review "brilliant" labels use this verifier.

### Game review and state management

- Global review jobs are an in-memory singleton (`backend/lib/game-review/reviewManager.ts`) exposed through `ReviewManagerProvider` using `useSyncExternalStore`; it deduplicates by game ID + mainline signature, allows at most two concurrent jobs, reports progress, and supports cancellation. It is browser-session state, not a durable server queue.
- `useGameReviewAnalysis` extracts the explicit mainline (`getMainline`), hashes `{startingFen,moves}` with SHA-256, analyzes sequentially in browser Stockfish at depth 20 / MultiPV 2, and posts the completed payload to `/api/games/[gameId]/review`.
- Review payload contains per-move classifications, white-relative evaluations, expected-points loss, best UCI/PV, per-player accuracy and phase accuracy, pawn snapshots, critical moments, piece-activity and tactical-play metrics. Snapshots are sampled every 8 plies, at final ply, and at critical moments; up to 8 critical moments are selected. Critical moments try `/api/games/explain-move`; if unavailable, the heuristic fallback reason is retained.
- Accuracy and phase calculations are in `backend/lib/game-review/engine/accuracy.ts`; phase detection, pawn structure, piece activity, tactical play and critical-moment heuristics are separate modules. `createGameAnalysisBreakdown` currently fills piece activity/tactical play and initializes exchange/pawn/other metric summaries to zero/empty placeholders.
- `useGameReview` fetches summary first and details on demand, keys cached/in-flight details by game + mainline payload, and guards stale requests with IDs. `GET /review` checks game ownership, current mainline SHA-256, analysis version, and completed status; summary projection is lighter than `?view=details`. `DetailedGameReport` renders the report and `EvaluationGraph` links move/evaluation points back to workspace nodes.
- Review version/config lives in `backend/lib/game-review/config.ts`: engine label `stockfish-19-lite`, analysis version 1, depth 20, MultiPV 2, max 8 critical moments.

### Openings

- `/openings` server-loads `getOpeningsCatalog`, recommendations and trap counts into `OpeningsCatalogView`; `/openings/[slug]` resolves curated opening data and renders `OpeningTrainer` with selected tab from `?tab=`.
- `openingCatalog.ts` combines curated families/traits with `openings.json` ECO lines; `identifyOpening` searches a played path backwards by EPD key (first four FEN fields), supporting transpositions; `identifyOpeningAtPosition` checks only the exact position.
- `OpeningTrainer` supports line study/test, side selection, hints/reveal/reset, traps and study context. `OpeningExplorer` calls `useOpeningExplorer`, which debounces requests 450 ms and keeps a bounded client cache keyed by source/move count/FEN.
- Authenticated `GET /api/openings/explorer` accepts FEN, `source=lichess|masters`, and move count. `getOpeningExplorer` normalizes FEN, clamps moves to 1-12, uses Lichess Explorer (`explorer.lichess.org/{source}`), has a 10 s timeout and in-memory server cache (60 s, max 300). Token absence produces 503.
- `useOpeningMistakeAnalysis` evaluates the position and up to 10 popular continuations sequentially with Stockfish (depth 12 base, 11 after moves), estimates evaluation loss/classification, and extracts punishment PV. `OpeningWeaknessesAIPanel` can submit engine lines plus explorer stats to the Groq-backed opening explanation service.

### Puzzles, auth, and landing/play

- `/puzzles` implements an interactive puzzle board, move checking, retries, hints/reveal, solution playback and next-puzzle flow (`classifyPuzzleMove` and `startPuzzleSequence` are local page logic).
- `GET /api/puzzles/daily` fetches Lichess daily puzzle with 30-minute Next revalidation; `/api/puzzles/next?exclude=...` attempts Lichess batch mix when a token exists, then falls back to a curated ID list. `parseLichessPuzzle` converts the source game PGN/initial ply into FEN, solution, themes, and metadata. These two API handlers do not use `withAuth`; unlike protected game/opening routes, they are public in the inspected code.
- Auth pages share `AuthForm` and Zod schemas. Signup/login use Argon2, Mongo `User`, `jose` HS256 JWTs (7-day expiry), and an HTTP-only, SameSite=Lax `token` cookie. User model has unique username/email indexes.
- Root `/` is a custom marketing/discovery page (`app/page.tsx`). `/play` is currently a mode-selection UI only: computer selection displays a "setup will be available in the next step" message; friend/online options are disabled as coming soon. Do not treat `/play` as a working chess-game opponent mode.

## 6. API inventory

| Route | Methods | Behavior / protection |
|---|---|---|
| `/api/auth/signup`, `/api/auth/login` | POST | Public; validate, persist/authenticate user, set JWT cookie |
| `/api/auth/logout` | POST | Clears cookie |
| `/api/games` | GET, POST | Authenticated list/create |
| `/api/games/[gameId]` | GET, PATCH, DELETE | Authenticated read/versioned update/delete |
| `/api/games/[gameId]/rename` | PATCH | Authenticated rename |
| `/api/games/import` | POST | Authenticated one-game PGN import |
| `/api/games/[gameId]/review` | GET, POST | Authenticated summary/details retrieval and verified review save |
| `/api/games/explain-move` | POST | Authenticated, Zod-validated Groq move explanation using client-supplied Stockfish data |
| `/api/openings/explorer` | GET | Authenticated Lichess Explorer proxy |
| `/api/openings/explain` | POST | Authenticated, Zod-validated Groq opening analysis |
| `/api/puzzles/daily`, `/api/puzzles/next` | GET | Public Lichess puzzle proxy/fallback |

No source route for `/api/openings/suggest` appears in the current API tree; `ways.md` is historical notes and should not be treated as the active endpoint inventory.

## 7. Persistence, constraints, and debugging notes

- Mongo models: `User`, `Game`, `GameReview`. `connectDB()` caches its Mongoose connection/promise on `globalThis`; the module requires `MONGODB_URI`.
- API ownership is enforced by matching `userId` for game/review reads/writes. Game updates validate tree structure (root, parent-child reciprocity, valid selected/forward nodes, reachability, cycle exclusion) and version.
- Review validity is tied to the selected **mainline** signature, not every variation; a mainline change or `ANALYSIS_VERSION` mismatch requires re-analysis. Review engine processing and job state live in the browser, while completed results persist server-side.
- Scores cross perspectives in multiple places: the live `useChessEngine` presents mover-to-move scores (multiplied by side-to-move); persisted review/graph evaluations are explicitly White-relative centipawns. Check perspective before comparing values.
- Stockfish is client-worker/WASM work. Browser Worker availability, engine startup/termination, and sequential review runtime are relevant when debugging stalls; review jobs are not resumed after a page/session loss.
- The project has no centralized client state library; local React state/hooks own feature state, with only review jobs shared through the singleton external store. Server state is fetched through route handlers with Axios/fetch.
- `README.md` is the create-next-app starter and does not document these application features. The source and current routes are authoritative.

## 8. Snapshot caveat

The worktree already contained uncommitted edits in `src/app/components/chess/ChessWorkspace.tsx`, `src/app/hooks/review/useGameReview.ts`, `src/backend/lib/game-review/config.ts`, and `src/backend/lib/game-review/getGameReview.ts` when inspected. This document describes the visible working-tree implementation, not necessarily the committed baseline. No application source was changed to produce this document.
