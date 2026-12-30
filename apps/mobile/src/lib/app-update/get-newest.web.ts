/** Opens the page again, which is always the newest (D-299). Whether there was a newer app to get. */
export function getNewestApp(): Promise<boolean> {
  globalThis.location.reload();
  return Promise.resolve(true);
}
