interface Window { failures: number; until: number }

/** Per-process, bounded failure windows. Production supports a single app instance. */
export class LoginWindow {
  private readonly windows = new Map<string, Window>();
  private sweepAfter = 0;
  constructor(private readonly limit = 10, private readonly duration = 60_000) {}

  private key(client: string, now: number): string {
    if (now >= this.sweepAfter) {
      for (const [key, w] of this.windows) if (now >= w.until) this.windows.delete(key);
      this.sweepAfter = now + this.duration;
    }
    // A single reserved overflow bucket bounds memory even under many unique peers.
    return this.windows.has(client) || this.windows.size < 2048 ? client : "*";
  }

  retrySeconds(client: string, now = Date.now()): number {
    const w = this.windows.get(this.key(client, now));
    return w && w.failures >= this.limit && now < w.until ? Math.ceil((w.until - now) / 1000) : 0;
  }

  failure(client: string, now = Date.now()) {
    const key = this.key(client, now);
    const w = this.windows.get(key);
    if (!w || now >= w.until) this.windows.set(key, { failures: 1, until: now + this.duration });
    else w.failures++;
  }

  success(client: string) { this.windows.delete(client); }
}
