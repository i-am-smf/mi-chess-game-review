import Image from 'next/image'

import { LinkForm } from '@/components/link-form'
import { RecentGames } from '@/components/saved-games'
import { SiteHeader } from '@/components/site-header'
import { AirplaneIcon } from '@/components/ui/airplane'

const STEPS = [
  {
    title: 'Paste a game',
    body: 'A Chess.com or Lichess link, a PGN, or just the moves typed out.',
  },
  {
    title: 'Stockfish takes the seat',
    body: 'Every position is searched on your device by Stockfish 19. Every move gets a grade, from brilliant to blunder.',
  },
  {
    title: 'Walk through it',
    body: 'The board, the coach’s notes, the graph and the move list all move together, one move at a time.',
  },
]

const FEATURES = [
  {
    title: 'Move-by-move verdicts',
    body: 'Brilliant, great, best, book, miss, blunder and more. Every move in the game gets a label.',
  },
  {
    title: 'Accuracy and rating',
    body: 'A score for each player, the rating the game looked like, and grades for your opening, tactics, strategy, endgame and time.',
  },
  {
    title: 'Evaluation graph',
    body: 'See where the game turned at a glance. Tap any point on the line to jump to that position.',
  },
  {
    title: 'Coach and retry',
    body: 'Each move comes with a short explanation. After a slip, play through the better line or try to find it yourself.',
  },
  {
    title: 'No server queue',
    body: 'The engine runs in a Web Worker in your browser. Pick Quick, Balanced or Deep analysis.',
  },
  {
    title: 'No account, no upload',
    body: 'Links fetch the public game. Pasted moves never leave your browser.',
  },
]

export default function Page() {
  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader />

      <main className="flex-1">
        <section className="border-b border-border/70">
          <div className="mx-auto grid w-full max-w-6xl gap-12 px-4 pt-12 pb-16 sm:px-6 lg:grid-cols-[1.05fr_0.95fr] lg:items-center lg:gap-14 lg:pt-20 lg:pb-24">
            <div>
              <p className="text-xs font-semibold tracking-[0.22em] text-brass uppercase">
                Stockfish game review
              </p>
              <h1 className="mt-4 font-display text-4xl leading-[1.05] font-semibold tracking-tight text-balance sm:text-5xl lg:text-[3.4rem]">
                Paste your game.
                <br />
                See where the game turned.
              </h1>
              <p className="mt-5 max-w-xl text-lg leading-relaxed text-pretty text-muted-foreground">
                Drop in a game link or the moves. Mi-Chess Review runs every one through
                Stockfish 19 and walks you through the brilliant moves, the blunders, and
                what you should have played.
              </p>
              <div className="mt-8 max-w-xl">
                <LinkForm autoFocus />
              </div>
            </div>

            <figure className="relative">
              <div className="overflow-hidden rounded-2xl border border-border bg-surface shadow-2xl shadow-black/40">
                <Image
                  src="/images/hero-board.png"
                  alt="A wooden tournament chessboard lit by a warm brass lamp, photographed from above in the middle of a game."
                  width={1024}
                  height={1024}
                  priority
                  className="aspect-[5/4] w-full object-cover"
                />
              </div>
              <figcaption className="mt-3 flex items-center justify-between gap-4 text-[11px] font-medium tracking-[0.18em] text-muted-foreground uppercase">
                <span>Fig. 01 — Every move, second-guessed</span>
                <span className="text-brass">Stockfish 19</span>
              </figcaption>
            </figure>
          </div>
        </section>

        <RecentGames />

        <section aria-labelledby="how-it-works" className="border-b border-border/70">
          <div className="mx-auto grid w-full max-w-6xl gap-10 px-4 py-16 sm:px-6 lg:grid-cols-[0.9fr_1.1fr] lg:gap-16 lg:py-24">
            <div>
              <p className="text-xs font-semibold tracking-[0.22em] text-brass uppercase">
                How it works
              </p>
              <h2
                id="how-it-works"
                className="mt-3 font-display text-3xl font-semibold tracking-tight text-balance sm:text-4xl"
              >
                From game to review in three steps.
              </h2>
              <p className="mt-4 max-w-md leading-relaxed text-muted-foreground">
                No account, no upload, no engine to install. The whole review happens
                after you press one button.
              </p>
            </div>

            <ol className="divide-y divide-border/70 border-y border-border/70">
              {STEPS.map((step, index) => (
                <li
                  key={step.title}
                  className="grid grid-cols-[2.75rem_1fr] gap-4 py-6 sm:grid-cols-[3.5rem_1fr]"
                >
                  <span className="font-display text-2xl font-medium text-brass/80 tabular-nums">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <div>
                    <h3 className="font-display text-lg font-semibold">{step.title}</h3>
                    <p className="mt-1.5 leading-relaxed text-muted-foreground">{step.body}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section aria-labelledby="what-you-get" className="border-b border-border/70 bg-surface/40">
          <div className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 lg:py-24">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold tracking-[0.22em] text-brass uppercase">
                In every review
              </p>
              <h2
                id="what-you-get"
                className="mt-3 font-display text-3xl font-semibold tracking-tight text-balance sm:text-4xl"
              >
                Six things Stockfish will tell you.
              </h2>
            </div>

            <ul className="mt-10 grid gap-x-10 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
              {FEATURES.map(({ title, body }) => (
                <li key={title} className="border-t border-border pt-5">
                  <AirplaneIcon className="size-5 text-brass" aria-hidden="true" />
                  <h3 className="mt-3 font-display text-base font-semibold">{title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{body}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section aria-labelledby="another-game" className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 lg:py-24">
          <div className="rounded-2xl border border-brass/25 bg-surface p-6 sm:p-10 lg:p-12">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold tracking-[0.22em] text-brass uppercase">
                Another game?
              </p>
              <h2
                id="another-game"
                className="mt-3 font-display text-3xl font-semibold tracking-tight text-balance sm:text-4xl"
              >
                Bring the one that got away.
              </h2>
              <p className="mt-3 leading-relaxed text-muted-foreground">
                Paste it in and find the exact move where it slipped.
              </p>
            </div>
            <div className="mt-7 max-w-xl">
              <LinkForm />
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-border/70">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-2 px-4 py-8 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p>Mi-Chess Review is an independent project, not affiliated with Chess.com.</p>
          <p>
            Engine:{' '}
            <a
              href="https://stockfishchess.org"
              target="_blank"
              rel="noreferrer"
              className="rounded-sm text-foreground/80 underline decoration-border underline-offset-4 transition-colors hover:decoration-brass focus-visible:ring-2 focus-visible:ring-brass/60 focus-visible:outline-none"
            >
              Stockfish 19
            </a>{' '}
            (GPLv3), compiled to WebAssembly.
          </p>
        </div>
      </footer>
    </div>
  )
}
