# Mi-Chess Review

Paste a Chess.com or Lichess game link, a PGN, or a plain list of moves, and get a review in the style of Chess.com's Game Review: a grade and a short explanation for every move, accuracy and an estimated rating for each player, an evaluation graph, the engine's better line, a chance to retry your mistakes, and a board where you can try your own moves at any point and have the engine grade them.

Live site: https://mi-chess-game-review.vercel.app

## How it works

1. For a link, the server fetches the game (`app/api/game`, `lib/chesscom.ts`, `lib/lichess.ts`). Pasted moves are read in the browser and never sent anywhere (`lib/game-input.ts`, `lib/pgn.ts`).
2. Stockfish 19, compiled to WebAssembly, evaluates every position in up to three Web Workers in your browser (`lib/engine.ts`).
3. Each move is graded by how much winning chance it gave away, using Chess.com's published cutoffs and a winning-chance curve that depends on the player's rating (`lib/win-chance.ts`), plus rules for brilliant, great, miss, tricky, book and forced moves. A big drop is a blunder only when it loses material, allows mate, or turns a win into a loss or draw (`lib/review.ts`, `lib/tactics.ts`).
4. Opening, Tactics, Strategy, Endgame and Time are graded with our own measures, because Chess.com hasn't published its own (`lib/skills.ts`). Time needs a PGN with clock times or a Chess.com link.
5. The clocks beside the players show the time each had left at the current move (`lib/clock.ts`). They need a Chess.com or Lichess link, or a PGN with clock times, and daily games don't have them.
6. The coach's notes are built from the engine's lines and the board (`lib/coach.ts`).
7. Each finished review is saved in your browser (IndexedDB, `lib/saved-reviews.ts`) and listed under My games, where it reopens without the link or another engine run. Saved reviews stay on that device and go away if you clear the site's data.
8. Moving a piece during a review starts a line of your own (`lib/tried-line.ts`). It is graded by the same rules and depth, stays in memory, and never changes the saved review.

When a Chess.com game has already been reviewed there, the report shows Chess.com's own published accuracy and says so (`lib/published-accuracy.ts`). Otherwise the accuracy is our estimate, and the game rating always is, because Chess.com keeps both formulas private. The accuracy curve was fitted to 25 games Chess.com had already scored; on games left out of the fit it was about 2 points off on average. The rating starts from the player's own rating and moves with how the accuracy compares to what is usual at that level; only a handful of Chess.com game ratings were available to set it, so it is rougher. Chess.com doesn't share games against the computer by link, so paste the PGN for those.

Quick, Balanced and Deep analysis trade speed for search depth. Only standard chess is supported, not variants or games from a custom starting position.

## Run it locally

You need Node.js 20.9 or newer and pnpm 12 or newer. npm and yarn installs are blocked on purpose.

```sh
pnpm install
pnpm dev
```

Then open http://localhost:3000.

No settings are required. To control the site address used in link previews, copy `.env.example` to `.env.local` and set `NEXT_PUBLIC_SITE_URL`.

## Checks

```sh
pnpm typecheck
pnpm test
pnpm build
```

GitHub Actions runs all three on every pull request and on every push to `main`. The build fails on type errors.

## Opening names

`lib/openings-data.json` is generated from the public-domain [lichess-org/chess-openings](https://github.com/lichess-org/chess-openings) list. To refresh it, download its five `.tsv` files and run `node scripts/build-openings.mjs <folder>`.

## Credits

Mi-Chess Review is an independent project, not affiliated with Chess.com. The bundled [Stockfish](https://stockfishchess.org) engine is licensed under the GPLv3; see `public/engine/COPYING.txt`.
