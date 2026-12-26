/** The checks before a function goes live (permission-matrix §5.6). */
export const CHECKS = "functions.readiness_checklist_items";

/** Letting a function go live without one of them: the Super Admin's alone (Q10). */
export const EXCEPTIONS = "functions.readiness_exceptions";

/** A check's machine in the policy (§7), and its name in the audit log. */
export const CHECK = "readiness_check";
export const EXCEPTION = "check_exception";

/** AMPM's own list, copied to a function when it is given its checks. */
export const FUNCTION_TEMPLATE = "function_readiness";
