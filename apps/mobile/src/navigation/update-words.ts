import type { AppUpdateStep } from "@/lib/app-update/app-update";

export interface UpdateWords {
  readonly title: string;
  /** What to press; null while there is nothing to press here. */
  readonly press: string | null;
}

const STORES: Readonly<Record<string, string>> = {
  ios: "the App Store",
  android: "the Play Store",
};

/**
 * What the strip over every page says while AMPM is ahead of this app (D-462), or null while it isn't.
 *
 * @example
 * updateWords("in_store", "ios")?.title; // "Update AMPM in the App Store to go on."
 */
export function updateWords(step: AppUpdateStep, platform: string): UpdateWords | null {
  const store = STORES[platform];
  if (step === "none") return null;
  if (step === "getting") return { title: "Getting the newest AMPM…", press: null };
  if (step === "in_store" && store) {
    return { title: `Update AMPM in ${store} to go on.`, press: null };
  }
  if (step === "not_got") return { title: "We couldn’t get the newest AMPM.", press: "Try again" };
  return { title: "There’s a newer AMPM.", press: store ? "Update AMPM" : "Reload the page" };
}
