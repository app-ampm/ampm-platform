import type { ReactNode } from "react";
import { ScrollView } from "react-native";

import { Row, Screen, Stack } from "@ampm/ui";

import { ConsoleHeader } from "./console-header";
import { ConsoleQueue, type ConsoleQueueProps } from "./console-queue";

/** One column of the desk's inbox, scrolling on its own. */
export function ConsoleColumn({
  children,
  testID,
}: {
  readonly children: ReactNode;
  readonly testID?: string | undefined;
}) {
  return (
    <ScrollView className="w-72 shrink-0 grow-0" contentContainerClassName="pb-8" testID={testID}>
      {children}
    </ScrollView>
  );
}

/**
 * The desk's inbox (Admin-Inbox): its header over the queue and, beside it, whatever is open. The page
 * itself does not scroll; each column does.
 */
export function ConsoleFrame({
  children,
  ...queue
}: ConsoleQueueProps & { readonly children: ReactNode }) {
  return (
    <Screen width="wide" scroll={false}>
      <Stack gap={5} className="min-h-0 flex-1 pb-8" testID="console-columns">
        <ConsoleHeader view={queue.view} />
        <Row gap={4.5} align="stretch" className="min-h-0 flex-1">
          <ConsoleColumn testID="console-queue-panel">
            <ConsoleQueue {...queue} />
          </ConsoleColumn>
          {children}
        </Row>
      </Stack>
    </Screen>
  );
}
