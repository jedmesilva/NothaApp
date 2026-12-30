/**
 * Mutex assíncrono por chave com ordenação determinística para evitar deadlocks.
 * Garante serialização atômica em ambiente sem banco (memory store) e em testes
 * concorrentes (double-spend, overfunding, corrida no teto SEP R$ 15.000,00).
 */
export class KeyedMutex {
  private readonly chains = new Map<string, Promise<void>>();

  async acquire(key: string): Promise<() => void> {
    const prev = this.chains.get(key) ?? Promise.resolve();
    let releaseFn!: () => void;
    const next = new Promise<void>((resolve) => {
      releaseFn = resolve;
    });
    const chained = prev.then(() => next);
    this.chains.set(key, chained);

    await prev;

    return () => {
      releaseFn();
      if (this.chains.get(key) === chained) {
        this.chains.delete(key);
      }
    };
  }

  async withLocks<T>(keys: string[], fn: () => Promise<T>): Promise<T> {
    const uniqueSorted = [...new Set(keys)].sort();
    const releases: Array<() => void> = [];
    try {
      for (const key of uniqueSorted) {
        releases.push(await this.acquire(key));
      }
      return await fn();
    } finally {
      for (let i = releases.length - 1; i >= 0; i--) {
        releases[i]();
      }
    }
  }
}

export const memoryAuctionMutex = new KeyedMutex();
