import { CODE_PACE_FILE_ENV, endCodePace } from "./support/code-pace";
import { writeFlags } from "./support/guests-api";
import { readPolicy, staffToken, writePolicy } from "./support/local-api";

/**
 * After the run: the form's policy as it was before, with the mode back at off, so no route of the form
 * answers on this machine until someone turns it on again; the switches as they were; and the run's pacing file removed.
 */
export default async function globalTeardown(): Promise<void> {
  endCodePace(process.env[CODE_PACE_FILE_ENV]);
  const token = staffToken();
  const kept = process.env["HOTEL_FORM_E2E_POLICY_BEFORE"];
  const before: Record<string, unknown> = kept ? JSON.parse(kept) : await readPolicy(token);
  await writePolicy(token, { ...before, mode: "off" });
  const flags = process.env["SITE_E2E_FLAGS_BEFORE"];
  if (flags) await writeFlags(token, JSON.parse(flags));
}
