import { z } from "zod";

/** `skipped`: this server has no such part, or nobody can say while another one is away. */
const part = z.enum(["ok", "down", "skipped"]);

/** `GET /health`: whether the server has all it runs on, for the deploy gate and the uptime check (D-454). */
export const healthResponse = z.object({
  status: z.enum(["ok", "degraded"]),
  version: z.string(),
  uptimeSeconds: z.number().int().nonnegative(),
  checks: z.object({
    database: part,
    redis: part,
    /** Photos, documents and, where they are kept, identity documents. */
    files: part,
    /** The program that sends messages and runs what goes by the clock. */
    worker: part,
  }),
});
export type HealthResponse = z.infer<typeof healthResponse>;
