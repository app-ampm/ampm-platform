/** One record a change touches, as a step of whoever looks after it; nobody does when `ownerId` is null. */
export interface TouchedWork {
  readonly ownerId: string | null;
  readonly title: string;
}
