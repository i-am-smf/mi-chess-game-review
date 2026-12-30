/** Lets a long-running loop wait between steps while the user has it paused. */
export class PauseGate {
  private waiting: Promise<void> | null = null
  private release: (() => void) | null = null

  pause() {
    if (this.waiting) return
    this.waiting = new Promise<void>((resolve) => {
      this.release = resolve
    })
  }

  resume() {
    this.release?.()
    this.release = null
    this.waiting = null
  }

  /** Resolves once the gate is open; a pause that lands before the caller wakes up still holds. */
  async wait() {
    while (this.waiting) await this.waiting
  }
}
