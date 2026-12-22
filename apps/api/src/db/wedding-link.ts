/**
 * Which of an account's records a new wedding takes with it (GP-27, D-304), as each module that owns such
 * records is told it: every one that belongs to no wedding yet, or only those in `ids`.
 */
export interface WeddingLink {
  readonly accountId: string;
  readonly projectId: string;
  readonly ids?: readonly string[] | undefined;
  readonly actorId: string;
}
