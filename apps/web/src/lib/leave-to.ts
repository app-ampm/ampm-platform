/**
 * Leaves the page for another address: a link the API made, or the portal. In a module of its own because a test's
 * browser cannot leave its page.
 *
 *   leaveTo(demoEntryUrl(entry));
 */
export function leaveTo(url: string): void {
  window.location.assign(url);
}
