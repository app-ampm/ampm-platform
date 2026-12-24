/*
 * Where what is read about approvals is kept (D-317), for the hooks that read them and for those that move
 * a hotel proposal, which moves its approval too.
 */

/** Everything the team reads about approvals hangs under this. */
export const APPROVALS_QUERY_KEY = ["approvals-admin", "approvals"] as const;

/** What a family reads of its own; not under the team's key: the two are never the same person's. */
export const CLIENT_APPROVALS_QUERY_KEY = ["approvals"] as const;
