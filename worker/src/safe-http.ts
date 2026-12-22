export interface SafeHttpOptions {
  maxRequests?: number;
  minIntervalMs?: number;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
}

export class SafeHttpClient {
  private readonly maxRequests: number;
  private readonly minIntervalMs: number;
  private readonly timeoutMs: number;
  private readonly fetchImpl: typeof fetch;
  private requestCount = 0;
  private lastRequestAt = 0;
  private consecutiveErrors = 0;
  private aborted = false;

  constructor(options: SafeHttpOptions = {}) {
    this.maxRequests = options.maxRequests ?? 60;
    this.minIntervalMs = options.minIntervalMs ?? 1000;
    this.timeoutMs = options.timeoutMs ?? 8000;
    this.fetchImpl = options.fetchImpl ?? fetch;
  }

  get requestsUsed(): number {
    return this.requestCount;
  }

  get isAborted(): boolean {
    return this.aborted;
  }

  async get(url: string): Promise<Response | null> {
    if (this.aborted || this.requestCount >= this.maxRequests) {
      return null;
    }

    const now = Date.now();
    const elapsed = now - this.lastRequestAt;
    if (this.lastRequestAt > 0 && elapsed < this.minIntervalMs) {
      await new Promise((r) => setTimeout(r, this.minIntervalMs - elapsed));
    }

    this.requestCount += 1;
    this.lastRequestAt = Date.now();

    try {
      const res = await this.fetchImpl(url, {
        method: "GET",
        redirect: "manual",
        signal: AbortSignal.timeout(this.timeoutMs),
        headers: {
          "User-Agent": "ShieldScan/1.0 (+https://shieldscan.app/bot)",
        },
      });

      if (res.status === 429 || res.status >= 500) {
        this.consecutiveErrors += 1;
        if (this.consecutiveErrors >= 3) {
          this.aborted = true;
        }
      } else {
        this.consecutiveErrors = 0;
      }

      return res;
    } catch {
      this.consecutiveErrors += 1;
      if (this.consecutiveErrors >= 3) {
        this.aborted = true;
      }
      return null;
    }
  }
}
