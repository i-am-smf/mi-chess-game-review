import Image from 'next/image'
import { Cpu, Gauge, Lightbulb, Search, ShieldCheck, TrendingUp } from 'lucide-react'

import { LinkForm } from '@/components/link-form'
import { SiteHeader } from '@/components/site-header'

const STEPS = [
  {
    title: 'Paste a game link',
    body: 'Any public Chess.com live or daily game — your own from game history, or a friend’s.',
  },
  {
    title: 'Stockfish takes the seat',
    body: 'Every position is searched on your device by Stockfish 17.1. Blunders, mistakes and best moves are sorted as it goes.',
  },
  {
    title: 'Read the postmortem',
    body: 'Walk the board with the move list, the evaluation graph and the move the engine would have played instead.',
  },
]

const FEATURES = [
  {
    icon: Search,
    title: 'Move-by-move verdicts',
    body: 'Best, excellent, good, inaccuracy, mistake, blunder — every move in the game gets a label.',
  },
  {
    icon: Gauge,
    title: 'Accuracy scores',
    body: 'One number per player, built from how much winning chance each move gave away.',
  },
  {
    icon: TrendingUp,
    title: 'Evaluation graph',
    body: 'See where the game turned at a glance. Click any point on the line to jump to that position.',
  },
  {
    icon: Lightbulb,
    title: 'Best-move hints',
    body: 'After a slip, the board shows what Stockfish preferred — as an arrow and in notation.',
  },
  {
    icon: Cpu,
    title: 'No server queue',
    body: 'The engine runs in a Web Worker in your browser. Pick Quick, Balanced or Deep analysis.',
  },
  {
    icon: ShieldCheck,
    title: 'No account, no upload',
    body: 'We only fetch the public game you paste. Nothing to sign up for, nothing to store.',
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
                Paste the link.
                <br />
                See where the game turned.
              </h1>
              <p className="mt-5 max-w-xl text-lg leading-relaxed text-pretty text-muted-foreground">
                Postmortem pulls any public Chess.com game and runs every move through
                Stockfish 17.1 — accuracy scores, a blunder map, and the move you should
                have played.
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
                <span className="text-brass">Stockfish 17.1</span>
              </figcaption>
            </figure>
          </div>
        </section>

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
                From link to ledger in three passes.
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
              {FEATURES.map(({ icon: Icon, title, body }) => (
                <li key={title} className="border-t border-border pt-5">
                  <Icon className="size-5 text-brass" aria-hidden="true" />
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
                Paste the link and find the exact move where it slipped.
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
          <p>Postmortem is an independent project, not affiliated with Chess.com.</p>
          <p>
            Engine:{' '}
            <a
              href="https://stockfishchess.org"
              target="_blank"
              rel="noreferrer"
              className="rounded-sm text-foreground/80 underline decoration-border underline-offset-4 transition-colors hover:decoration-brass focus-visible:ring-2 focus-visible:ring-brass/60 focus-visible:outline-none"
            >
              Stockfish 17.1
            </a>{' '}
            (GPLv3), compiled to WebAssembly.
          </p>
        </div>
      </footer>
    </div>
  )
}
