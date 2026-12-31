import type { NewestApp } from "./app-update";

/** Opens the page again, which is always the newest (D-299). */
export function getNewestApp(): Promise<NewestApp> {
  globalThis.location.reload();
  return Promise.resolve("coming");
}
