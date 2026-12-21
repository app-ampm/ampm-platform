import type { Entitlements } from "@ampm/policy";

/** Entitlements are computed per request and cached for at most five minutes (permission-matrix §1). */
export class EntitlementCache {
  private readonly entries = new Map<string, { value: Entitlements; expiresAt: number }>();

  constructor(
    private readonly ttlMs = 5 * 60 * 1000,
    private readonly now: () => number = Date.now,
  ) {}

  get(userId: string): Entitlements | undefined {
    const entry = this.entries.get(userId);
    if (!entry) return undefined;
    if (entry.expiresAt <= this.now()) {
      this.entries.delete(userId);
      return undefined;
    }
    return entry.value;
  }

  /** `until` is when the value stops being true, a plan's end: it is not kept past it (D-275). */
  set(userId: string, value: Entitlements, until: Date | null = null): void {
    const kept = this.now() + this.ttlMs;
    const expiresAt = until === null ? kept : Math.min(kept, until.getTime());
    this.entries.set(userId, { value, expiresAt });
  }

  invalidate(userId: string): void {
    this.entries.delete(userId);
  }
}
