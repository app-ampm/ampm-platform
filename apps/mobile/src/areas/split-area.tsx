import { createElement, useEffect, useSyncExternalStore, type FunctionComponent } from "react";

import { ErrorState, Screen } from "@ampm/ui";

import { StartLoading } from "@/components/start-loading";

import { fetchedFile } from "./fetched-file";

/** The components of an area by name, each with its own props. */
type AreaParts<Props> = {
  readonly [Name in keyof Props]: FunctionComponent<Props[Name] & object>;
};

type AreaPart<Props, Name extends keyof Props> = FunctionComponent<Props[Name] & object>;

export interface Area<Props> {
  /** Fetches the area ahead of its first page, and is done when it has come. It never throws: see `screen`. */
  readonly preload: () => Promise<void>;
  /** One of its screens, drawn at once when the area is here and after a loading state when it is not. */
  readonly screen: <Name extends keyof Props>(name: Name) => AreaPart<Props, Name>;
  /** A piece round the pages, such as a menu: nothing in its place until the area is here. */
  readonly piece: <Name extends keyof Props>(name: Name) => AreaPart<Props, Name>;
}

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

const Nothing = (): null => null;

/**
 * A part of the app that a browser fetches by itself, the first time one of its pages is opened (D-349), so nobody
 * waits for screens that are not theirs. Not `React.lazy`, which suspends for a moment even when the code is here
 * and blanked every first page (D-129): once the area has come, its screens draw in the same pass.
 *
 *   const area = splitArea(() => import("./team/clients"));
 *   const LeadsListScreen = area.screen("LeadsListScreen");
 */
export function splitArea<Props>(load: () => Promise<Partial<AreaParts<Props>>>): Area<Props> {
  const { getState, preload, subscribe } = fetchedFile(load);

  function part<Name extends keyof Props>(
    name: Name,
    Waiting: FunctionComponent,
    Failed: FunctionComponent,
  ): AreaPart<Props, Name> {
    function AreaPartShown(props: Props[Name] & object) {
      const parts = useSyncExternalStore(subscribe, getState, getState);
      useEffect(() => void preload(), []);
      if (parts === "waiting") return <Waiting />;
      const Part = parts === "failed" ? undefined : parts[name];
      return Part ? createElement(Part, props) : <Failed />;
    }
    return AreaPartShown;
  }

  return {
    preload,
    screen: (name) => part(name, StartLoading, AreaFailed),
    piece: (name) => part(name, Nothing, Nothing),
  };
}
