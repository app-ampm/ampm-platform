import type { Audience } from "@/navigation/routes";

/**
 * Fetches a side's screens while its people are still signing in, so their first page opens without a wait. Nothing
 * to do in the phone apps, which have every screen on the device (`use-area-ahead.web.ts`).
 *
 *   useAreaAhead(audience === "team" ? "staff" : "client");
 */
export function useAreaAhead(_audience: Audience): void {}
