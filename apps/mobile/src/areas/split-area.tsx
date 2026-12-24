import { createElement, useEffect, useSyncExternalStore, type FunctionComponent } from "react";

import { ErrorState, Screen } from "@ampm/ui";

import { StartLoading } from "@/components/start-loading";

/** The screens of an area by name, each with its own props. */
type AreaScreens<Props> = {
  readonly [Name in keyof Props]: FunctionComponent<Props[Name] & object>;
};

export interface Area<Props> {
  /** Fetches the area ahead of its first page. It never throws: the page itself says when it can't be had. */
  readonly preload: () => void;
  /** One of its screens, drawn at once when the area is here and after a loading state when it is not. */
  readonly screen: <Name extends keyof Props>(
    name: Name,
  ) => FunctionComponent<Props[Name] & object>;
}

type AreaState<Props> = AreaScreens<Props> | "waiting" | "failed";

/** The area's file is asked for again with the page around it: after a release its old name is gone. */
const openAgain = (): void => window.location.reload();

function AreaFailed() {
  return (
    <Screen testID="area-failed">
      <ErrorState
        title="This page didn’t load"
        description="Check your connection, then open it again."
        retryLabel="Open it again"
        onRetry={openAgain}
      />
    </Screen>
  );
}

/**
 * A part of the app that a browser fetches by itself, the first time one of its pages is opened (D-349), so nobody
 * waits for screens that are not theirs. Not `React.lazy`, which suspends for a moment even when the code is here
 * and blanked every first page (D-129): once the area has come, its screens draw in the same pass.
 *
 *   const area = splitArea(() => import("./team-screens"));
 *   const LeadsListScreen = area.screen("LeadsListScreen");
 */
export function splitArea<Props>(load: () => Promise<AreaScreens<Props>>): Area<Props> {
  let state: AreaState<Props> = "waiting";
  let isAsked = false;
  const listeners = new Set<() => void>();
  const settle = (next: AreaState<Props>): void => {
    state = next;
    for (const listener of listeners) listener();
  };
  const subscribe = (listener: () => void): (() => void) => {
    listeners.add(listener);
    return () => void listeners.delete(listener);
  };
  const getState = (): AreaState<Props> => state;

  function preload(): void {
    if (isAsked) return;
    isAsked = true;
    load().then(settle, () => settle("failed"));
  }

  function screen<Name extends keyof Props>(name: Name): FunctionComponent<Props[Name] & object> {
    function AreaScreen(props: Props[Name] & object) {
      const area = useSyncExternalStore(subscribe, getState, getState);
      useEffect(preload, []);
      if (area === "waiting") return <StartLoading />;
      if (area === "failed") return <AreaFailed />;
      return createElement(area[name], props);
    }
    return AreaScreen;
  }

  return { preload, screen };
}
