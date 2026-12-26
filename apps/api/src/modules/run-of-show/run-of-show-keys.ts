/** The cues of a function's run of show (permission-matrix §5.6, TW-73). */
export const CUES = "functions.run_show_items";

/** Their machine in the policy (§7) and their name in the audit log, and the versions the crew was sent. */
export const CUE = "run_show_item";
export const SHEET = "run_of_show_version";

/**
 * What a Vendor Coordinator's right covers: the cues that stand for a vendor. A route that asks with it opens to them as
 * well, and the service holds them to those cues.
 */
export const VENDOR_CUES = ["vendor_cues"] as const;
