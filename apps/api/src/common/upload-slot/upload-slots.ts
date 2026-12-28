/** How many uploads one principal may have in flight on one API process (D-187). */
export const UPLOAD_SLOTS_PER_PRINCIPAL = 2;

/** How many uploads one API process reads at once, whoever sends them (D-187). */
export const UPLOAD_SLOTS_PER_PROCESS = 4;

/** How many of those may come from people who are not signed in: a hotel's form, a guest's page. */
export const UPLOAD_SLOTS_FOR_VISITORS = 3;

/** How many bodies are read at once: for one owner, and in one API process. */
export interface SlotLimits {
  readonly perOwner: number;
  readonly perProcess: number;
  /** The most that visitors hold together, so that one place stays with whoever is signed in; all when left out. */
  readonly forVisitors?: number;
}

/** Whom a slot is taken for: somebody signed in, or a visitor with a link. */
export type SlotTaker = "signed_in" | "visitor";

const UPLOAD_LIMITS: SlotLimits = {
  perOwner: UPLOAD_SLOTS_PER_PRINCIPAL,
  perProcess: UPLOAD_SLOTS_PER_PROCESS,
  forVisitors: UPLOAD_SLOTS_FOR_VISITORS,
};

/** For the webhooks that read a big body (D-439): at 3 MB each, all of them together hold less than one upload may. */
export const WEBHOOK_LIMITS: SlotLimits = { perOwner: 4, perProcess: 8 };

/** Gives one slot back; calling it again does nothing. */
export type ReleaseSlot = () => void;

/**
 * The uploads this API process is reading (D-187 §1), held in memory: at most two per owner (a signed-in
 * principal, or a client network) and four in all, so concurrent uploads cannot pile up request bodies
 * in memory. Visitors hold three of the four at most, so slow uploads from outside never stop the team's. UploadSlotInterceptor takes a slot after the guards, before any byte of the body is read,
 * and gives it back once the handler's work ends. One instance per application (PlatformModule).
 *
 * @example
 * const release = slots.tryTake("user:0192f1a0-…");
 * if (!release) throw errors.unavailable("The server is busy with other uploads. Try again in 5 seconds.");
 * return next.handle().pipe(finalize(release));
 */
export class UploadSlots {
  private readonly held = new Map<string, number>();
  private total = 0;
  private visitors = 0;

  constructor(private readonly limits: SlotLimits = UPLOAD_LIMITS) {}

  /** Takes a slot for this owner; null when the owner or the process has none free. */
  tryTake(owner: string, taker: SlotTaker = "signed_in"): ReleaseSlot | null {
    return this.tryTakeAll([owner], taker);
  }

  /**
   * Takes one upload's slot counted against every one of these owners at once (the hotel form counts an
   * upload against its session and its request, D-197 §2): all or none, and one of the process's.
   */
  tryTakeAll(owners: readonly string[], taker: SlotTaker = "signed_in"): ReleaseSlot | null {
    const distinct = [...new Set(owners)];
    const isVisitor = taker === "visitor";
    const { perProcess, forVisitors = perProcess } = this.limits;
    if (this.total >= perProcess || (isVisitor && this.visitors >= forVisitors)) return null;
    if (distinct.some((owner) => (this.held.get(owner) ?? 0) >= this.limits.perOwner)) {
      return null;
    }
    for (const owner of distinct) this.held.set(owner, (this.held.get(owner) ?? 0) + 1);
    this.total += 1;
    if (isVisitor) this.visitors += 1;
    let released = false;
    return () => {
      if (released) return;
      released = true;
      for (const owner of distinct) this.giveBack(owner);
      this.total -= 1;
      if (isVisitor) this.visitors -= 1;
    };
  }

  /** The slots held now: by one owner, or by the whole process. */
  inUse(owner?: string): number {
    return owner === undefined ? this.total : (this.held.get(owner) ?? 0);
  }

  private giveBack(owner: string): void {
    const owned = (this.held.get(owner) ?? 1) - 1;
    if (owned > 0) this.held.set(owner, owned);
    else this.held.delete(owner);
  }
}

/** The same for webhooks, apart from the uploads, so that neither ever waits for the other (D-439). */
export class WebhookSlots extends UploadSlots {
  constructor() {
    super(WEBHOOK_LIMITS);
  }
}
