/** Only continuous failed probes count. Sleep/missing samples restart the window. */
export class InternetConnection {
  private failedSince: number | undefined
  private lastSample: number | undefined
  private notified = false
  sample(online: boolean, now: number): boolean {
    if (this.lastSample !== undefined && (now - this.lastSample > 60_000 || now < this.lastSample)) this.reset()
    this.lastSample = now
    if (online) { this.failedSince = undefined; this.notified = false; return false }
    this.failedSince ??= now
    if (!this.notified && now - this.failedSince >= 180_000) { this.notified = true; return true }
    return false
  }
  reset() { this.failedSince = undefined; this.lastSample = undefined; this.notified = false }
}
