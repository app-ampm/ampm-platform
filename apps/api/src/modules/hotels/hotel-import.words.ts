import type { z } from "zod";

/** How the validator's own messages begin; a message the contract words itself never does. */
const VALIDATOR_WORDS = /^(?:Invalid|Too small|Too big|Unrecognized)\b/;

/** What to write in a cell of the wrong kind. */
const EXPECTED: Readonly<Record<string, string>> = {
  number: "Write a number, such as 120",
  int: "Write a whole number, such as 120",
  boolean: "Write yes or no",
};

function limitMessage(issue: z.core.$ZodIssueTooBig | z.core.$ZodIssueTooSmall): string {
  if (issue.code === "too_small") {
    return issue.origin === "string" ? "Fill this in" : `Use ${String(issue.minimum)} or more`;
  }
  const most = String(issue.maximum);
  if (issue.origin === "string") return `Keep this to ${most} characters`;
  return issue.origin === "array" ? `List ${most} at most` : `Use ${most} or less`;
}

/**
 * Why a cell of an uploaded file is refused, in words a person fixing a spreadsheet can act on. A message
 * the contract wrote for itself is kept; the validator's own ("Invalid input: expected number") is not.
 *
 * @example
 * importCellMessage(issue); // "Write a number, such as 120"
 */
export function importCellMessage(issue: z.core.$ZodIssue): string {
  if (!VALIDATOR_WORDS.test(issue.message)) return issue.message;
  switch (issue.code) {
    case "too_big":
    case "too_small":
      return limitMessage(issue);
    case "invalid_value":
      return `Use one of: ${issue.values.map(String).join(", ")}`;
    case "invalid_type":
      return EXPECTED[issue.expected] ?? "Fill this in";
    case "invalid_format":
      if (issue.format === "url") return "Write the full web address, starting with https://";
      if (issue.format === "date") return "Write the date as 2027-02-14";
      return "Check this cell";
    default:
      return "Check this cell";
  }
}
