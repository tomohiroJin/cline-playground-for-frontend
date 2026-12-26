interface Entry {
  fn: () => void;
  /** 発火までの残り(ms)。動いている間は、最後に動かし始めた時点の値 */
  remaining: number;
  startedAt: number;
  handle?: ReturnType<typeof setTimeout>;
}

/** まとめて止めて、残り時間から再開できる setTimeout の束 */
export class PausableTimers {
  private readonly entries = new Set<Entry>();
  private paused = false;

  add(fn: () => void, ms: number): void {
    const entry: Entry = { fn, remaining: ms, startedAt: 0 };
    this.entries.add(entry);
    if (!this.paused) this.start(entry);
  }

  pause(): void {
    if (this.paused) return;
    this.paused = true;
    const now = performance.now();
    this.entries.forEach((entry) => {
      clearTimeout(entry.handle);
      entry.remaining = Math.max(0, entry.remaining - (now - entry.startedAt));
    });
  }

  resume(): void {
    if (!this.paused) return;
    this.paused = false;
    this.entries.forEach((entry) => this.start(entry));
  }

  /** すべて取り消し、動いている状態へ戻す */
  clear(): void {
    this.entries.forEach((entry) => clearTimeout(entry.handle));
    this.entries.clear();
    this.paused = false;
  }

  private start(entry: Entry): void {
    entry.startedAt = performance.now();
    entry.handle = setTimeout(() => {
      this.entries.delete(entry);
      entry.fn();
    }, entry.remaining);
  }
}
