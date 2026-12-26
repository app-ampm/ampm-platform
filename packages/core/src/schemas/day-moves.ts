import { z } from "zod";

import { storableText } from "./common";

/*
 * The moves of the wedding day (phase 4 slice 5a, permission-matrix §7, D-419): a wedding ready and live, a function
 * live and over. Each has a way back, which says from where, so that a second press on a slow line never takes back two
 * steps, and why, which stays on the record.
 */

export const TAKE_BACK_REASON_MAX = 255;

const reason = storableText().min(1, "Say why").max(TAKE_BACK_REASON_MAX);

/** Take a wedding back one step: from ready to getting ready, or from live to ready. */
export const weddingBackRequest = z.object({ from: z.enum(["ready", "live"]), reason }).strict();
export type WeddingBackRequest = z.infer<typeof weddingBackRequest>;

/** Open a closed wedding again, for what came after all (D-427). */
export const weddingReopenRequest = z.object({ reason }).strict();
export type WeddingReopenRequest = z.infer<typeof weddingReopenRequest>;

/** Take a function back: from live to what its checks say, or from over to live. */
export const functionBackRequest = z
  .object({ from: z.enum(["live", "completed"]), reason })
  .strict();
export type FunctionBackRequest = z.infer<typeof functionBackRequest>;
