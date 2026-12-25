/**
 * What is wrong with each field, from the checks the API makes too: the first fault of each.
 *
 * @example
 * faultsOf(checked.error.issues)["phone"]; // "Enter a full phone number, such as +91 98765 43210."
 */
export function faultsOf(
  issues: readonly { readonly path: readonly PropertyKey[]; readonly message: string }[],
): Readonly<Record<string, string | undefined>> {
  const faults: Record<string, string> = {};
  for (const { path, message } of issues) {
    const field = String(path[0] ?? "");
    faults[field] ??= message;
  }
  return faults;
}
