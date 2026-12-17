import type { ReactNode } from "react";
import { useRouter } from "expo-router";

import { Columns, EmptyState, Screen, ScreenHeader, useLayoutAt } from "@ampm/ui";

import { ConsoleQueue } from "./console-queue";
import { consoleHref, type ConsoleView } from "./console.format";

/**
 * TW-98, the staff chat console (W4 slice 4d, D-223), at `/chat`: the queue of conversations. On a
 * phone and a tablet the queue fills the page and a row opens the conversation's page; from 1024 the
 * queue is a column beside the conversation, which opens at its own address in place of this page.
 * A top-level screen: the route passes the tab bar, and on wide windows the layout draws the rail.
 */
export function ChatConsoleScreen({
  view,
  tabBar,
}: {
  readonly view: ConsoleView;
  readonly tabBar?: ReactNode;
}) {
  const isSplit = useLayoutAt("lg");
  const router = useRouter();
  const open = (id: string): void => {
    if (isSplit) router.replace(consoleHref(view, id));
    else router.push(consoleHref(view, id));
  };
  if (!isSplit)
    return (
      <Screen
        width="wide"
        tabBar={tabBar}
        header={<ScreenHeader eyebrow="Clients" title="Live chat" />}
      >
        <ConsoleQueue view={view} onOpen={open} />
      </Screen>
    );
  return (
    <Screen width="wide" tabBar={tabBar} scroll={false}>
      <Columns ratios={[1, 2.4]} gap={3.5} className="flex-1" testID="console-columns">
        <ConsoleQueue view={view} onOpen={open} inPanel />
        <EmptyState
          icon="message"
          title="No conversation open"
          description="Choose one in the queue to read it and reply."
          testID="console-none-open"
        />
      </Columns>
    </Screen>
  );
}
