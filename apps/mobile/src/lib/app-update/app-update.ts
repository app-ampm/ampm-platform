import type { OnOutdated } from "@ampm/api-client";

import { errorReporter } from "../error-reporter";
import { getNewestApp } from "./get-newest";

/**
 * How this app stands to AMPM: as new as it has to be, too old, being updated, not updated for want of an answer, or only
 * to be had from the store.
 */
export type AppUpdateStep = "none" | "needed" | "getting" | "not_got" | "in_store";

/** What came of asking for the newest app: it is about to open, there is none for this build, or nobody answered. */
export type NewestApp = "coming" | "none" | "no_answer";

interface AppUpdateOptions {
  readonly report: (fault: Error) => void;
  readonly getNewest: () => Promise<NewestApp>;
}

/**
 * Whether AMPM is ahead of this app (D-462): the API said so, or answered with something nobody here can read, which is
 * then told to the error tracker.
 *
 *   <ApiProvider onOutdated={appUpdate.isNeeded}>
 *   appUpdate.start(); // "Update AMPM" was pressed
 */
export function createAppUpdate({ report, getNewest }: AppUpdateOptions) {
  let step: AppUpdateStep = "none";
  const listeners = new Set<() => void>();
  const turn = (next: AppUpdateStep): void => {
    step = next;
    listeners.forEach((listener) => listener());
  };
  const isNeeded: OnOutdated = (fault) => {
    if (fault) report(fault);
    if (step === "none") turn("needed");
  };
  return {
    isNeeded,
    start: (): void => {
      if (step === "getting") return;
      turn("getting");
      void getNewest().then((newest) => {
        if (newest === "none") turn("in_store");
        if (newest === "no_answer") turn("not_got");
      });
    },
    getStep: (): AppUpdateStep => step,
    subscribe: (listener: () => void): (() => void) => {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
  };
}

export const appUpdate = createAppUpdate({
  report: (fault) => errorReporter.report("app", fault),
  getNewest: getNewestApp,
});
