import { z } from "zod";

/**
 * `POST /me/welcome`: a new colleague has read their welcome and doesn't need it again.
 *
 * @example
 * const { isPutAway } = await api.request("/me/welcome", { method: "POST", schema: welcomePutAway });
 */
export const welcomePutAway = z.object({ isPutAway: z.literal(true) });
export type WelcomePutAway = z.infer<typeof welcomePutAway>;
