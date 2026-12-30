// Drives the Stockfish 17.1 WebAssembly build (single-threaded, no
// SharedArrayBuffer needed) that lives in /public/engine as a Web Worker.

export const ENGINE_URL = '/engine/stockfish-17.1-lite-single-03e3232.js'

export type EngineScore = {
  /** Centipawns, from the side to move's point of view. */
  cp: number | null
  /** Moves until mate, from the side to move's point of view (negative = being mated). */
  mate: number | null
}

export type EngineLine = EngineScore & {
  /** The line's moves in UCI notation, starting with the candidate move. */
  pv: string[]
}

export type EngineResult = EngineScore & {
  bestMove: string | null
  depth: number
  /** The top candidate moves, best first. */
  lines?: EngineLine[]
}

// The runner-up move shows whether the best one was the only good move.
const CANDIDATE_MOVES = 2

export class StockfishEngine {
  private worker: Worker
  private buffer = ''
  private disposed = false
  private chain: Promise<void> = Promise.resolve()
  private pending: { resolve: (result: EngineResult) => void; reject: (error: Error) => void } | null = null
  private currentScore: EngineScore = { cp: null, mate: null }
  private currentLines: EngineLine[] = []
  private currentDepth = 0
  private readyResolve: (() => void) | null = null
  private readyReject: ((error: Error) => void) | null = null
  private readyPromise: Promise<void>

  constructor(url: string = ENGINE_URL) {
    this.worker = new Worker(url)
    this.readyPromise = new Promise<void>((resolve, reject) => {
      this.readyResolve = resolve
      this.readyReject = reject
    })
    // The "ready" rejection is observed by evaluate(); avoid unhandled rejection noise.
    this.readyPromise.catch(() => {})
    this.worker.onmessage = (event: MessageEvent) => this.handleMessage(event)
    this.worker.onerror = () => this.fail(new Error('The Stockfish worker failed to start.'))
    this.worker.postMessage('uci')
  }

  private fail(error: Error) {
    this.readyReject?.(error)
    this.readyResolve = null
    this.readyReject = null
    const pending = this.pending
    this.pending = null
    pending?.reject(error)
  }

  private handleMessage(event: MessageEvent) {
    if (typeof event.data !== 'string') return
    this.buffer += `${event.data}\n`
    const lines = this.buffer.split('\n')
    this.buffer = lines.pop() ?? ''
    for (const raw of lines) {
      const line = raw.trim()
      if (line) this.handleLine(line)
    }
  }

  private handleLine(line: string) {
    if (line === 'uciok') {
      this.worker.postMessage(`setoption name MultiPV value ${CANDIDATE_MOVES}`)
      this.readyResolve?.()
      this.readyResolve = null
      this.readyReject = null
      return
    }
    if (!this.pending) return

    if (line.startsWith('info ') && line.includes(' score ')) {
      const rank = Number(/\bmultipv (\d+)\b/.exec(line)?.[1] ?? 1)
      const depthMatch = /\bdepth (\d+)\b/.exec(line)
      if (depthMatch && rank === 1) this.currentDepth = Number(depthMatch[1])
      // Bound scores are partial results and shouldn't overwrite an exact score.
      if (!/\b(lowerbound|upperbound)\b/.test(line)) {
        const cpMatch = /\bscore cp (-?\d+)\b/.exec(line)
        const mateMatch = /\bscore mate (-?\d+)\b/.exec(line)
        const score: EngineScore | null = cpMatch
          ? { cp: Number(cpMatch[1]), mate: null }
          : mateMatch
            ? { cp: null, mate: Number(mateMatch[1]) }
            : null
        if (score) {
          if (rank === 1) this.currentScore = score
          const pv = / pv (.+)$/.exec(line)?.[1].trim().split(/\s+/) ?? []
          this.currentLines[rank - 1] = { ...score, pv }
        }
      }
      return
    }

    if (line.startsWith('bestmove')) {
      const best = line.split(/\s+/)[1]
      const result: EngineResult = {
        ...this.currentScore,
        bestMove: best && best !== '(none)' ? best : null,
        depth: this.currentDepth,
        lines: this.currentLines.filter(Boolean),
      }
      const pending = this.pending
      this.pending = null
      pending?.resolve(result)
    }
  }

  private async search(fen: string, depth: number, movetime: number): Promise<EngineResult> {
    await this.readyPromise
    if (this.disposed) throw new Error('The engine was stopped.')
    return new Promise<EngineResult>((resolve, reject) => {
      this.currentScore = { cp: null, mate: null }
      this.currentLines = []
      this.currentDepth = 0
      this.pending = { resolve, reject }
      this.worker.postMessage(`position fen ${fen}`)
      this.worker.postMessage(`go depth ${depth} movetime ${movetime}`)
    })
  }

  /** Evaluates one position. Calls are queued so a worker only searches one at a time. */
  evaluate(fen: string, options: { depth: number; movetime: number }): Promise<EngineResult> {
    const run = this.chain.then(
      () => this.search(fen, options.depth, options.movetime),
      () => this.search(fen, options.depth, options.movetime),
    )
    this.chain = run.then(
      () => undefined,
      () => undefined,
    )
    return run
  }

  dispose() {
    if (this.disposed) return
    this.disposed = true
    const pending = this.pending
    this.pending = null
    pending?.reject(new Error('The engine was stopped.'))
    this.worker.onmessage = null
    this.worker.onerror = null
    this.worker.terminate()
  }
}

/** Starts a few engines side by side, leaving the device room to stay responsive. */
export function startEngines(): StockfishEngine[] {
  const cores = navigator.hardwareConcurrency || 2
  const count = Math.min(3, Math.max(1, Math.floor(cores / 2)))
  return Array.from({ length: count }, () => new StockfishEngine())
}
