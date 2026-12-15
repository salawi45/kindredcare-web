let lastId = 0

/**
 * One signed-in period of one person. Everything sent or loaded during it is tied to this
 * object, so ending it cuts off whatever is still on its way.
 */
export class SessionScope {
  readonly id = ++lastId
  private readonly controller = new AbortController()
  private answeredAt: number

  /** @param startedAt when the call that opened or confirmed the session was sent */
  constructor(startedAt: number) {
    this.answeredAt = startedAt
  }

  get signal(): AbortSignal {
    return this.controller.signal
  }

  get ended(): boolean {
    return this.controller.signal.aborted
  }

  /** When the API last restarted its idle limit, counted from our side (D-043). */
  get lastAnsweredAt(): number {
    return this.answeredAt
  }

  recordAnswer(startedAt: number): void {
    this.answeredAt = Math.max(this.answeredAt, startedAt)
  }

  end(): void {
    this.controller.abort()
  }
}
