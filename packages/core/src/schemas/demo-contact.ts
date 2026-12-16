import { z } from "zod";

import { isoDateTime } from "./common.js";

/*
 * Contracts for "Talk to AMPM" in the demo (DM-01, Flow 1, D-206). A demo prospect asks for the optional
 * 15 to 20 minute call, or asks a question; it lands on their Sales lead as an activity and the lead's
 * owner is told. Written by the demo principal only.
 */

/** `call`: the prospect asks AMPM to call them (Flow 1's optional call). `question`: a written question. */
export const demoContactKind = z.enum(["call", "question"]);
export type DemoContactKind = z.infer<typeof demoContactKind>;

/** What the prospect sends. A question needs its text; a call may carry a note and a time that suits. */
export const demoContactRequest = z
  .object({
    kind: demoContactKind,
    message: z.string().trim().max(2000).optional(),
    preferredTime: z.string().trim().max(120).optional(),
  })
  .strict()
  .refine((value) => value.kind !== "question" || (value.message ?? "") !== "", {
    message: "Write your question",
    path: ["message"],
  });
export type DemoContactRequest = z.infer<typeof demoContactRequest>;

/** When AMPM received it. */
export const demoContactResponse = z.object({ sentAt: isoDateTime });
export type DemoContactResponse = z.infer<typeof demoContactResponse>;
