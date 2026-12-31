/** A key, and the number it is known by. The first is 1; each one that takes over gets the next. */
export interface NumberedKey {
  readonly number: number;
  readonly key: Buffer;
}

/**
 * The key in use and the ones that were in use before it (D-480). What is new is signed or sealed with the key in use
 * alone; what an earlier key signed or sealed still holds for as long as that key is at hand.
 *
 * @example
 * const ring = new KeyRing({ number: 2, key: now }, [{ number: 1, key: before }]);
 * createHmac("sha256", ring.current); // to sign
 * ring.all.some(({ key }) => isSignedWith(key)); // to check
 */
export class KeyRing {
  /** Every key at hand, the one in use first. */
  readonly all: readonly NumberedKey[];

  constructor(
    private readonly inUse: NumberedKey,
    before: readonly NumberedKey[] = [],
  ) {
    this.all = [inUse, ...before];
    if (new Set(this.all.map(({ number }) => number)).size < this.all.length) {
      throw new Error("two keys of a ring share a number");
    }
  }

  /** A ring of one key, which is number 1. */
  static of(key: Buffer): KeyRing {
    return new KeyRing({ number: 1, key });
  }

  /** The number of the key in use. */
  get number(): number {
    return this.inUse.number;
  }

  /** The key in use. */
  get current(): Buffer {
    return this.inUse.key;
  }

  /** The key of this number; null when it is not at hand, or no longer. */
  keyOf(number: number): Buffer | null {
    return this.all.find((one) => one.number === number)?.key ?? null;
  }
}
