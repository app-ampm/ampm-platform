/** One part of a route's name with what it stands for: "[projectId]" with that project's id. */
function filled(part: string, params: Readonly<Record<string, unknown>>): string {
  const name = /^\[(\w+)\]$/.exec(part)?.[1];
  const value = name === undefined ? undefined : params[name];
  return typeof value === "string" ? value : part;
}

/**
 * The path of a page of the phone's stack, by its route's name and what it was opened with.
 *
 * @example
 * routePath("leads/accounts/index"); // "/leads/accounts"
 * routePath("weddings/[projectId]/designs/index", { projectId: "018f" }); // "/weddings/018f/designs"
 */
export function routePath(name: string, params: object = {}): string {
  const values: Readonly<Record<string, unknown>> = { ...params };
  const parts = name.replace(/(^|\/)index$/, "").split("/");
  return `/${parts.map((part) => filled(part, values)).join("/")}`;
}
