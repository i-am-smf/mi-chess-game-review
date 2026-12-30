# Mi-Chess Review

Paste a link to a public Chess.com game and get a Stockfish review of it: a grade for every move, an accuracy score for each player, an evaluation graph, and the move the engine would have played instead.

Live site: https://mi-chess-game-review.vercel.app

## How it works

1. The server fetches the game from Chess.com and decodes its moves (`app/api/game`, `lib/chesscom.ts`, `lib/tcn.ts`).
2. Stockfish 17.1, compiled to WebAssembly, evaluates every position in a Web Worker in your browser (`lib/engine.ts`).
3. Each move is graded by how much winning chance it gave away, from best to blunder (`lib/review.ts`).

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

## Credits

Mi-Chess Review is an independent project, not affiliated with Chess.com. The bundled [Stockfish](https://stockfishchess.org) engine is licensed under the GPLv3; see `public/engine/COPYING.txt`.
