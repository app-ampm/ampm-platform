/** What was read, and when it stops being true by itself: a plan's end (D-275). */
export interface Found<T> {
  readonly value: T;
  readonly until?: Date | null;
}

/**
 * Values of one kind that this process keeps in memory, five minutes at most (permission-matrix §1). Every process that
 * keeps them hears when one changed (`SharedCaches`), so the five minutes are only the safety net.
 *
 * @example
 * const entitlements = await this.kept.through(userId, async () => ({ value: await this.load(userId) }));
 * this.kept.forget(userId); // after the commit that changed them: here, and in every other process
 */
export class SharedCache<T> {
  private readonly entries = new Map<string, { value: T; expiresAt: number }>();
  /** Goes up with everything that is dropped: what was read before that may be out of date already. */
  private dropped = 0;

  constructor(
    private readonly tellOthers: (key: string) => void,
    /** False while this process can't hear the others: then it keeps nothing. */
    private readonly mayKeep: () => boolean = () => true,
    private readonly ttlMs = 5 * 60 * 1000,
    private readonly now: () => number = Date.now,
  ) {}

  /** The kept value, else what `read` finds, which is then kept. */
  async through(key: string, read: () => Promise<Found<T>>): Promise<T> {
    const entry = this.entries.get(key);
    if (entry && entry.expiresAt > this.now()) return entry.value;
    this.entries.delete(key);
    return this.fresh(key, read);
  }

  /** What `read` finds now, whatever is kept; it is kept from then on. */
  async fresh(key: string, read: () => Promise<Found<T>>): Promise<T> {
    const asOf = this.dropped;
    const { value, until } = await read();
    // Something changed while this was being read, and it may be what was read: it is good for this one answer alone.
    if (asOf === this.dropped && this.mayKeep()) {
      const kept = this.now() + this.ttlMs;
      this.entries.set(key, { value, expiresAt: Math.min(kept, until?.getTime() ?? kept) });
    }
    return value;
  }

  /** After a change is committed: dropped here at once, and in every other process as soon as it hears. */
  forget(key: string): void {
    this.drop(key);
    this.tellOthers(key);
  }

  /** Another process changed this one, or (without a key) it isn't known what changed. */
  drop(key?: string): void {
    this.dropped += 1;
    if (key === undefined) this.entries.clear();
    else this.entries.delete(key);
  }
}
